import { Router, Request, Response } from 'express';
import multer from 'multer';
import { requireAuth } from '../middleware/auth';
import prisma from '../lib/prisma';
import { getAgencyContext } from '../utils/get-agency';
import { supabaseAdmin } from '../lib/supabase';
import { extractTextFromPDF, extractTextFromExcel, extractTextFromCSV } from '../lib/parsers';
import { parseStatementWithAI, type ParsedStatement } from '../lib/openai/parser';
import { calculateSplit } from '../lib/reconciliation/splits';
import { runReconciliation } from '../lib/reconciliation/engine';

const router = Router();

// Multer — keep file in memory so we can forward to Supabase Storage
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 }, // 20 MB
});

const ALLOWED_EXTENSIONS = ['.pdf', '.xlsx', '.xls', '.csv', '.jpg', '.jpeg', '.png'];

// ─── Helper: async statement processing ──────────────────────────────────────

async function processStatementAsync(
  statementId: string,
  buffer: Buffer,
  fileExt: string,
  carrierId: string | null,
  agencyId: string
) {
  try {
    await prisma.statement.update({
      where: { id: statementId },
      data: { parseStatus: 'PROCESSING' },
    });

    // Extract text based on file type
    let textContent: string;
    if (fileExt === '.pdf') {
      textContent = await extractTextFromPDF(buffer);
    } else if (['.xlsx', '.xls'].includes(fileExt)) {
      textContent = extractTextFromExcel(buffer);
    } else if (fileExt === '.csv') {
      textContent = extractTextFromCSV(buffer);
    } else {
      // Images — can't OCR without additional setup; mark for manual review
      textContent = 'Image file — manual review required';
    }

    // Get carrier name hint if carrierId provided
    let carrierHint: string | undefined;
    if (carrierId) {
      const carrier = await prisma.carrier.findUnique({ where: { id: carrierId } });
      carrierHint = carrier?.name;
    }

    // Parse with AI
    const parsed: ParsedStatement = await parseStatementWithAI(textContent, fileExt, carrierHint);

    // Create StatementRow records
    const rowsData = parsed.rows.map((row) => ({
      statementId,
      rowIndex: row.rowIndex,
      parsedPolicyNumber: row.policyNumber,
      parsedInsuredName: row.insuredName,
      parsedProductType: row.productType,
      parsedPremium: row.premium !== null ? row.premium : null,
      parsedCommission: row.commissionAmount !== null ? row.commissionAmount : null,
      parsedPaymentType: row.paymentType as any,
      parsedEffectiveDate: row.effectiveDate ? new Date(row.effectiveDate) : null,
      confidenceScore: row.confidenceScore,
      reviewStatus: 'PENDING' as const,
    }));

    await prisma.statementRow.createMany({ data: rowsData });

    // Auto-match policy numbers to existing policies
    const rows = await prisma.statementRow.findMany({ where: { statementId } });
    const policies = await prisma.policy.findMany({
      where: { agencyId, ...(carrierId ? { carrierId } : {}) },
    });
    const policyMap = new Map(policies.map((p) => [p.policyNumber.toLowerCase(), p.id]));

    for (const row of rows) {
      if (row.parsedPolicyNumber) {
        const matchId = policyMap.get(row.parsedPolicyNumber.toLowerCase());
        if (matchId) {
          await prisma.statementRow.update({
            where: { id: row.id },
            data: { matchedPolicyId: matchId },
          });
        }
      }
    }

    // Update statement with results
    const totalAmount =
      parsed.totalAmount ??
      parsed.rows.reduce((sum, r) => sum + (r.commissionAmount ?? 0), 0);

    await prisma.statement.update({
      where: { id: statementId },
      data: {
        parseStatus: 'NEEDS_REVIEW',
        totalRows: parsed.rows.length,
        totalAmount,
        carrierId: carrierId || null,
      },
    });
  } catch (err) {
    console.error('[processStatementAsync]', err);
    await prisma.statement.update({
      where: { id: statementId },
      data: {
        parseStatus: 'FAILED',
        parseError: err instanceof Error ? err.message : 'Unknown error',
      },
    });
  }
}

// ─── POST /api/statements/upload ─────────────────────────────────────────────

