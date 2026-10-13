import { Router, Request, Response, NextFunction } from "express";
import multer from "multer";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { requireAuth, requireRole } from "../middleware/auth";
import { requireActivePlan } from "../middleware/requireActivePlan";
import prisma from "../lib/prisma";
import { getAgencyContext } from "../utils/get-agency";
import { supabaseAdmin } from "../lib/supabase";
import {
  extractTextFromPDF,
  extractTextFromExcel,
  extractTextFromCSV,
} from "../lib/parsers";
import {
  parseStatementWithAI,
  type ParsedStatement,
} from "../lib/openai/parser";
import { createId } from "@paralleldrive/cuid2";
import { calculateSplitSync } from "../lib/reconciliation/splits";
import { strictApiRateLimiter } from "../middleware/rateLimiter";
import { runReconciliation } from "../lib/reconciliation/engine";
import { runBackground } from "../utils/background";
import { sendStatementParsed } from "../lib/email";
import { z } from "zod";
import { validateRequest } from "../middleware/validate";
import { resolveIdInput } from "../utils/id-input";
import {
  ConfirmConflictError,
  assertConfirmable,
  claimStatementForConfirm,
  findForeignCarrierIds,
  findInvalidRowReference,
  markRowsPosted,
} from "../lib/statements/confirm";
import {
  normalizeStatementPeriod,
  resolveStatementPeriod,
} from "../lib/statementPeriod";

const router = Router();

// ─── Zod Schemas ─────────────────────────────────────────────────────────────
// Row fields the review table edits; cleared cells are sent as null.
const statementRowFieldsSchema = z.object({
  parsedPolicyNumber: z.string().nullable().optional(),
  parsedInsuredName: z.string().nullable().optional(),
  parsedProductType: z.string().nullable().optional(),
  parsedPremium: z.number().nullable().optional(),
  parsedCommission: z.number().nullable().optional(),
  parsedPaymentType: z
    .enum([
      "NEW_BUSINESS",
      "RENEWAL",
      "BONUS",
      "OVERRIDE",
      "CHARGEBACK",
      "ADJUSTMENT",
    ])
    .nullable()
    .optional(),
  matchedPolicyId: z.string().nullable().optional(),
  carrierId: z.string().nullable().optional(),
  reviewStatus: z
    .enum(["PENDING", "CORRECTED", "CONFIRMED", "SKIPPED"])
    .optional(),
});

const statementRowUpdateSchema = z.object({
  body: statementRowFieldsSchema,
});

const batchUpdateStatementRowsSchema = z.object({
  body: z.object({
    rowIds: z.array(z.string()).min(1, "rowIds must be a non-empty array"),
    data: statementRowFieldsSchema,
  }),
});

// Body is omitted entirely when no carrierId is chosen
const confirmStatementSchema = z.object({
  body: z
    .object({
      carrierId: z.string().nullable().optional(),
    })
    .optional(),
});

const uploadMetadataSchema = z.object({
  carrierId: z.string().nullable().optional(),
  statementPeriod: z.string().nullable().optional(),
});

// Multer — keep file in memory so we can forward to Supabase Storage
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 }, // 20 MB
});

const ALLOWED_EXTENSIONS = [
  ".pdf",
  ".xlsx",
  ".xls",
  ".csv",
  ".jpg",
  ".jpeg",
  ".png",
];

// ─── MIME type allow-list (maps extension → expected MIME types) ─────────────
const ALLOWED_MIMES: Record<string, string[]> = {
  ".pdf": ["application/pdf"],
  ".xlsx": [
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/zip",
  ],
  ".xls": ["application/vnd.ms-excel", "application/octet-stream"],
  ".csv": [
    "text/csv",
    "text/plain",
    "application/csv",
    "application/vnd.ms-excel",
  ],
  ".jpg": ["image/jpeg"],
  ".jpeg": ["image/jpeg"],
  ".png": ["image/png"],
};

