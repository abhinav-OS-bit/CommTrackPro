import { Router, Request, Response } from 'express';
import { requireAuth, requireRole } from '../middleware/auth';
import prisma from '../lib/prisma';
import { getAgencyContext } from '../utils/get-agency';
import { checkProducerLimit } from '../utils/plan-limits';
import { sendProducerStatementReady } from '../lib/email';
import {
  renderStatementToBuffer,
  type ProducerStatementData,
} from '../lib/pdf-generator/producer-statement';
import { z } from 'zod';
import { validateRequest } from '../middleware/validate';

const router = Router();

// ─── GET /api/producers ──────────────────────────────────────────────────────
router.get('/', requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const ctx = await getAgencyContext(req, res);
    if (!ctx) return;

    const now = new Date();
    const startOfYear = new Date(now.getFullYear(), 0, 1);

    const producers = await prisma.producer.findMany({
      where: { agencyId: ctx.agencyId },
      include: {
        user: { select: { id: true, email: true, name: true } },
        _count: {
          select: {
            policies: { where: { status: 'ACTIVE' } },
          },
        },
      },
      orderBy: { name: 'asc' },
    });

    // Compute YTD commission for each producer
    const ytdAggregates = await prisma.commissionTransaction.groupBy({
      by: ['producerId'],
      where: {
        agencyId: ctx.agencyId,
        producerId: { in: producers.map((p) => p.id) },
        transactionDate: { gte: startOfYear },
      },
      _sum: { producerAmount: true },
    });

    const ytdMap = new Map<string, number>();
    for (const agg of ytdAggregates) {
      if (agg.producerId) {
        ytdMap.set(agg.producerId, Number(agg._sum.producerAmount ?? 0));
      }
    }

    // Also fetch current-month totals
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthAggregates = await prisma.commissionTransaction.groupBy({
      by: ['producerId'],
      where: {
        agencyId: ctx.agencyId,
        producerId: { in: producers.map((p) => p.id) },
        transactionDate: { gte: startOfMonth },
      },
      _sum: { producerAmount: true },
    });

    const monthMap = new Map<string, number>();
    for (const agg of monthAggregates) {
      if (agg.producerId) {
        monthMap.set(agg.producerId, Number(agg._sum.producerAmount ?? 0));
      }
    }

    const result = producers.map((p) => ({
      ...p,
      ytdCommission: ytdMap.get(p.id) ?? 0,
      thisMonthCommission: monthMap.get(p.id) ?? 0,
      activePolicies: p._count.policies,
    }));

    res.json(result);
  } catch (err) {
    console.error('[GET /api/producers]', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── POST /api/producers ─────────────────────────────────────────────────────
const createProducerSchema = z.object({
  body: z.object({
    name: z.string().min(1, 'Name is required'),
    email: z.string().email().optional().nullable(),
    npn: z.string().optional().nullable(),
    phone: z.string().optional().nullable(),
  }),
});

router.post('/', requireAuth, requireRole('ADMIN'), validateRequest(createProducerSchema), async (req: Request, res: Response): Promise<void> => {
  try {
    const ctx = await getAgencyContext(req, res);
    if (!ctx) return;

    const { name, email, npn, phone } = req.body;

    // Plan limit check
    const allowed = await checkProducerLimit(ctx.agencyId, ctx.planTier);
    if (!allowed) {
      res
        .status(403)
        .json({ error: 'Plan limit reached', upgradeUrl: '/settings/billing' });
      return;
    }

    const producer = await prisma.producer.create({
      data: {
        agencyId: ctx.agencyId,
        name: name.trim(),
        email: email?.trim() || null,
        npn: npn?.trim() || null,
        phone: phone?.trim() || null,
      },
    });

    res.status(201).json(producer);
  } catch (err) {
    console.error('[POST /api/producers]', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── GET /api/producers/:id ──────────────────────────────────────────────────
router.get('/:id', requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const ctx = await getAgencyContext(req, res);
    if (!ctx) return;

    const producerId = req.params.id as string;

    const producer = await prisma.producer.findFirst({
      where: { id: producerId, agencyId: ctx.agencyId },
      include: {
        user: { select: { id: true, email: true, name: true } },
        splitRules: {
          orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
        },
      },
    });

    if (!producer) {
      res.status(404).json({ error: 'Not found' });
      return;
    }

    // Recent transactions (last 20)
    const recentTransactions = await prisma.commissionTransaction.findMany({
      where: { agencyId: ctx.agencyId, producerId },
      include: {
        carrier: { select: { id: true, name: true } },
        policy: { select: { id: true, policyNumber: true, insuredName: true } },
      },
      orderBy: { transactionDate: 'desc' },
      take: 20,
    });

    // Commission summary
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);
    const startOfYear = new Date(now.getFullYear(), 0, 1);

    const [thisMonth, lastMonth, ytd, totalPolicies] = await Promise.all([
      prisma.commissionTransaction.aggregate({
        where: {
          agencyId: ctx.agencyId,
          producerId,
          transactionDate: { gte: startOfMonth },
        },
        _sum: { producerAmount: true },
      }),
      prisma.commissionTransaction.aggregate({
        where: {
          agencyId: ctx.agencyId,
          producerId,
          transactionDate: { gte: startOfLastMonth, lte: endOfLastMonth },
        },
        _sum: { producerAmount: true },
      }),
      prisma.commissionTransaction.aggregate({
        where: {
          agencyId: ctx.agencyId,
          producerId,
          transactionDate: { gte: startOfYear },
        },
        _sum: { producerAmount: true },
      }),
      prisma.policy.count({
        where: { agencyId: ctx.agencyId, producerId, status: 'ACTIVE' },
      }),
    ]);

    res.json({
      ...producer,
      recentTransactions,
      commissionSummary: {
        thisMonth: Number(thisMonth._sum.producerAmount ?? 0),
        lastMonth: Number(lastMonth._sum.producerAmount ?? 0),
        ytd: Number(ytd._sum.producerAmount ?? 0),
        totalPolicies,
      },
    });
  } catch (err) {
    console.error('[GET /api/producers/:id]', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── PATCH /api/producers/:id ────────────────────────────────────────────────
const updateProducerSchema = z.object({
  body: z.object({
    name: z.string().min(1).optional(),
    email: z.string().email().optional().nullable(),
    npn: z.string().optional().nullable(),
    phone: z.string().optional().nullable(),
    isActive: z.boolean().optional(),
  }),
});

router.patch('/:id', requireAuth, requireRole('ADMIN'), validateRequest(updateProducerSchema), async (req: Request, res: Response): Promise<void> => {
  try {
    const ctx = await getAgencyContext(req, res);
    if (!ctx) return;

    const producerId = req.params.id as string;
    const { name, email, npn, phone, isActive } = req.body;

    const result = await prisma.producer.updateMany({
      where: { id: producerId, agencyId: ctx.agencyId },
      data: {
        ...(name !== undefined && { name: name.trim() }),
        ...(email !== undefined && { email: email?.trim() || null }),
        ...(npn !== undefined && { npn: npn?.trim() || null }),
        ...(phone !== undefined && { phone: phone?.trim() || null }),
        ...(isActive !== undefined && { isActive }),
      },
    });

    if (result.count === 0) {
      res.status(404).json({ error: 'Not found' });
      return;
    }

    const producer = await prisma.producer.findFirst({ where: { id: producerId, agencyId: ctx.agencyId } });
    res.json(producer);
  } catch (err) {
    console.error('[PATCH /api/producers/:id]', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── DELETE /api/producers/:id (soft) ────────────────────────────────────────
router.delete('/:id', requireAuth, requireRole('ADMIN'), async (req: Request, res: Response): Promise<void> => {
  try {
    const ctx = await getAgencyContext(req, res);
    if (!ctx) return;

    const producerId = req.params.id as string;

    const result = await prisma.producer.updateMany({
      where: { id: producerId, agencyId: ctx.agencyId },
      data: { isActive: false },
    });

    if (result.count === 0) {
      res.status(404).json({ error: 'Not found' });
      return;
    }

    res.json({ success: true });
  } catch (err) {
    console.error('[DELETE /api/producers/:id]', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── POST /api/producers/:id/split-rules ─────────────────────────────────────
const createSplitRuleSchema = z.object({
  body: z.object({
    carrierId: z.string().optional().nullable(),
    policyId: z.string().optional().nullable(),
    splitType: z.enum(['PERCENTAGE', 'FLAT']),
    splitValue: z.union([z.string(), z.number()]).transform(Number),
    priority: z.number().int().default(0).optional(),
  }).refine(data => !(data.policyId && !data.carrierId), {
    message: 'Carrier is required when a policy is specified',
    path: ['carrierId']
  }).refine(data => !(data.splitType === 'PERCENTAGE' && (data.splitValue < 0 || data.splitValue > 100)), {
    message: 'Percentage must be between 0 and 100',
    path: ['splitValue']
  }).refine(data => !(data.splitType === 'FLAT' && data.splitValue <= 0), {
    message: 'Flat amount must be greater than 0',
    path: ['splitValue']
  })
});

router.post(
  '/:id/split-rules',
  requireAuth,
  validateRequest(createSplitRuleSchema),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const ctx = await getAgencyContext(req, res);
      if (!ctx) return;

      const producerId = req.params.id as string;

      const existing = await prisma.producer.findFirst({
        where: { id: producerId, agencyId: ctx.agencyId },
      });
      if (!existing) {
        res.status(404).json({ error: 'Not found' });
        return;
      }

      const { carrierId, policyId, splitType, splitValue, priority } = req.body;

      // Quick fix: verify foreign keys belong to the agency
      if (carrierId) {
        const carrier = await prisma.carrier.findFirst({ where: { id: carrierId, agencyId: ctx.agencyId } });
        if (!carrier) return res.status(404).json({ error: 'Carrier not found' }) as any;
      }

      if (policyId) {
        const policy = await prisma.policy.findFirst({ where: { id: policyId, agencyId: ctx.agencyId } });
        if (!policy) return res.status(404).json({ error: 'Policy not found' }) as any;
      }

      const rule = await prisma.splitRule.create({
        data: {
          agencyId: ctx.agencyId,
          producerId,
          carrierId: carrierId || null,
          policyId: policyId || null,
          splitType,
          splitValue: Number(splitValue),
          priority: priority ?? 0,
        },
      });

      res.status(201).json(rule);
    } catch (err) {
      console.error('[POST /api/producers/:id/split-rules]', err);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

// ─── DELETE /api/producers/:id/split-rules/:ruleId ───────────────────────────
router.delete(
  '/:id/split-rules/:ruleId',
  requireAuth,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const ctx = await getAgencyContext(req, res);
      if (!ctx) return;

      const producerId = req.params.id as string;
      const ruleId = (req.params as any).ruleId as string;

      // Verify ownership chain
      const rule = await prisma.splitRule.findFirst({
        where: {
          id: ruleId,
          producerId,
          agencyId: ctx.agencyId,
        },
      });

      if (!rule) {
        res.status(404).json({ error: 'Split rule not found' });
        return;
      }

      await prisma.splitRule.delete({ where: { id: ruleId } });

      res.json({ success: true });
    } catch (err) {
      console.error('[DELETE /api/producers/:id/split-rules/:ruleId]', err);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

// ─── GET /api/producers/:id/statement ────────────────────────────────────────
router.get(
  '/:id/statement',
  requireAuth,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const ctx = await getAgencyContext(req, res);
      if (!ctx) return;

      const producerId = req.params.id as string;
      const period = req.query.period as string; // YYYY-MM

      if (!period || !/^\d{4}-\d{2}$/.test(period)) {
        res.status(400).json({
          error: 'Validation failed',
          details: { period: 'period query param is required (YYYY-MM)' },
        });
        return;
      }

      const producer = await prisma.producer.findFirst({
        where: { id: producerId, agencyId: ctx.agencyId },
      });
      if (!producer) {
        res.status(404).json({ error: 'Not found' });
        return;
      }

      const agency = await prisma.agency.findUnique({
        where: { id: ctx.agencyId },
        select: { name: true },
      });

      const [year, month] = period.split('-').map(Number);
      const startDate = new Date(year, month - 1, 1);
      const endDate = new Date(year, month, 0, 23, 59, 59);

      const transactions = await prisma.commissionTransaction.findMany({
        where: {
          agencyId: ctx.agencyId,
          producerId,
          transactionDate: { gte: startDate, lte: endDate },
        },
        include: {
          carrier: { select: { name: true } },
        },
        orderBy: { transactionDate: 'asc' },
      });

      const formattedTransactions = transactions.map((tx) => ({
        date: tx.transactionDate.toISOString().split('T')[0],
        policyNumber: tx.policyNumber,
        insuredName: tx.insuredName,
        carrier: tx.carrier.name,
        productType: tx.productType,
        agencyCommission: Number(tx.agencyCommission),
        splitPercent: null as number | null, // computed below
        producerAmount: Number(tx.producerAmount),
      }));

      const totals = {
        agencyCommission: formattedTransactions.reduce(
          (acc, t) => acc + t.agencyCommission,
          0
        ),
        producerAmount: formattedTransactions.reduce(
          (acc, t) => acc + t.producerAmount,
          0
        ),
      };

      const monthNames = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December',
      ];
      const periodFormatted = `${monthNames[month - 1]} ${year}`;

      res.json({
        producer,
        period: periodFormatted,
        periodRaw: period,
        agencyName: agency?.name ?? '',
        transactions: formattedTransactions,
        totals,
      });
    } catch (err) {
      console.error('[GET /api/producers/:id/statement]', err);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

// ─── POST /api/producers/:id/statement/send ──────────────────────────────────
const sendStatementSchema = z.object({
  body: z.object({
    period: z.string().regex(/^\d{4}-\d{2}$/, 'period is required (YYYY-MM)')
  })
});

router.post(
  '/:id/statement/send',
  requireAuth,
  validateRequest(sendStatementSchema),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const ctx = await getAgencyContext(req, res);
      if (!ctx) return;

      const producerId = req.params.id as string;
      const { period } = req.body;

      const producer = await prisma.producer.findFirst({
        where: { id: producerId, agencyId: ctx.agencyId },
      });
      if (!producer) {
        res.status(404).json({ error: 'Not found' });
        return;
      }

      const agency = await prisma.agency.findUnique({
        where: { id: ctx.agencyId },
        select: { name: true },
      });

      const [year, month] = period.split('-').map(Number);
      const startDate = new Date(year, month - 1, 1);
      const endDate = new Date(year, month, 0, 23, 59, 59);

      const transactions = await prisma.commissionTransaction.findMany({
        where: {
          agencyId: ctx.agencyId,
          producerId,
          transactionDate: { gte: startDate, lte: endDate },
        },
        include: {
          carrier: { select: { name: true } },
        },
        orderBy: { transactionDate: 'asc' },
      });

      const formattedTransactions = transactions.map((tx) => ({
        date: tx.transactionDate.toISOString().split('T')[0],
        policyNumber: tx.policyNumber,
        insuredName: tx.insuredName,
        carrier: tx.carrier.name,
        productType: tx.productType,
        agencyCommission: Number(tx.agencyCommission),
        splitPercent: null as number | null,
        producerAmount: Number(tx.producerAmount),
      }));

      const totals = {
        agencyCommission: formattedTransactions.reduce(
          (acc, t) => acc + t.agencyCommission,
          0
        ),
        producerAmount: formattedTransactions.reduce(
          (acc, t) => acc + t.producerAmount,
          0
        ),
      };

      const monthNames = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December',
      ];

      const statementData: ProducerStatementData = {
        agencyName: agency?.name ?? '',
        producerName: producer.name,
        producerNpn: producer.npn ?? undefined,
        period: `${monthNames[month - 1]} ${year}`,
        generatedDate: new Date().toLocaleDateString('en-US'),
        transactions: formattedTransactions,
        totals,
      };

      // Generate PDF buffer
      const pdfBuffer = await renderStatementToBuffer(statementData);

      // Return the PDF as a download
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="producer-statement-${producer.name.replace(/\s+/g, '-')}-${period}.pdf"`
      );
      res.send(pdfBuffer);

      // Also send email to producer if they have one (fire-and-forget, after response)
      if (producer.email) {
        sendProducerStatementReady(
          producer.email,
          {
            producerName: producer.name,
            period: statementData.period,
            totalCommission: totals.producerAmount,
          },
          {
            filename: `producer-statement-${producer.name.replace(/\s+/g, '-')}-${period}.pdf`,
            content: pdfBuffer,
          }
        ).catch(() => {});
      }
    } catch (err) {
      console.error('[POST /api/producers/:id/statement/send]', err);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

export default router;