router.post(
  '/upload',
  requireAuth,
  upload.single('file'),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const ctx = await getAgencyContext(req, res);
      if (!ctx) return;

      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'No file provided' });
        return;
      }

      const fileExt = '.' + (file.originalname.split('.').pop()?.toLowerCase() ?? '');
      if (!ALLOWED_EXTENSIONS.includes(fileExt)) {
        res.status(400).json({ error: 'Invalid file type' });
        return;
      }

      if (file.size > 20 * 1024 * 1024) {
        res.status(400).json({ error: 'File too large (max 20MB)' });
        return;
      }

      const carrierId = (req.body.carrierId as string) || null;
      const statementPeriod = (req.body.statementPeriod as string) || null;

      // Create Statement record with PENDING status
      const statement = await prisma.statement.create({
        data: {
          agencyId: ctx.agencyId,
          carrierId,
          fileName: file.originalname,
          fileType: fileExt,
          fileSize: file.size,
          statementPeriod,
          parseStatus: 'PENDING',
        },
      });

      // Upload file to Supabase Storage
      const storagePath = `${ctx.agencyId}/${statement.id}/${file.originalname}`;
      const { error: uploadError } = await supabaseAdmin.storage
        .from('statements')
        .upload(storagePath, file.buffer, {
          contentType: file.mimetype,
          upsert: false,
        });

      if (uploadError) {
        await prisma.statement.update({
          where: { id: statement.id },
          data: { parseStatus: 'FAILED', parseError: uploadError.message },
        });
        res.status(500).json({ error: 'File upload failed' });
        return;
      }

      await prisma.statement.update({
        where: { id: statement.id },
        data: { storagePath },
      });

      // Trigger async processing — do NOT make client wait
      setImmediate(() =>
        processStatementAsync(statement.id, file.buffer, fileExt, carrierId, ctx.agencyId)
      );

      res.json({ statementId: statement.id, status: 'processing' });
    } catch (err) {
      console.error('[POST /api/statements/upload]', err);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

// ─── GET /api/statements ─────────────────────────────────────────────────────

router.get('/', requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const ctx = await getAgencyContext(req, res);
    if (!ctx) return;

    const { carrierId, period, status, page = '1', pageSize = '20' } = req.query as Record<string, string>;
    const skip = (Number(page) - 1) * Number(pageSize);

    const where: any = { agencyId: ctx.agencyId };
    if (carrierId) where.carrierId = carrierId;
    if (period) where.statementPeriod = period;
    if (status) where.parseStatus = status;

    const [statements, total] = await Promise.all([
      prisma.statement.findMany({
        where,
        include: {
          carrier: { select: { id: true, name: true } },
          _count: { select: { rows: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: Number(pageSize),
      }),
      prisma.statement.count({ where }),
    ]);

    res.json({ data: statements, total, page: Number(page), pageSize: Number(pageSize) });
  } catch (err) {
    console.error('[GET /api/statements]', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── GET /api/statements/:id ─────────────────────────────────────────────────

router.get('/:id', requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const ctx = await getAgencyContext(req, res);
    if (!ctx) return;

    const statementId = req.params.id as string;
    const statement = await prisma.statement.findFirst({
      where: { id: statementId, agencyId: ctx.agencyId },
      include: {
        carrier: { select: { id: true, name: true } },
        rows: { orderBy: { rowIndex: 'asc' } },
      },
    });

    if (!statement) {
      res.status(404).json({ error: 'Not found' });
      return;
    }

    res.json(statement);
  } catch (err) {
    console.error('[GET /api/statements/:id]', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── GET /api/statements/:id/rows ────────────────────────────────────────────

router.get('/:id/rows', requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const ctx = await getAgencyContext(req, res);
    if (!ctx) return;

    const statementId = req.params.id as string;

    // Verify statement ownership
    const statement = await prisma.statement.findFirst({
      where: { id: statementId, agencyId: ctx.agencyId },
      select: { id: true },
    });
    if (!statement) {
      res.status(404).json({ error: 'Not found' });
      return;
    }

    const { reviewStatus } = req.query as Record<string, string>;
    const where: any = { statementId };
    if (reviewStatus) where.reviewStatus = reviewStatus;

    const rows = await prisma.statementRow.findMany({
      where,
      orderBy: { rowIndex: 'asc' },
    });

    // Enrich with matched policy names
    const matchedIds = rows
      .map((r) => r.matchedPolicyId)
      .filter(Boolean) as string[];

    const matchedPolicies =
      matchedIds.length > 0
        ? await prisma.policy.findMany({
            where: { id: { in: matchedIds } },
            select: { id: true, policyNumber: true, insuredName: true },
          })
        : [];
    const policyLookup = new Map(matchedPolicies.map((p) => [p.id, p]));

    const enrichedRows = rows.map((row) => ({
      ...row,
      matchedPolicy: row.matchedPolicyId
        ? policyLookup.get(row.matchedPolicyId) ?? null
        : null,
    }));

    res.json(enrichedRows);
  } catch (err) {
    console.error('[GET /api/statements/:id/rows]', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── PATCH /api/statements/:id/rows/:rowId ───────────────────────────────────

router.patch(
  '/:id/rows/:rowId',
  requireAuth,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const ctx = await getAgencyContext(req, res);
      if (!ctx) return;

      const statementId = req.params.id as string;
      const rowId = req.params.rowId as string;

      // Verify statement ownership
      const statement = await prisma.statement.findFirst({
        where: { id: statementId, agencyId: ctx.agencyId },
        select: { id: true, parseStatus: true },
      });
      if (!statement) {
        res.status(404).json({ error: 'Not found' });
        return;
      }
      if (statement.parseStatus === 'CONFIRMED') {
        res.status(409).json({ error: 'Statement already confirmed' });
        return;
      }

      const row = await prisma.statementRow.findFirst({
        where: { id: rowId, statementId },
      });
      if (!row) {
        res.status(404).json({ error: 'Row not found' });
        return;
      }

      const {
        parsedPolicyNumber,
        parsedInsuredName,
        parsedProductType,
        parsedPremium,
        parsedCommission,
        parsedPaymentType,
        matchedPolicyId,
        carrierId,
        reviewStatus,
      } = req.body;

      // If any financial field changed, mark as CORRECTED
      const financialChanged =
        parsedPremium !== undefined ||
        parsedCommission !== undefined ||
        parsedPaymentType !== undefined;

      const updateData: any = {};
      if (parsedPolicyNumber !== undefined) updateData.parsedPolicyNumber = parsedPolicyNumber;
      if (parsedInsuredName !== undefined) updateData.parsedInsuredName = parsedInsuredName;
      if (parsedProductType !== undefined) updateData.parsedProductType = parsedProductType;
      if (parsedPremium !== undefined) updateData.parsedPremium = parsedPremium;
      if (parsedCommission !== undefined) updateData.parsedCommission = parsedCommission;
      if (parsedPaymentType !== undefined) updateData.parsedPaymentType = parsedPaymentType;
      if (matchedPolicyId !== undefined) updateData.matchedPolicyId = matchedPolicyId || null;
      if (carrierId !== undefined) updateData.carrierId = carrierId || null;
      if (reviewStatus !== undefined) updateData.reviewStatus = reviewStatus;
      if (financialChanged && !reviewStatus) updateData.reviewStatus = 'CORRECTED';

      const updated = await prisma.statementRow.update({
        where: { id: rowId },
        data: updateData,
      });

      res.json(updated);
    } catch (err) {
      console.error('[PATCH /api/statements/:id/rows/:rowId]', err);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

// ─── POST /api/statements/:id/confirm ────────────────────────────────────────

router.post(
  '/:id/confirm',
  requireAuth,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const ctx = await getAgencyContext(req, res);
      if (!ctx) return;

      const statementId = req.params.id as string;
      const providedCarrierId = req.body?.carrierId;

      const statement = await prisma.statement.findFirst({
        where: { id: statementId, agencyId: ctx.agencyId },
      });
      if (!statement) {
        res.status(404).json({ error: 'Not found' });
        return;
      }
      if (statement.parseStatus === 'CONFIRMED') {
        res.status(409).json({ error: 'Statement already confirmed' });
        return;
      }
      
      // Update statement carrier if provided
      if (!statement.carrierId && providedCarrierId) {
        await prisma.statement.update({
          where: { id: statementId },
          data: { carrierId: providedCarrierId }
        });
      }

      const rows = await prisma.statementRow.findMany({
        where: { statementId, reviewStatus: { not: 'SKIPPED' } },
      });

      const matchedPolicyIds = [...new Set(rows.map(r => r.matchedPolicyId).filter(Boolean) as string[])];
      const policies = matchedPolicyIds.length > 0 ? await prisma.policy.findMany({
        where: { id: { in: matchedPolicyIds } },
        select: { id: true, carrierId: true }
      }) : [];
      const policyLookup = new Map(policies.map(p => [p.id, p]));

      let transactionsCreated = 0;
      let totalAmount = 0;

      const now = new Date();
      const currentPeriod = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

      for (const row of rows) {
        // Determine the carrier for this row:
        // 1. Row's manually selected carrier
        // 2. Row's matched policy's carrier
        // 3. Statement's carrier
        const matchedPolicy = row.matchedPolicyId ? policyLookup.get(row.matchedPolicyId) : null;
        const rowCarrierId = row.carrierId || matchedPolicy?.carrierId || statement.carrierId;
        
        if (!rowCarrierId) {
          res.status(400).json({ error: `Row ${row.rowIndex + 1} is missing a carrier.` });
          return;
        }

        // Find producer via matched policy
        const policyId = row.matchedPolicyId || null;
        let producerId: string | null = null;

        if (policyId) {
          const policy = await prisma.policy.findUnique({
            where: { id: policyId },
            select: { producerId: true },
          });
          producerId = policy?.producerId ?? null;
        }

        // Calculate split using the split rule engine
        const agencyCommission = Number(row.parsedCommission ?? 0);
        const { producerAmount, agencyNet } = await calculateSplit(
          ctx.agencyId,
          rowCarrierId,
          policyId,
          producerId,
          agencyCommission
        );

        const transaction = await prisma.commissionTransaction.create({
          data: {
            agencyId: ctx.agencyId,
            carrierId: rowCarrierId,
            policyId: policyId,
            statementId: statement.id,
            producerId,
            transactionDate: now,
            statementPeriod: statement.statementPeriod ?? currentPeriod,
            paymentType: (row.parsedPaymentType as any) ?? 'RENEWAL',
            policyNumber: row.parsedPolicyNumber ?? '',
            insuredName: row.parsedInsuredName ?? '',
            productType: row.parsedProductType ?? '',
            premium: row.parsedPremium ?? 0,
            agencyCommission: row.parsedCommission ?? 0,
            producerAmount,
            agencyNet,
            isReconciled: false,
          },
        });

        // Link row to transaction
        await prisma.statementRow.update({
          where: { id: row.id },
          data: { reviewStatus: 'CONFIRMED', transactionId: transaction.id },
        });

        transactionsCreated++;
        totalAmount += Number(row.parsedCommission ?? 0);
      }

      // Count skipped rows
      const skippedCount = await prisma.statementRow.count({
        where: { statementId, reviewStatus: 'SKIPPED' },
      });

      // Mark statement as confirmed (irreversible)
      await prisma.statement.update({
        where: { id: statementId },
        data: {
          parseStatus: 'CONFIRMED',
          confirmedRows: transactionsCreated,
          skippedRows: skippedCount,
        },
      });

      // Run reconciliation for each unique carrier in the confirmed rows
      let missingPaymentsFound = 0;
      const statementPeriod = statement.statementPeriod ?? currentPeriod;

      // Collect unique carrier IDs from the confirmed rows
      const uniqueCarrierIds = new Set<string>();
      for (const row of rows) {
        const matchedPolicy = row.matchedPolicyId ? policyLookup.get(row.matchedPolicyId) : null;
        const cid = row.carrierId || matchedPolicy?.carrierId || statement.carrierId;
        if (cid) uniqueCarrierIds.add(cid);
      }

      for (const cid of uniqueCarrierIds) {
        try {
          const result = await runReconciliation(ctx.agencyId, cid, statementPeriod);
          missingPaymentsFound += result.created;
        } catch (err) {
          console.error(`[Reconciliation error for carrier ${cid}]`, err);
        }
      }

      res.json({
        transactionsCreated,
        totalAmount,
        missingPaymentsFound,
      });
    } catch (err) {
      console.error('[POST /api/statements/:id/confirm]', err);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

export default router;
