import * as XLSX from "xlsx";

interface TxForExport {
  transactionDate: string | Date;
  carrier: { name: string };
  policyNumber: string;
  insuredName: string;
  productType: string;
  paymentType: string;
  premium: number | string;
  commissionRate: number | string | null;
  agencyCommission: number | string;
  producer: { name: string } | null;
  producerAmount: number | string;
  agencyNet: number | string;
  notes: string | null;
}

// ─── Formula-injection neutralization ────────────────────────────────────────
const NUMERIC_RE = /^-?\d+(\.\d+)?$/;
const FORMULA_RE = /^[=+\-@\t\r]/;

// Prefix risky text with a single quote (OWASP); numeric values stay intact.
function neutralizeFormula(s: string): string {
  return FORMULA_RE.test(s) && !NUMERIC_RE.test(s) ? `'${s}` : s;
}

export function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? "" : String(value);
  const s = neutralizeFormula(raw);
  return `"${s.replace(/"/g, "\"\"")}"`;
}

function neutralizeSheet(ws: XLSX.WorkSheet): XLSX.WorkSheet {
  for (const key of Object.keys(ws)) {
    if (key.startsWith("!")) continue;
    const cell = ws[key] as XLSX.CellObject;
    if (cell && cell.t === "s" && typeof cell.v === "string") {
      cell.v = neutralizeFormula(cell.v);
      if (cell.w !== undefined) cell.w = cell.v;
    }
  }
  return ws;
}

const HEADERS = [
  "Date",
  "Carrier",
  "Policy Number",
  "Insured Name",
  "Product Type",
  "Payment Type",
  "Premium",
  "Commission Rate",
  "Agency Commission",
  "Producer",
  "Producer Amount",
  "Agency Net",
  "Notes",
];

function mapRow(t: TxForExport) {
  return {
    Date: new Date(t.transactionDate).toLocaleDateString(),
    Carrier: t.carrier.name,
    "Policy Number": t.policyNumber,
    "Insured Name": t.insuredName,
    "Product Type": t.productType,
    "Payment Type": t.paymentType,
    Premium: Number(t.premium),
    "Commission Rate": t.commissionRate ? Number(t.commissionRate) : null,
    "Agency Commission": Number(t.agencyCommission),
    Producer: t.producer?.name ?? "",
    "Producer Amount": Number(t.producerAmount),
    "Agency Net": Number(t.agencyNet),
    Notes: t.notes ?? "",
  };
}

export const TRANSACTIONS_CSV_HEADER = HEADERS.map((c) => `"${c}"`).join(",");

export function transactionToCSVRow(t: TxForExport): string {
  const m = mapRow(t);
  const row = [
    m.Date,
    m.Carrier,
    m["Policy Number"],
    m["Insured Name"],
    m["Product Type"],
    m["Payment Type"],
    Number(m.Premium).toFixed(2),
    m["Commission Rate"] !== null
      ? Number(m["Commission Rate"]).toFixed(4)
      : "",
    Number(m["Agency Commission"]).toFixed(2),
    m.Producer,
    Number(m["Producer Amount"]).toFixed(2),
    Number(m["Agency Net"]).toFixed(2),
    m.Notes,
  ];
  return row.map(escapeCsvCell).join(",");
}

export function transactionsToCSV(transactions: TxForExport[]): string {
  const rows = transactions.map(transactionToCSVRow);
  return [TRANSACTIONS_CSV_HEADER, ...rows].join("\n");
}

export function transactionsToExcel(transactions: TxForExport[]): Buffer {
  const data = transactions.map(mapRow);
  const ws = neutralizeSheet(XLSX.utils.json_to_sheet(data));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Commissions");
  return Buffer.from(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }));
}

