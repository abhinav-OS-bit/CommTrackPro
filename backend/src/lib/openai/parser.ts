import OpenAI from "openai";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { z } from "zod";
import { env } from "../../env";

const openai = env.OPENAI_API_KEY
  ? new OpenAI({ apiKey: env.OPENAI_API_KEY })
  : null;
const genAI = env.GEMINI_API_KEY
  ? new GoogleGenerativeAI(env.GEMINI_API_KEY)
  : null;

// ─── Amount Helpers ──────────────────────────────────────────────────────────

/**
 * Parses a money string preserving sign. Negative forms: "(1,234.56)",
 * "$(5.00)", "12.00-", "-12". Returns null for empty / placeholder / garbage.
 */
export function parseSignedAmount(raw: string | null | undefined): number | null {
  if (raw == null) return null;
  const s = raw.trim();
  if (!s || s === "-" || s.toUpperCase() === "N/A") return null;
  // Keep only characters meaningful for amounts (drops $, letters, spaces).
  // A sign is valid only as a leading "-"/"+", a trailing "-", or parentheses
  // ("-(5)" and "(5)-" are treated as negative).
  const t = s.replace(/[^0-9.,()+-]+/g, "");
  const m = t.match(/^([+-]?)(\(?)([0-9.,]+)(\)?)(-?)$/);
  if (!m) return null;
  const [, lead, open, digits, close, trail] = m;
  if (!open !== !close) return null;
  if (lead === "-" && trail === "-") return null;
  const num = parseFloat(digits.replace(/,/g, ""));
  if (isNaN(num)) return null;
  const negative = lead === "-" || !!open || trail === "-";
  return negative && num !== 0 ? -num : num;
}

/** Clamps a confidence score to [0, 1]; non-numeric falls back to 0. */
export function clampConfidence(v: number | string): number {
  const n = typeof v === "number" ? v : parseFloat(v);
  if (!Number.isFinite(n)) return 0;
  return Math.min(1, Math.max(0, n));
}

// ─── Types & Schemas ─────────────────────────────────────────────────────────

export const parsedStatementRowSchema = z.object({
  rowIndex: z.number().int().nonnegative(),
  policyNumber: z.string().nullable(),
  insuredName: z.string().nullable(),
  productType: z.string().nullable(),
  premium: z
    .union([z.number(), z.string()])
    .nullable()
    .transform((v) => (typeof v === "string" ? parseSignedAmount(v) : v)),
  commissionAmount: z
    .union([z.number(), z.string()])
    .nullable()
    .transform((v) => (typeof v === "string" ? parseSignedAmount(v) : v)),
  paymentType: z
    .enum([
      "NEW_BUSINESS",
      "RENEWAL",
      "BONUS",
      "OVERRIDE",
      "CHARGEBACK",
      "ADJUSTMENT",
    ])
    .nullable(),
  effectiveDate: z.string().nullable(),
  confidenceScore: z.union([z.number(), z.string()]).transform(clampConfidence),
});
export type ParsedStatementRow = z.infer<typeof parsedStatementRowSchema>;

export const parsedStatementSchema = z.object({
  carrierName: z.string().nullable(),
  statementPeriod: z.string().nullable(),
  totalAmount: z
    .union([z.number(), z.string()])
    .nullable()
    .transform((v) => (typeof v === "string" ? parseSignedAmount(v) : v)),
  rows: z.array(parsedStatementRowSchema),
});
export type ParsedStatement = z.infer<typeof parsedStatementSchema>;