// ─── Magic bytes validation ──────────────────────────────────────────────────
// Checks the first few bytes of the file buffer against known signatures.
// This prevents a renamed .exe (MZ header) from passing an extension-only check.
function validateMagicBytes(buffer: Buffer, extension: string): boolean {
  if (buffer.length < 4) return false;

  switch (extension) {
    case ".pdf":
      // PDF starts with %PDF (0x25 0x50 0x44 0x46)
      return (
        buffer[0] === 0x25 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x44 &&
        buffer[3] === 0x46
      );

    case ".xlsx":
    case ".xls":
      // XLSX (Office Open XML) is a ZIP archive: starts with PK\x03\x04
      // XLS (legacy BIFF) starts with D0 CF 11 E0 (OLE2 compound doc)
      const isZip =
        buffer[0] === 0x50 &&
        buffer[1] === 0x4b &&
        buffer[2] === 0x03 &&
        buffer[3] === 0x04;
      const isOle =
        buffer[0] === 0xd0 &&
        buffer[1] === 0xcf &&
        buffer[2] === 0x11 &&
        buffer[3] === 0xe0;
      return isZip || isOle;

    case ".png":
      // PNG starts with \x89PNG (0x89 0x50 0x4E 0x47)
      return (
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47
      );

    case ".jpg":
    case ".jpeg":
      // JPEG starts with FF D8 FF
      return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;

    case ".csv":
      // CSV is plain text — no standard magic bytes.
      // Reject if it has known executable signatures (MZ for PE, ELF, etc.)
      const isMZ = buffer[0] === 0x4d && buffer[1] === 0x5a; // Windows PE (.exe/.dll)
      const isELF =
        buffer[0] === 0x7f &&
        buffer[1] === 0x45 &&
        buffer[2] === 0x4c &&
        buffer[3] === 0x46;
      return !isMZ && !isELF;

    default:
      return false;
  }
}

import { env } from "../env";

// ─── Per-user upload rate limiter ────────────────────────────────────────────
// 10 uploads per hour per authenticated user. Placed AFTER requireAuth so
// req.user.id is available as the rate-limit key.
let ratelimit: Ratelimit | null = null;
if (env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN) {
  ratelimit = new Ratelimit({
    redis: new Redis({
      url: env.UPSTASH_REDIS_REST_URL,
      token: env.UPSTASH_REDIS_REST_TOKEN,
    }),
    limiter: Ratelimit.slidingWindow(10, "1 h"),
    analytics: true,
  });
} else {
  console.warn(
    "⚠️ Upstash Redis env vars not set. Upload rate limiting disabled.",
  );
}

const uploadLimiter = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  if (!ratelimit) {
    return next();
  }

  const key = req.user?.id ?? req.ip ?? "unknown";
  try {
    const { success, limit, reset, remaining } = await ratelimit.limit(key);
    res.setHeader("X-RateLimit-Limit", limit.toString());
    res.setHeader("X-RateLimit-Remaining", remaining.toString());
    res.setHeader("X-RateLimit-Reset", reset.toString());

    if (!success) {
      res
        .status(429)
        .json({
          error: "Upload limit reached (10 per hour). Please try again later.",
        });
      return;
    }
    next();
  } catch (err) {
    console.error("[uploadLimiter] error:", err);
    next();
  }
};

// ─── Helper: async statement processing ──────────────────────────────────────

