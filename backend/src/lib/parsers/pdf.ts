import DOMMatrix from '@thednp/dommatrix';
(global as any).DOMMatrix = DOMMatrix;

// eslint-disable-next-line @typescript-eslint/no-var-requires
const pdfParse = require('pdf-parse');

export async function extractTextFromPDF(buffer: Buffer): Promise<string> {
  if (pdfParse.PDFParse) {
    const parser = new pdfParse.PDFParse({ data: buffer });
    await parser.load();
    const data = await parser.getText();
    return data.text;
  }
  const data = await pdfParse(buffer);
  return data.text;
}