export const extractionSchemaZod = z.object({
  carrierName: z.string().nullable(),
  statementPeriod: z.string().nullable(),
  totalAmount: z.number().nullable(),
  strategy: z.enum(["delimited", "regex"]),
  delimiter: z.string().optional().nullable(),
  columnMapping: z
    .object({
      policyNumber: z.number().optional().nullable(),
      insuredName: z.number().optional().nullable(),
      productType: z.number().optional().nullable(),
      premium: z.number().optional().nullable(),
      commissionAmount: z.number().optional().nullable(),
      paymentType: z.number().optional().nullable(),
      effectiveDate: z.number().optional().nullable(),
    })
    .optional()
    .nullable(),
  regexPattern: z.string().optional().nullable(),
  skipLines: z.number().int().nonnegative(),
  headerPattern: z.string().optional().nullable(),
  sampleRows: z.array(parsedStatementRowSchema).optional().nullable(),
});
export type ExtractionSchema = z.infer<typeof extractionSchemaZod>;

// ─── Helpers ─────────────────────────────────────────────────────────────────

function cleanJsonResponse(content: string): string {
  let clean = content.trim();
  if (clean.startsWith("```json")) {
    clean = clean.replace(/^```json\n?/, "").replace(/\n?```$/, "");
  } else if (clean.startsWith("```")) {
    clean = clean.replace(/^```\n?/, "").replace(/\n?```$/, "");
  }
  return clean;
}

async function callLLM(
  systemPrompt: string,
  userPrompt: string,
  retries = 3,
): Promise<string> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    const timeoutMs = 60000; // 60 seconds
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      let content: string | null = null;

      if (env.AI_PROVIDER === "gemini" && genAI) {
        const model = genAI.getGenerativeModel({
          model: "gemini-1.5-flash",
          generationConfig: {
            temperature: 0.1,
            responseMimeType: "application/json",
          },
        });

        const result = await model.generateContent(
          [{ text: systemPrompt }, { text: userPrompt }],
          { signal: controller.signal } as any,
        );

        content = result.response.text();
      } else if (openai) {
        const response = await openai.chat.completions.create(
          {
            model: "gpt-4o",
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: userPrompt },
            ],
            temperature: 0.1,
            response_format: { type: "json_object" },
            max_tokens: 4096,
          },
          { signal: controller.signal } as any,
        );

        content = response.choices[0].message.content;
      } else {
        throw new Error("No AI provider configured");
      }

      if (!content) throw new Error("No response from AI");
      return cleanJsonResponse(content);
    } catch (err: any) {
      const isRateLimit =
        err?.status === 429 ||
        err?.message?.includes("429") ||
        err?.message?.includes("Too Many Requests");
      if (attempt === retries || !isRateLimit) {
        throw err;
      }
      const delay = Math.pow(2, attempt) * 1000 + Math.random() * 1000;
      console.warn(
        `[callLLM] Rate limit hit. Retrying in ${Math.round(delay)}ms... (Attempt ${attempt + 1}/${retries})`,
      );
      await new Promise((resolve) => setTimeout(resolve, delay));
    } finally {
      clearTimeout(timeoutId);
    }
  }
  throw new Error("Unreachable");
}

export function parseNumber(val: string | undefined | null): number | null {
  return parseSignedAmount(val);
}

function classifyPaymentType(
  val: string | undefined | null,
): ParsedStatementRow["paymentType"] {
  if (!val) return null;
  const upper = val
    .toUpperCase()
    .replace(/[\s_-]+/g, "_")
    .trim();
  // IMPORTANT: Check RENEW before NEW because "RENEWAL" contains "NEW"
  if (upper.includes("RENEW")) return "RENEWAL";
  if (upper.includes("NEW") || upper.includes("INITIAL")) return "NEW_BUSINESS";
  if (upper.includes("BONUS") || upper.includes("INCENTIVE")) return "BONUS";
  if (upper.includes("OVERRIDE")) return "OVERRIDE";
  if (
    upper.includes("CHARGE") ||
    upper.includes("CLAW") ||
    upper.includes("REVERSAL")
  )
    return "CHARGEBACK";
  if (upper.includes("ADJUST") || upper.includes("CORRECTION"))
    return "ADJUSTMENT";
  // Direct enum match
  const validTypes = [
    "NEW_BUSINESS",
    "RENEWAL",
    "BONUS",
    "OVERRIDE",
    "CHARGEBACK",
    "ADJUSTMENT",
  ];
  if (validTypes.includes(upper))
    return upper as ParsedStatementRow["paymentType"];
  return null;
}

