import OpenAI from 'openai';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { env } from '../../env';

const openai = env.OPENAI_API_KEY ? new OpenAI({ apiKey: env.OPENAI_API_KEY }) : null;
const genAI = env.GEMINI_API_KEY ? new GoogleGenerativeAI(env.GEMINI_API_KEY) : null;

// ─── Types ────────────────────────────────────────────────────────────────────

export interface ParsedStatementRow {
  rowIndex: number;
  policyNumber: string | null;
  insuredName: string | null;
  productType: string | null;
  premium: number | null;
  commissionAmount: number | null;
  paymentType:
  | 'NEW_BUSINESS'
  | 'RENEWAL'
  | 'BONUS'
  | 'OVERRIDE'
  | 'CHARGEBACK'
  | 'ADJUSTMENT'
  | null;
  effectiveDate: string | null; // YYYY-MM-DD
  confidenceScore: number; // 0.0 – 1.0
}

export interface ParsedStatement {
  carrierName: string | null;
  statementPeriod: string | null; // YYYY-MM
  totalAmount: number | null;
  rows: ParsedStatementRow[];
}

// ─── AI Parser ────────────────────────────────────────────────────────────────

export async function parseStatementWithAI(
  textContent: string,
  fileType: string,
  carrierHint?: string,
  imageBuffer?: Buffer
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

  const isImage = ['.jpg', '.jpeg', '.png'].includes(fileType.toLowerCase());

  if (isImage && imageBuffer) {
    const userPrompt = `Parse this insurance commission statement from the uploaded image.
${carrierHint ? `Hint: this statement is from carrier "${carrierHint}"` : ''}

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
    const mimeType = fileType.toLowerCase() === '.png' ? 'image/png' : 'image/jpeg';
    const base64Image = imageBuffer.toString('base64');
    const imageUrl = `data:${mimeType};base64,${base64Image}`;

    let content: string | null = null;

    if (env.AI_PROVIDER === 'gemini' && genAI) {
      const model = genAI.getGenerativeModel({
        model: 'gemini-1.5-flash',
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json',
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
        { role: 'system', content: systemPrompt },
        {
          role: 'user',
          content: [
            { type: 'text', text: userPrompt },
            {
              type: 'image_url',
              image_url: {
                url: imageUrl,
              },
            },
          ],
        },
      ];

      const response = await openai.chat.completions.create({
        model: 'gpt-4o',
        messages,
        temperature: 0.1,
        response_format: { type: 'json_object' },
        max_tokens: 8000,
      });

      content = response.choices[0].message.content;
    } else {
      throw new Error('No AI provider configured');
    }

    if (!content) throw new Error('No response from AI parser');
    const parsed = JSON.parse(content) as ParsedStatement;
    
    if (!parsed.rows || parsed.rows.length === 0) {
      throw new Error('No commission rows could be extracted from this image. The statement might be unreadable or not a valid commission statement.');
    }
    
    return parsed;
  } else {
    // ─── Text Chunking Strategy ───────────────────────────────────────────
    const CHUNK_SIZE = 12000;
    let chunks: string[] = [];

    for (let i = 0; i < textContent.length; i += CHUNK_SIZE) {
      chunks.push(textContent.slice(i, i + CHUNK_SIZE));
    }

    const allRows: ParsedStatementRow[] = [];
    let carrierName: string | null = null;
    let statementPeriod: string | null = null;
    let totalAmount = 0;
    let successfulChunks = 0;
    let lastError: any = null;

    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      const userPrompt = `Parse this insurance commission statement (Part ${i + 1} of ${chunks.length}).
${carrierHint ? `Hint: this statement is from carrier "${carrierHint}"` : ''}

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
        let content: string | null = null;

        if (env.AI_PROVIDER === 'gemini' && genAI) {
          const model = genAI.getGenerativeModel({
            model: 'gemini-1.5-flash',
            generationConfig: {
              temperature: 0.1,
              responseMimeType: 'application/json',
            },
          });

          const result = await model.generateContent([
            { text: systemPrompt },
            { text: userPrompt },
          ]);

          content = result.response.text();
        } else if (openai) {
          const messages: any[] = [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ];

          const response = await openai.chat.completions.create({
            model: 'gpt-4o',
            messages,
            temperature: 0.1,
            response_format: { type: 'json_object' },
            max_tokens: 8000,
          });

          content = response.choices[0].message.content;
        } else {
          throw new Error('No AI provider configured');
        }

        if (!content) continue;

        const parsedChunk = JSON.parse(content) as ParsedStatement;

        if (parsedChunk.carrierName && !carrierName) carrierName = parsedChunk.carrierName;
        if (parsedChunk.statementPeriod && !statementPeriod) statementPeriod = parsedChunk.statementPeriod;
        if (parsedChunk.totalAmount) totalAmount += parsedChunk.totalAmount;

        if (parsedChunk.rows && parsedChunk.rows.length > 0) {
          allRows.push(...parsedChunk.rows);
        }
        successfulChunks++;
      } catch (err) {
        lastError = err;
        console.error(`[AI Parser] Error parsing chunk ${i + 1}/${chunks.length}:`, err);
      }
    }

    if (successfulChunks === 0 && chunks.length > 0) {
      throw new Error(lastError?.message || 'Failed to parse any content from the statement. Please try again.');
    }

    if (allRows.length === 0) {
      throw new Error('No commission rows could be extracted from this document. The statement might be unreadable or not a valid commission statement.');
    }

    // Re-index rows sequentially across chunks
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
}