async function processStatementAsync(
  statementId: string,
  buffer: Buffer,
  fileExt: string,
  carrierId: string | null,
  agencyId: string,
  userEmail?: string,
  fileName?: string,
) {
  try {
    await prisma.statement.update({
      where: { id: statementId },
      data: { parseStatus: "PROCESSING" },
    });

    // Extract text based on file type.
    // For image files (.jpg/.jpeg/.png), text extraction is skipped — the raw
    // buffer is forwarded to parseStatementWithAI which uses GPT-4o Vision.
    const isImageFile = [".jpg", ".jpeg", ".png"].includes(
      fileExt.toLowerCase(),
    );
    let textContent = "";
    if (isImageFile) {
      console.log(
        `[processStatementAsync] Image file detected (${fileExt}), will use GPT-4o Vision`,
      );
    } else if (fileExt === ".pdf") {
      textContent = await extractTextFromPDF(buffer);
    } else if ([".xlsx", ".xls"].includes(fileExt)) {
      textContent = extractTextFromExcel(buffer);
    } else if (fileExt === ".csv") {
      textContent = extractTextFromCSV(buffer);
    }

    // Get carrier name hint if carrierId provided
    let carrierHint: string | undefined;
    if (carrierId) {
      const carrier = await prisma.carrier.findFirst({
        where: { id: carrierId, agencyId },
      });
      if (carrier) {
        carrierHint = carrier.name;
      }
    }

    // Parse with AI
    const parsed: ParsedStatement = await parseStatementWithAI(
      textContent,
      fileExt,
      carrierHint,
      isImageFile ? buffer : undefined,
    );

    // Create StatementRow records
    const rowsData = parsed.rows.map((row) => ({
      statementId,
      rowIndex: row.rowIndex,
      parsedPolicyNumber: row.policyNumber,
      parsedInsuredName: row.insuredName,
      parsedProductType: row.productType,
      parsedPremium: row.premium !== null ? row.premium : null,
      parsedCommission:
        row.commissionAmount !== null ? row.commissionAmount : null,
      parsedPaymentType: row.paymentType as any,
      parsedEffectiveDate: row.effectiveDate
        ? new Date(row.effectiveDate)
        : null,
      confidenceScore: row.confidenceScore,
      reviewStatus: "PENDING" as const,
    }));

    await prisma.statementRow.createMany({ data: rowsData });

    // ─── Auto-Carrier Detection ──────────────────────────────────────────
    // If the user didn't select a carrier, try to match the AI-extracted carrier name
    if (!carrierId && parsed.carrierName) {
      const allCarriers = await prisma.carrier.findMany({
        where: { agencyId },
        select: { id: true, name: true },
      });

      const normalizeCarrier = (s: string) =>
        s.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
      const extractedNorm = normalizeCarrier(parsed.carrierName);

      // Try exact normalized match first
      let matchedCarrier = allCarriers.find(
        (c) => normalizeCarrier(c.name) === extractedNorm,
      );

      // If no exact match, try substring/includes match
      if (!matchedCarrier) {
        matchedCarrier = allCarriers.find(
          (c) =>
            extractedNorm.includes(normalizeCarrier(c.name)) ||
            normalizeCarrier(c.name).includes(extractedNorm),
        );
      }

      if (matchedCarrier) {
        carrierId = matchedCarrier.id;
        console.log(
          `[Auto-Carrier] Matched "${parsed.carrierName}" → "${matchedCarrier.name}" (${matchedCarrier.id})`,
        );
      } else {
        console.log(
          `[Auto-Carrier] No match found for "${parsed.carrierName}". Statement will have no carrier assigned.`,
        );
      }
    }

    // Auto-match policy numbers to existing policies.
    // Use parsed.rows directly — no need to re-query the DB after createMany.
    const policies = await prisma.policy.findMany({
      where: { agencyId, ...(carrierId ? { carrierId } : {}) },
      select: { id: true, policyNumber: true },
    });

    // exact map
    const policyMap = new Map(
      policies.map((p) => [p.policyNumber.toLowerCase(), p.id]),
    );
    // normalized map (strips non-alphanumeric characters)
    const normalize = (p: string) =>
      p.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
    const normalizedPolicyMap = new Map(
      policies.map((p) => [normalize(p.policyNumber), p.id]),
    );

    // Build match pairs: rowIndex → policyId
    const matchPairs: Array<{ rowIndex: number; policyId: string }> = [];
    for (const parsedRow of parsed.rows) {
      if (parsedRow.policyNumber) {
        // Try exact first, then normalized
        let matchId = policyMap.get(parsedRow.policyNumber.toLowerCase());
        if (!matchId) {
          matchId = normalizedPolicyMap.get(normalize(parsedRow.policyNumber));
        }
        if (matchId) {
          matchPairs.push({ rowIndex: parsedRow.rowIndex, policyId: matchId });
        }
      }
    }

    // Bulk-update all matched rows in a single Prisma transaction
    if (matchPairs.length > 0) {
      const updateOps = matchPairs.map(({ rowIndex, policyId }) =>
        prisma.statementRow.updateMany({
          where: { statementId, rowIndex: Number(rowIndex) },
          data: { matchedPolicyId: policyId },
        }),
      );
      await prisma.$transaction(updateOps);
    }

    // Update statement with results
    const totalAmount =
      parsed.totalAmount ??
      Math.round(
        parsed.rows.reduce(
          (sum, r) =>
            sum +
            Math.round(Number(((r.commissionAmount ?? 0) * 100).toFixed(4))),
          0,
        ),
      ) / 100;

    const detectedPeriod = normalizeStatementPeriod(parsed.statementPeriod);
    if (parsed.statementPeriod && !detectedPeriod) {
      console.warn(
        `⚠️ [processStatementAsync] Ignoring invalid AI statement period: ${parsed.statementPeriod}`,
      );
    }
    const existingStatement = await prisma.statement.findUnique({
      where: { id: statementId },
      select: { statementPeriod: true },
    });
    const periodToSave = resolveStatementPeriod(
      existingStatement?.statementPeriod,
      detectedPeriod,
    );

    await prisma.statement.update({
      where: { id: statementId },
      data: {
        parseStatus: "NEEDS_REVIEW",
        totalRows: parsed.rows.length,
        totalAmount,
        carrierId: carrierId || null,
        ...(periodToSave ? { statementPeriod: periodToSave } : {}),
      },
    });

    // Send email notification (fire-and-forget)
    if (userEmail) {
      sendStatementParsed(userEmail, {
        fileName: fileName || "statement",
        rowCount: parsed.rows.length,
        carrierName: carrierHint || "Unknown Carrier",
        totalAmount,
      }).catch(() => {}); // swallow errors — email is best-effort
    }
  } catch (err) {
    console.error("[processStatementAsync]", err);
    await prisma.statement.update({
      where: { id: statementId },
      data: {
        parseStatus: "FAILED",
        parseError: err instanceof Error ? err.message : "Unknown error",
      },
    });
  }
}