export function reportToCSV(reportType: string, data: any[]): string {
  let headers: string[] = [];
  let mapFn: (item: any) => any[] = () => [];

  switch (reportType) {
    case "commission-by-carrier":
      headers = ["Carrier Name", "Total Commission", "Transaction Count"];
      mapFn = (item) => [
        item.carrierName,
        Number(item.totalCommission).toFixed(2),
        item.transactionCount,
      ];
      break;
    case "commission-by-producer":
      headers = ["Producer Name", "Total Producer Amount", "Policy Count"];
      mapFn = (item) => [
        item.producerName,
        Number(item.totalProducerAmount).toFixed(2),
        item.policyCount,
      ];
      break;
    case "commission-by-policy-type":
      headers = [
        "Product Type",
        "Total Commission",
        "Policy Count",
        "Avg Commission",
      ];
      mapFn = (item) => [
        item.productType ?? "N/A",
        Number(item.totalCommission).toFixed(2),
        item.policyCount,
        Number(item.avgCommission).toFixed(2),
      ];
      break;
    case "chargeback-summary":
      headers = ["Carrier Name", "Chargeback Count", "Total Chargeback Amount"];
      mapFn = (item) => [
        item.carrierName,
        item.chargebackCount,
        Number(item.totalChargebackAmount).toFixed(2),
      ];
      break;
    case "year-over-year":
      headers = ["Month", "Current Year", "Previous Year"];
      mapFn = (item) => [
        item.month,
        Number(item.currentYear).toFixed(2),
        Number(item.previousYear).toFixed(2),
      ];
      break;
    case "missing-payments-summary":
      headers = [
        "Carrier Name",
        "Open Count",
        "Open Variance",
        "Investigating Count",
        "Resolved Count",
      ];
      mapFn = (item) => [
        item.carrierName,
        item.openCount,
        Number(item.openVariance).toFixed(2),
        item.investigatingCount,
        item.resolvedCount,
      ];
      break;
    default:
      throw new Error(`Unknown report type: ${reportType}`);
  }

  const rows = data.map(mapFn);
  return [headers, ...rows]
    .map((r) => r.map(escapeCsvCell).join(","))
    .join("\n");
}

export function reportToExcel(reportType: string, data: any[]): Buffer {
  let headers: string[] = [];
  let mapFn: (item: any) => Record<string, any> = () => ({});

  switch (reportType) {
    case "commission-by-carrier":
      headers = ["Carrier Name", "Total Commission", "Transaction Count"];
      mapFn = (item) => ({
        "Carrier Name": item.carrierName,
        "Total Commission": Number(item.totalCommission),
        "Transaction Count": item.transactionCount,
      });
      break;
    case "commission-by-producer":
      headers = ["Producer Name", "Total Producer Amount", "Policy Count"];
      mapFn = (item) => ({
        "Producer Name": item.producerName,
        "Total Producer Amount": Number(item.totalProducerAmount),
        "Policy Count": item.policyCount,
      });
      break;
    case "commission-by-policy-type":
      headers = [
        "Product Type",
        "Total Commission",
        "Policy Count",
        "Avg Commission",
      ];
      mapFn = (item) => ({
        "Product Type": item.productType ?? "N/A",
        "Total Commission": Number(item.totalCommission),
        "Policy Count": item.policyCount,
        "Avg Commission": Number(item.avgCommission),
      });
      break;
    case "chargeback-summary":
      headers = ["Carrier Name", "Chargeback Count", "Total Chargeback Amount"];
      mapFn = (item) => ({
        "Carrier Name": item.carrierName,
        "Chargeback Count": item.chargebackCount,
        "Total Chargeback Amount": Number(item.totalChargebackAmount),
      });
      break;
    case "year-over-year":
      headers = ["Month", "Current Year", "Previous Year"];
      mapFn = (item) => ({
        Month: item.month,
        "Current Year": Number(item.currentYear),
        "Previous Year": Number(item.previousYear),
      });
      break;
    case "missing-payments-summary":
      headers = [
        "Carrier Name",
        "Open Count",
        "Open Variance",
        "Investigating Count",
        "Resolved Count",
      ];
      mapFn = (item) => ({
        "Carrier Name": item.carrierName,
        "Open Count": item.openCount,
        "Open Variance": Number(item.openVariance),
        "Investigating Count": item.investigatingCount,
        "Resolved Count": item.resolvedCount,
      });
      break;
    default:
      throw new Error(`Unknown report type: ${reportType}`);
  }

  const ws = neutralizeSheet(XLSX.utils.json_to_sheet(data.map(mapFn)));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Report");
  return Buffer.from(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }));
}