export function normalizeDate(val: string | undefined | null): string | null {
  if (!val) return null;
  const trimmed = val.trim();
  // Already YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  // MM/DD/YYYY
  const mdyMatch = trimmed.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (mdyMatch)
    return `${mdyMatch[3]}-${mdyMatch[1].padStart(2, "0")}-${mdyMatch[2].padStart(2, "0")}`;
  // YYYY/MM/DD
  const ymdMatch = trimmed.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
  if (ymdMatch)
    return `${ymdMatch[1]}-${ymdMatch[2].padStart(2, "0")}-${ymdMatch[3].padStart(2, "0")}`;
  return null;
}

// ─── Pass 2: Local Extraction ────────────────────────────────────────────────

function extractRowsLocally(
  textContent: string,
  schema: ExtractionSchema,
): ParsedStatementRow[] {
  const lines = textContent.split("\n");
  const rows: ParsedStatementRow[] = [];

  let headerRegex: RegExp | null = null;
  if (schema.headerPattern) {
    try {
      headerRegex = new RegExp(schema.headerPattern, "i");
    } catch {
      // Invalid header pattern from LLM, ignore
    }
  }

  let dataRegex: RegExp | null = null;
  if (schema.strategy === "regex" && schema.regexPattern) {
    try {
      dataRegex = new RegExp(schema.regexPattern);
    } catch {
      // Invalid regex from LLM — will fall through to fallback
      console.warn(
        "[Hybrid Parser] LLM-provided regex is invalid, will use fallback.",
      );
    }
  }

  let rowIndex = 0;

  for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
    const line = lines[lineIdx].trim();
    if (!line) continue;

    // Skip initial header lines
    if (lineIdx < schema.skipLines) continue;

    // Skip repeating page headers
    if (headerRegex && headerRegex.test(line)) continue;

    if (
      schema.strategy === "delimited" &&
      schema.delimiter &&
      schema.columnMapping
    ) {
      const cols = line.split(schema.delimiter).map((c) => c.trim());

      // Heuristic: skip lines that don't have enough columns
      const validIndices = Object.values(schema.columnMapping).filter(
        (v) => v != null,
      ) as number[];
      const expectedCols =
        validIndices.length > 0 ? Math.max(...validIndices) + 1 : 0;
      if (cols.length < expectedCols) continue;

      const policyCol =
        schema.columnMapping.policyNumber != null
          ? cols[schema.columnMapping.policyNumber]
          : null;
      if (policyCol && /^(policy|number|id|#)/i.test(policyCol)) continue;

      const premium =
        schema.columnMapping.premium != null
          ? parseNumber(cols[schema.columnMapping.premium])
          : null;
      const commission =
        schema.columnMapping.commissionAmount != null
          ? parseNumber(cols[schema.columnMapping.commissionAmount])
          : null;

      // Skip lines where both premium and commission are non-numeric (likely sub-headers or totals)
      if (premium === null && commission === null) continue;

      // Handle effective date: check if it's in the current columns OR on the next line
      // (PDF text extraction often wraps the last column to a new line)
      let effectiveDate: string | null = null;
      if (schema.columnMapping.effectiveDate != null) {
        effectiveDate = normalizeDate(cols[schema.columnMapping.effectiveDate]);
      }
      // If no date found in columns, peek at the next line for a standalone date
      if (!effectiveDate && lineIdx + 1 < lines.length) {
        const nextLine = lines[lineIdx + 1].trim();
        // If the next line is a date-only line (no delimiter), treat it as the effective date
        if (
          nextLine &&
          !nextLine.includes(schema.delimiter) &&
          /^\d{4}-\d{2}-\d{2}$/.test(nextLine)
        ) {
          effectiveDate = normalizeDate(nextLine);
        }
      }

      const row: ParsedStatementRow = {
        rowIndex,
        policyNumber: policyCol || null,
        insuredName:
          schema.columnMapping.insuredName != null
            ? cols[schema.columnMapping.insuredName] || null
            : null,
        productType:
          schema.columnMapping.productType != null
            ? cols[schema.columnMapping.productType] || null
            : null,
        premium,
        commissionAmount: commission,
        paymentType:
          schema.columnMapping.paymentType != null
            ? classifyPaymentType(cols[schema.columnMapping.paymentType])
            : null,
        effectiveDate,
        confidenceScore: 0.85,
      };

      rows.push(row);
      rowIndex++;
    } else if (schema.strategy === "regex" && dataRegex) {
      const match = dataRegex.exec(line);
      if (!match) continue;

      const groups = match.groups || {};

      const premium = parseNumber(groups.premium || match[4]);
      const commission = parseNumber(
        groups.commissionAmount || groups.commission || match[5],
      );

      if (premium === null && commission === null) continue;

      const row: ParsedStatementRow = {
        rowIndex,
        policyNumber: groups.policyNumber || match[1] || null,
        insuredName: groups.insuredName || match[2] || null,
        productType: groups.productType || match[3] || null,
        premium,
        commissionAmount: commission,
        paymentType: classifyPaymentType(groups.paymentType || match[6]),
        effectiveDate: normalizeDate(groups.effectiveDate || match[7]),
        confidenceScore: 0.8,
      };

      rows.push(row);
      rowIndex++;
    }
  }

  return rows;
}

// ─── AI Parser (Main Entry) ──────────────────────────────────────────────────

export async function parseStatementWithAI(
  textContent: string,
  fileType: string,
  carrierHint?: string,
  imageBuffer?: Buffer,
): Promise<ParsedStatement> {
  const isImage = [".jpg", ".jpeg", ".png"].includes(fileType.toLowerCase());

  // ─── Image Path (unchanged — LLM parses all rows directly) ─────────────
  if (isImage && imageBuffer) {
    return parseImageStatement(imageBuffer, fileType, carrierHint);
  }

  // ─── Text Path — Hybrid Two-Pass Architecture ─────────────────────────
  console.log(
    `[Hybrid Parser] Starting two-pass parse for ${fileType} file (${textContent.length} chars)`,
  );
  const startTime = Date.now();

  // === PASS 1: LLM Schema Discovery ===
  const lines = textContent.split("\n");
  const sampleSize = Math.min(lines.length, 60);
  const sampleText = lines.slice(0, sampleSize).join("\n");

  console.log(
    `[Hybrid Parser] Pass 1: Sending ${sampleSize} sample lines to LLM for schema discovery...`,
  );

  const schemaPrompt = `You are an expert data extraction engineer analyzing an insurance commission statement.

Your task is to analyze the SAMPLE below and return a JSON extraction schema that can be used to programmatically parse ALL rows in the full document using simple JavaScript string operations (split, regex).

SAMPLE (first ${sampleSize} lines of the document):
---
${sampleText}
---

${carrierHint ? `Hint: this statement is from carrier "${carrierHint}"` : ""}

Respond with ONLY valid JSON in this exact format:
{
  "carrierName": string | null,
  "statementPeriod": "YYYY-MM" | null,
  "totalAmount": number | null,
  "strategy": "delimited" | "regex",
  "delimiter": string | null,
  "columnMapping": {
    "policyNumber": <column_index_int> | null,
    "insuredName": <column_index_int> | null,
    "productType": <column_index_int> | null,
    "premium": <column_index_int> | null,
    "commissionAmount": <column_index_int> | null,
    "paymentType": <column_index_int> | null,
    "effectiveDate": <column_index_int> | null
  },
  "regexPattern": string | null,
  "skipLines": <number_of_header_lines_to_skip>,
  "headerPattern": "<regex_to_match_repeating_page_headers>" | null,
  "sampleRows": [
    {
      "rowIndex": 0,
      "policyNumber": string | null,
      "insuredName": string | null,
      "productType": string | null,
      "premium": number | null,
      "commissionAmount": number | null,
      "paymentType": "NEW_BUSINESS"|"RENEWAL"|"BONUS"|"OVERRIDE"|"CHARGEBACK"|"ADJUSTMENT"|null,
      "effectiveDate": "YYYY-MM-DD" | null,
      "confidenceScore": number
    }
  ]
}

RULES:
1. If the data rows are separated by a clear delimiter (pipe |, comma, tab, semicolon), set strategy="delimited", set "delimiter" to the character, and set "columnMapping" to 0-based column indices.
2. If there is no clear delimiter (e.g. fixed-width columns), set strategy="regex" and provide a "regexPattern" that uses named capture groups: (?<policyNumber>...), (?<insuredName>...), etc.
3. "skipLines" = the number of lines at the top before data rows begin (title, header row, blank lines).
4. "headerPattern" = a regex that matches header rows that repeat on each page (e.g. column header lines). Set null if there are no repeating headers.
5. "sampleRows" = parse the FIRST 5 actual data rows from the sample as validation. Include all fields.
6. For "columnMapping", only include fields that actually exist in the data. Use null for fields not present.
7. Column indices in "columnMapping" are 0-based after splitting by the delimiter.`;

  let schema: ExtractionSchema;
  try {
    const llmResponse = await callLLM(
      "You are a data extraction schema generator. Return only valid JSON. No explanations.",
      schemaPrompt,
    );
    const rawJson = JSON.parse(cleanJsonResponse(llmResponse));
    schema = extractionSchemaZod.parse(rawJson);
  } catch (err) {
    console.error("[Hybrid Parser] LLM schema parsing/validation failed:", err);
    console.warn(
      "[Hybrid Parser] Falling back to LLM chunk parse due to schema failure...",
    );
    return fallbackChunkParse(textContent, carrierHint);
  }

  console.log(
    `[Hybrid Parser] Pass 1 complete. Strategy: ${schema.strategy}, Delimiter: "${schema.delimiter}", SkipLines: ${schema.skipLines}`,
  );
  console.log(
    `[Hybrid Parser] LLM returned ${schema.sampleRows?.length || 0} sample rows for validation.`,
  );

  // === PASS 2: Local Deterministic Extraction ===
  console.log(`[Hybrid Parser] Pass 2: Extracting all rows locally...`);

  const allRows = extractRowsLocally(textContent, schema);

  const pass2Time = Date.now();
  console.log(
    `[Hybrid Parser] Pass 2 complete. Extracted ${allRows.length} rows locally in ${pass2Time - startTime}ms`,
  );

  // === VALIDATION & FALLBACK ===
  // If local extraction found very few rows compared to what we'd expect,
  // fall back to a small LLM chunk-based parse as a safety net
  if (allRows.length < 5 && lines.length > 20) {
    console.warn(
      `[Hybrid Parser] Local extraction only found ${allRows.length} rows from ${lines.length} lines. Falling back to LLM chunk parse...`,
    );
    return fallbackChunkParse(textContent, carrierHint);
  }

  console.log(
    `[Hybrid Parser] Total time: ${Date.now() - startTime}ms for ${allRows.length} rows`,
  );

  return {
    carrierName: schema.carrierName,
    statementPeriod: schema.statementPeriod,
    totalAmount: schema.totalAmount,
    rows: allRows,
  };
}

// ─── Image Statement Parser (unchanged) ──────────────────────────────────────

async function parseImageStatement(
  imageBuffer: Buffer,
  fileType: string,
  carrierHint?: string,
): Promise<ParsedStatement> {
  const systemPrompt = `You are an expert insurance commission statement parser.
Your job is to extract structured data from insurance carrier commission statements.
These statements come in many different formats — PDFs, Excel exports, CSV files, or images.

You must extract:
1. The carrier/insurance company name
2. The statement period (month and year)
3. Every row of commission data

For each row, extract:
- Policy number (the unique ID for the insurance policy)
- Insured name (the policyholder's name)
- Product type (the type of insurance, e.g. "HMO", "PPO", "Term Life", "Medicare Advantage Plan C")
- Premium amount (the insurance premium, in dollars)
- Commission amount (the commission paid to the agent/agency, in dollars)
- Payment type: classify as one of: NEW_BUSINESS (new policy), RENEWAL (existing policy renewed), BONUS (bonus/incentive), OVERRIDE (override commission), CHARGEBACK (reversal/clawback), ADJUSTMENT (other adjustment)
- Effective date (the date the policy took effect, if present)

Assign a confidence score 0.0–1.0 for each row:
- 1.0: all fields clearly present and unambiguous
- 0.7–0.9: most fields present, minor uncertainty
- 0.4–0.6: significant uncertainty or missing fields
- below 0.4: very uncertain, needs manual review

Return ONLY valid JSON matching the schema. No explanation, no markdown, no code blocks.`;

  const userPrompt = `Parse this insurance commission statement from the uploaded image.
${carrierHint ? `Hint: this statement is from carrier "${carrierHint}"` : ""}

Return JSON in exactly this format:
{
  "carrierName": string | null,
  "statementPeriod": "YYYY-MM" | null,
  "totalAmount": number | null,
  "rows": [
    {
      "rowIndex": 0,
      "policyNumber": string | null,
      "insuredName": string | null,
      "productType": string | null,
      "premium": number | null,
      "commissionAmount": number | null,
      "paymentType": "NEW_BUSINESS"|"RENEWAL"|"BONUS"|"OVERRIDE"|"CHARGEBACK"|"ADJUSTMENT"|null,
      "effectiveDate": "YYYY-MM-DD" | null,
      "confidenceScore": number
    }
  ]
}`;
  const mimeType =
    fileType.toLowerCase() === ".png" ? "image/png" : "image/jpeg";
  const base64Image = imageBuffer.toString("base64");
  const imageUrl = `data:${mimeType};base64,${base64Image}`;

  let content: string | null = null;

  if (env.AI_PROVIDER === "gemini" && genAI) {
    const model = genAI.getGenerativeModel({
      model: "gemini-1.5-flash",
      generationConfig: {
        temperature: 0.1,
        responseMimeType: "application/json",
      },
    });

    const imagePart = {
      inlineData: {
        data: base64Image,
        mimeType,
      },
    };

    const result = await model.generateContent([
      { text: systemPrompt },
      { text: userPrompt },
      imagePart,
    ]);

    content = result.response.text();
  } else if (openai) {
    const messages: any[] = [
      { role: "system", content: systemPrompt },
      {
        role: "user",
        content: [
          { type: "text", text: userPrompt },
          {
            type: "image_url",
            image_url: {
              url: imageUrl,
            },
          },
        ],
      },
    ];

    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages,
      temperature: 0.1,
      response_format: { type: "json_object" },
      max_tokens: 8000,
    });

    content = response.choices[0].message.content;
  } else {
    throw new Error("No AI provider configured");
  }

  if (!content) throw new Error("No response from AI parser");

  let parsed: ParsedStatement;
  try {
    const rawJson = JSON.parse(cleanJsonResponse(content));
    parsed = parsedStatementSchema.parse(rawJson);
  } catch (err) {
    console.error("[Image Parser] LLM schema validation failed:", err);
    throw new Error(
      "AI returned an invalid data format. Please try again or process manually.",
    );
  }

  if (!parsed.rows || parsed.rows.length === 0) {
    throw new Error(
      "No commission rows could be extracted from this image. The statement might be unreadable or not a valid commission statement.",
    );
  }

  // Assign rowIndex sequentially just in case
  parsed.rows.forEach((row, i) => {
    row.rowIndex = i;
  });

  return parsed;
}