// ─── POST /api/statements/upload ─────────────────────────────────────────────

router.post(
  "/upload",
  requireAuth,
  requireRole("ADMIN", "PRODUCER"),
  uploadLimiter, // Per-user rate limit: 10 uploads/hour (after requireAuth so user ID is available)
  upload.single("file"),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const ctx = await getAgencyContext(req, res);
      if (!ctx) return;

      const file = req.file;
      if (!file) {
        res.status(400).json({ error: "No file provided" });
        return;
      }

      // 1. Extension check
      const fileExt =
        "." + (file.originalname.split(".").pop()?.toLowerCase() ?? "");
      if (!ALLOWED_EXTENSIONS.includes(fileExt)) {
        res.status(400).json({ error: "Invalid file type" });
        return;
      }

      // 2. MIME type check (multer-reported MIME must match the claimed extension)
      const allowedMimes = ALLOWED_MIMES[fileExt];
      if (!allowedMimes || !allowedMimes.includes(file.mimetype)) {
        res
          .status(400)
          .json({ error: "File MIME type does not match the file extension" });
        return;
      }

      // 3. Magic bytes check (prevents renamed executables like .exe → .pdf)
      if (!validateMagicBytes(file.buffer, fileExt)) {
        res
          .status(400)
          .json({ error: "File content does not match the expected format" });
        return;
      }

      if (file.size > 20 * 1024 * 1024) {
        res.status(400).json({ error: "File too large (max 20MB)" });
        return;
      }

      // 4. Validate metadata fields with Zod
      const metadataResult = uploadMetadataSchema.safeParse(req.body);
      if (!metadataResult.success) {
        res.status(400).json({
          error: "Validation failed",
          details: metadataResult.error.flatten(),
        });
        return;
      }

      const carrierId = metadataResult.data.carrierId || null;
      const statementPeriod = metadataResult.data.statementPeriod || null;

      // Verify carrier belongs to this agency (BUG-005)
      if (
        carrierId &&
        (await findForeignCarrierIds(prisma, ctx.agencyId, [carrierId]))
          .length > 0
      ) {
        res.status(400).json({ error: "Invalid carrierId" });
        return;
      }

      // Create Statement record with PENDING status
      const statement = await prisma.statement.create({
        data: {
          agencyId: ctx.agencyId,
          carrierId,
          fileName: file.originalname,
          fileType: fileExt,
          fileSize: file.size,
          statementPeriod,
          parseStatus: "PENDING",
        },
      });

      // Upload file to Supabase Storage
      const storagePath = `${ctx.agencyId}/${statement.id}/${file.originalname}`;
      const { error: uploadError } = await supabaseAdmin.storage
        .from("statements")
        .upload(storagePath, file.buffer, {
          contentType: file.mimetype,
          upsert: false,
        });

      if (uploadError) {
        await prisma.statement.update({
          where: { id: statement.id },
          data: { parseStatus: "FAILED", parseError: uploadError.message },
        });
        res.status(500).json({ error: "File upload failed" });
        return;
      }

      await prisma.statement.update({
        where: { id: statement.id },
        data: { storagePath },
      });

      // Trigger async processing — do NOT make client wait
      runBackground(() =>
        processStatementAsync(
          statement.id,
          file.buffer,
          fileExt,
          carrierId,
          ctx.agencyId,
          req.user?.email ?? undefined,
          file.originalname,
        ),
      );

      res.json({ statementId: statement.id, status: "processing" });
    } catch (err) {
      console.error("[POST /api/statements/upload]", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

// ─── GET /api/statements ─────────────────────────────────────────────────────

router.get(
  "/",
  requireAuth,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const ctx = await getAgencyContext(req, res);
      if (!ctx) return;

      const {
        carrierId,
        period,
        status,
        page = "1",
        pageSize = "20",
      } = req.query as Record<string, string>;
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
          orderBy: { createdAt: "desc" },
          skip,
          take: Number(pageSize),
        }),
        prisma.statement.count({ where }),
      ]);

      res.json({
        data: statements,
        total,
        page: Number(page),
        pageSize: Number(pageSize),
      });
    } catch (err) {
      console.error("[GET /api/statements]", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

// ─── GET /api/statements/:id ─────────────────────────────────────────────────

router.get(
  "/:id",
  requireAuth,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const ctx = await getAgencyContext(req, res);
      if (!ctx) return;

      const statementId = req.params.id as string;
      const statement = await prisma.statement.findFirst({
        where: { id: statementId, agencyId: ctx.agencyId },
        include: {
          carrier: { select: { id: true, name: true } },
          rows: { orderBy: { rowIndex: "asc" } },
        },
      });

      if (!statement) {
        res.status(404).json({ error: "Not found" });
        return;
      }

      res.json(statement);
    } catch (err) {
      console.error("[GET /api/statements/:id]", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

// ─── GET /api/statements/:id/rows ────────────────────────────────────────────

router.get(
  "/:id/rows",
  requireAuth,
  async (req: Request, res: Response): Promise<void> => {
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
        res.status(404).json({ error: "Not found" });
        return;
      }

      const {
        page = "1",
        limit = "50",
        status,
        search,
      } = req.query as Record<string, string>;

      const pageNum = Math.max(1, Number(page));
      const limitNum = Math.min(100, Math.max(1, Number(limit)));
      const skip = (pageNum - 1) * limitNum;

      // Build filter
      const where: any = { statementId };

      if (status === "MATCHED") {
        where.matchedPolicyId = { not: null };
        where.reviewStatus = { not: "SKIPPED" };
      } else if (status === "NEEDS_REVIEW") {
        where.matchedPolicyId = null;
        where.carrierId = { not: null };
        where.reviewStatus = { not: "SKIPPED" };
      } else if (status === "NO_MATCH") {
        where.matchedPolicyId = null;
        where.carrierId = null;
        where.reviewStatus = { not: "SKIPPED" };
      } else if (status === "SKIPPED") {
        where.reviewStatus = "SKIPPED";
      }
      // If no status filter, return all rows

      if (search) {
        where.OR = [
          { parsedPolicyNumber: { contains: search, mode: "insensitive" } },
          { parsedInsuredName: { contains: search, mode: "insensitive" } },
        ];
      }

      // Run paginated query + count in parallel
      const [rows, total, counts] = await Promise.all([
        prisma.statementRow.findMany({
          where,
          orderBy: { rowIndex: "asc" },
          skip,
          take: limitNum,
        }),
        prisma.statementRow.count({ where }),
        // Always compute counts for ALL filter tabs (regardless of active filter)
        Promise.all([
          prisma.statementRow.count({ where: { statementId } }),
          prisma.statementRow.count({
            where: {
              statementId,
              matchedPolicyId: { not: null },
              reviewStatus: { not: "SKIPPED" },
            },
          }),
          prisma.statementRow.count({
            where: {
              statementId,
              matchedPolicyId: null,
              carrierId: { not: null },
              reviewStatus: { not: "SKIPPED" },
            },
          }),
          prisma.statementRow.count({
            where: {
              statementId,
              matchedPolicyId: null,
              carrierId: null,
              reviewStatus: { not: "SKIPPED" },
            },
          }),
          prisma.statementRow.count({
            where: { statementId, reviewStatus: "SKIPPED" },
          }),
        ]),
      ]);

      // Enrich with matched policy names
      const matchedIds = rows
        .map((r) => r.matchedPolicyId)
        .filter(Boolean) as string[];

      const matchedPolicies =
        matchedIds.length > 0
          ? await prisma.policy.findMany({
              where: { id: { in: matchedIds }, agencyId: ctx.agencyId },
              select: { id: true, policyNumber: true, insuredName: true },
            })
          : [];
      const policyLookup = new Map(matchedPolicies.map((p) => [p.id, p]));

      const enrichedRows = rows.map((row) => ({
        ...row,
        matchedPolicy: row.matchedPolicyId
          ? (policyLookup.get(row.matchedPolicyId) ?? null)
          : null,
      }));

      res.json({
        data: enrichedRows,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total,
          totalPages: Math.ceil(total / limitNum),
        },
        counts: {
          all: counts[0],
          matched: counts[1],
          needsReview: counts[2],
          noMatch: counts[3],
          skipped: counts[4],
        },
      });
    } catch (err) {
      console.error("[GET /api/statements/:id/rows]", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

// ─── PATCH /api/statements/:id/rows-batch ─────────────────────────────────────

router.patch(
  "/:id/rows-batch",
  requireAuth,
  requireRole("ADMIN", "PRODUCER"),
  validateRequest(batchUpdateStatementRowsSchema),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const ctx = await getAgencyContext(req, res);
      if (!ctx) return;

      const statementId = req.params.id as string;
      const { rowIds, data } = req.body;

      const statement = await prisma.statement.findFirst({
        where: { id: statementId, agencyId: ctx.agencyId },
        select: { id: true, parseStatus: true },
      });
      if (!statement) {
        res.status(404).json({ error: "Not found" });
        return;
      }
      if (statement.parseStatus === "CONFIRMED") {
        res.status(409).json({ error: "Statement already confirmed" });
        return;
      }

      // Verify client-supplied IDs belong to this agency (BUG-005)
      const invalidRef = await findInvalidRowReference(prisma, ctx.agencyId, {
        matchedPolicyId: data?.matchedPolicyId,
        carrierId: data?.carrierId,
      });
      if (invalidRef) {
        res.status(400).json({ error: invalidRef });
        return;
      }

      const allowedKeys = [
        "parsedPolicyNumber",
        "parsedInsuredName",
        "parsedProductType",
        "parsedPremium",
        "parsedCommission",
        "parsedPaymentType",
        "matchedPolicyId",
        "carrierId",
        "reviewStatus",
      ];

      const updateData: any = {};
      for (const key of allowedKeys) {
        if (data && data[key] !== undefined) {
          updateData[key] = data[key];
        }
      }
      // Same "" → null clearing as the single-row PATCH (avoids FK errors)
      if (updateData.matchedPolicyId !== undefined)
        updateData.matchedPolicyId = updateData.matchedPolicyId || null;
      if (updateData.carrierId !== undefined)
        updateData.carrierId = updateData.carrierId || null;

      await prisma.statementRow.updateMany({
        where: {
          id: { in: rowIds },
          statementId,
        },
        data: updateData,
      });

      res.json({ success: true, count: rowIds.length });
    } catch (err) {
      console.error("[PATCH /api/statements/:id/rows-batch]", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

// ─── PATCH /api/statements/:id/rows/:rowId ───────────────────────────────────

router.patch(
  "/:id/rows/:rowId",
  requireAuth,
  requireRole("ADMIN", "PRODUCER"),
  validateRequest(statementRowUpdateSchema),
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
        res.status(404).json({ error: "Not found" });
        return;
      }
      if (statement.parseStatus === "CONFIRMED") {
        res.status(409).json({ error: "Statement already confirmed" });
        return;
      }

      const row = await prisma.statementRow.findFirst({
        where: { id: rowId, statementId },
      });
      if (!row) {
        res.status(404).json({ error: "Row not found" });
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

      // Verify client-supplied IDs belong to this agency (BUG-005)
      const invalidRef = await findInvalidRowReference(prisma, ctx.agencyId, {
        matchedPolicyId,
        carrierId,
      });
      if (invalidRef) {
        res.status(400).json({ error: invalidRef });
        return;
      }

      // If any financial field changed, mark as CORRECTED
      const financialChanged =
        parsedPremium !== undefined ||
        parsedCommission !== undefined ||
        parsedPaymentType !== undefined;

      const updateData: any = {};
      if (parsedPolicyNumber !== undefined)
        updateData.parsedPolicyNumber = parsedPolicyNumber;
      if (parsedInsuredName !== undefined)
        updateData.parsedInsuredName = parsedInsuredName;
      if (parsedProductType !== undefined)
        updateData.parsedProductType = parsedProductType;
      if (parsedPremium !== undefined) updateData.parsedPremium = parsedPremium;
      if (parsedCommission !== undefined)
        updateData.parsedCommission = parsedCommission;
      if (parsedPaymentType !== undefined)
        updateData.parsedPaymentType = parsedPaymentType;
      if (matchedPolicyId !== undefined)
        updateData.matchedPolicyId = matchedPolicyId || null;
      if (carrierId !== undefined) updateData.carrierId = carrierId || null;
      if (reviewStatus !== undefined) updateData.reviewStatus = reviewStatus;
      if (financialChanged && !reviewStatus)
        updateData.reviewStatus = "CORRECTED";

      const updated = await prisma.statementRow.update({
        where: { id: rowId },
        data: updateData,
      });

      res.json(updated);
    } catch (err) {
      console.error("[PATCH /api/statements/:id/rows/:rowId]", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

// ─── POST /api/statements/:id/confirm ────────────────────────────────────────

router.post(
  "/:id/confirm",
  requireAuth,
  requireRole("ADMIN", "PRODUCER"),
  requireActivePlan,
  validateRequest(confirmStatementSchema),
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
        res.status(404).json({ error: "Not found" });
        return;
      }
      // Only NEEDS_REVIEW is confirmable; re-checked atomically by the claim
      // inside the transaction below (throws ConfirmConflictError → 409).
      assertConfirmable(statement.parseStatus);

      // Verify provided carrier belongs to this agency (BUG-005)
      const carrierInput = resolveIdInput(providedCarrierId);
      if (
        carrierInput.kind === "invalid" ||
        (carrierInput.kind === "check" &&
          (await findForeignCarrierIds(prisma, ctx.agencyId, [carrierInput.id]))
            .length > 0)
      ) {
        res.status(400).json({ error: "Invalid carrierId" });
        return;
      }

      if (
        statement.statementPeriod &&
        !normalizeStatementPeriod(statement.statementPeriod)
      ) {
        res.status(400).json({ error: "Invalid statement period" });
        return;
      }

      // Update statement carrier if provided — persisted inside the confirm
      // transaction; reflected locally so row carrier checks below see it.
      const carrierUpdate: { carrierId?: string } = {};
      if (!statement.carrierId && carrierInput.kind === "check") {
        carrierUpdate.carrierId = carrierInput.id;
        statement.carrierId = carrierInput.id;
      }

      // One snapshot of all rows: posted rows and skippedRows both derive from
      // it, and only these exact rows are updated inside the transaction.
      const allRows = await prisma.statementRow.findMany({
        where: { statementId },
      });
      const rows = allRows.filter((r) => r.reviewStatus !== "SKIPPED");
      const skippedCount = allRows.length - rows.length;

      // 1. Pre-load all needed data
      const matchedPolicyIds = [
        ...new Set(
          rows.map((r) => r.matchedPolicyId).filter(Boolean) as string[],
        ),
      ];
      const policies =
        matchedPolicyIds.length > 0
          ? await prisma.policy.findMany({
              where: { id: { in: matchedPolicyIds }, agencyId: ctx.agencyId },
              select: { id: true, carrierId: true, producerId: true },
            })
          : [];
      const policyLookup = new Map(policies.map((p) => [p.id, p]));

      // Pre-load ALL split rules for this agency to avoid N+1 inside calculateSplit
      const splitRules = await prisma.splitRule.findMany({
        where: { agencyId: ctx.agencyId },
        orderBy: [
          { policyId: "asc" }, // non-null (specific) sorts before null (general)
          { carrierId: "asc" },
          { priority: "desc" },
        ],
      });

      // Group split rules by producerId to avoid O(N*M) iteration
      const rulesByProducer = new Map<string, typeof splitRules>();
      for (const rule of splitRules) {
        const key = rule.producerId || "GLOBAL";
        const list = rulesByProducer.get(key) || [];
        list.push(rule);
        rulesByProducer.set(key, list);
      }

      let transactionsCreated = 0;
      let totalAmount = 0;

      const now = new Date();
      const currentPeriod = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
      const statementPeriod = statement.statementPeriod ?? currentPeriod;

      // ── Build transaction payloads + row→transaction pairs ──────────────────
      // Fully synchronous loop — calculateSplitSync uses preloaded rules,
      // so no DB calls or microtask yields per row.
      const transactionsToCreate: any[] = [];
      const rowToTxMapping: { rowId: string; txId: string }[] = [];
      const uniqueCarrierIds = new Set<string>();

      for (const row of rows) {
        const matchedPolicy = row.matchedPolicyId
          ? policyLookup.get(row.matchedPolicyId)
          : null;
        if (row.matchedPolicyId && !matchedPolicy) {
          // Foreign or deleted policy — never post against it (BUG-005)
          res.status(400).json({
            error: `Row ${row.rowIndex + 1} is matched to an unknown policy.`,
          });
          return;
        }
        const rowCarrierId =
          row.carrierId || matchedPolicy?.carrierId || statement.carrierId;

        if (!rowCarrierId) {
          res
            .status(400)
            .json({ error: `Row ${row.rowIndex + 1} is missing a carrier.` });
          return;
        }
        uniqueCarrierIds.add(rowCarrierId);

        const policyId = row.matchedPolicyId || null;
        const producerId = matchedPolicy?.producerId ?? null;

        const agencyCommission = Number(row.parsedCommission ?? 0);
        const producerSpecific = producerId
          ? rulesByProducer.get(producerId) || []
          : [];
        const globalRules = rulesByProducer.get("GLOBAL") || [];
        const producerRules = [...producerSpecific, ...globalRules];
        const { producerAmount, agencyNet } = calculateSplitSync(
          rowCarrierId,
          policyId,
          producerId,
          agencyCommission,
          producerRules,
        );

        const txId = createId();
        rowToTxMapping.push({ rowId: row.id, txId });

        transactionsToCreate.push({
          id: txId,
          agencyId: ctx.agencyId,
          carrierId: rowCarrierId,
          policyId,
          statementId: statement.id,
          producerId,
          transactionDate: now,
          statementPeriod,
          paymentType: (row.parsedPaymentType as any) ?? "RENEWAL",
          policyNumber: row.parsedPolicyNumber ?? "",
          insuredName: row.parsedInsuredName ?? "",
          productType: row.parsedProductType ?? "",
          premium: row.parsedPremium ?? 0,
          agencyCommission: row.parsedCommission ?? 0,
          producerAmount,
          agencyNet,
          isReconciled: false,
        });

        transactionsCreated++;
        totalAmount += agencyCommission;
      }

      // Every carrier we post against must belong to this agency (BUG-005)
      if (
        (
          await findForeignCarrierIds(prisma, ctx.agencyId, [
            ...uniqueCarrierIds,
          ])
        ).length > 0
      ) {
        res.status(400).json({ error: "Invalid carrierId" });
        return;
      }

      // ── Persist everything in one database transaction (Interactive) ────────
      await prisma.$transaction(
        async (tx) => {
          // 0. Atomic claim (ADR-003) — FIRST write. If another confirm won the
          //    race this throws ConfirmConflictError and the whole tx rolls back.
          await claimStatementForConfirm(tx, {
            id: statementId,
            agencyId: ctx.agencyId,
            data: {
              ...carrierUpdate,
              confirmedRows: transactionsCreated,
              skippedRows: skippedCount,
            },
          });

          // 1. Bulk create transactions (ONE query)
          if (transactionsToCreate.length > 0) {
            await tx.commissionTransaction.createMany({
              data: transactionsToCreate,
            });
          }

          // 2. Bulk-link each posted StatementRow to its transactionId and
          // 3. mark exactly those rows CONFIRMED (one bulk UPDATE per chunk)
          await markRowsPosted(tx, statementId, rowToTxMapping);
        },
        // Headroom over the 5s default for large statements on a remote DB
        { maxWait: 10_000, timeout: 30_000 },
      );

      // 3. Run reconciliation for each unique carrier in parallel
      let missingPaymentsFound = 0;
      const periodsToCheck = [statementPeriod];
      try {
        const [year, month] = statementPeriod.split("-").map(Number);
        for (let i = 1; i <= 2; i++) {
          const d = new Date(year, month - 1 - i);
          periodsToCheck.push(
            `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
          );
        }
      } catch (e) {
        console.error("Error generating periods", e);
      }

      // Process carriers in parallel, then sum up findings
      const reconciliationPromises = Array.from(uniqueCarrierIds).map(
        async (cid) => {
          let carrierFound = 0;
          for (const period of periodsToCheck) {
            try {
              const result = await runReconciliation(ctx.agencyId, cid, period);
              if (period === statementPeriod) {
                carrierFound += result.created;
              }
            } catch (err) {
              console.error(`Reconciliation error for ${cid}`, err);
            }
          }
          return carrierFound;
        },
      );

      const counts = await Promise.all(reconciliationPromises);
      missingPaymentsFound = counts.reduce((a, b) => a + b, 0);

      res.json({
        transactionsCreated,
        totalAmount,
        missingPaymentsFound,
      });
    } catch (err) {
      if (err instanceof ConfirmConflictError) {
        res.status(409).json({ error: err.message });
        return;
      }
      console.error("[POST /api/statements/:id/confirm]", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

export default router;