// ─── Fallback: Small LLM Chunk Parse ─────────────────────────────────────────
// Used only when the hybrid approach fails (e.g. truly unstructured documents)

async function fallbackChunkParse(
  textContent: string,
  carrierHint?: string,
): Promise<ParsedStatement> {
  console.log("[Fallback Parser] Using LLM chunk-based parsing...");

  const systemPrompt = `You are an expert insurance commission statement parser.
Extract structured data from insurance carrier commission statements.
Return ONLY valid JSON. No explanation, no markdown, no code blocks.`;

  const LINES_PER_CHUNK = 50;
  const lines = textContent.split("\n");
  const chunks: string[] = [];
  for (let i = 0; i < lines.length; i += LINES_PER_CHUNK) {
    chunks.push(lines.slice(i, i + LINES_PER_CHUNK).join("\n"));
  }

  const allRows: ParsedStatementRow[] = [];
  let carrierName: string | null = null;
  let statementPeriod: string | null = null;
  let totalAmount = 0;
  let successfulChunks = 0;

  const BATCH_SIZE = 5;
  for (
    let batchStart = 0;
    batchStart < chunks.length;
    batchStart += BATCH_SIZE
  ) {
    const batchChunks = chunks.slice(batchStart, batchStart + BATCH_SIZE);

    await Promise.all(
      batchChunks.map(async (chunk, batchIndex) => {
        const i = batchStart + batchIndex;
        const userPrompt = `Parse this insurance commission statement (Part ${i + 1} of ${chunks.length}).
${carrierHint ? `Hint: this statement is from carrier "${carrierHint}"` : ""}

Statement content:
---
${chunk}
---

Return JSON in exactly this format:
{
  "carrierName": string | null,
  "statementPeriod": "YYYY-MM" | null,
  "totalAmount": number | null,
  "rows": [
    {
      "rowIndex": 0,
      "policyNumber": string | null,
      "insuredName": string | null,
      "productType": string | null,
      "premium": number | null,
      "commissionAmount": number | null,
      "paymentType": "NEW_BUSINESS"|"RENEWAL"|"BONUS"|"OVERRIDE"|"CHARGEBACK"|"ADJUSTMENT"|null,
      "effectiveDate": "YYYY-MM-DD" | null,
      "confidenceScore": number
    }
  ]
}`;

        try {
          const content = await callLLM(systemPrompt, userPrompt);
          const rawJson = JSON.parse(cleanJsonResponse(content));
          const parsedChunk = parsedStatementSchema.parse(rawJson);

          if (parsedChunk.carrierName && !carrierName)
            carrierName = parsedChunk.carrierName;
          if (parsedChunk.statementPeriod && !statementPeriod)
            statementPeriod = parsedChunk.statementPeriod;
          if (parsedChunk.totalAmount) totalAmount += parsedChunk.totalAmount;

          if (parsedChunk.rows && parsedChunk.rows.length > 0) {
            allRows.push(...parsedChunk.rows);
          }
          successfulChunks++;
        } catch (err) {
          console.error(
            `[Fallback Parser] Error parsing chunk ${i + 1}/${chunks.length}:`,
            err,
          );
        }
      }),
    );
  }

  if (allRows.length === 0) {
    throw new Error(
      "No commission rows could be extracted from this document.",
    );
  }

  allRows.forEach((row, index) => {
    row.rowIndex = index;
  });

  return {
    carrierName,
    statementPeriod,
    totalAmount: totalAmount > 0 ? totalAmount : null,
    rows: allRows,
  };
}
