import * as XLSX from 'xlsx';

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

const HEADERS = [
  'Date',
  'Carrier',
  'Policy Number',
  'Insured Name',
  'Product Type',
  'Payment Type',
  'Premium',
  'Commission Rate',
  'Agency Commission',
  'Producer',
  'Producer Amount',
  'Agency Net',
  'Notes',
];

function mapRow(t: TxForExport) {
  return {
    Date: new Date(t.transactionDate).toLocaleDateString(),
    Carrier: t.carrier.name,
    'Policy Number': t.policyNumber,
    'Insured Name': t.insuredName,
    'Product Type': t.productType,
    'Payment Type': t.paymentType,
    Premium: Number(t.premium),
    'Commission Rate': t.commissionRate ? Number(t.commissionRate) : null,
    'Agency Commission': Number(t.agencyCommission),
    Producer: t.producer?.name ?? '',
    'Producer Amount': Number(t.producerAmount),
    'Agency Net': Number(t.agencyNet),
    Notes: t.notes ?? '',
  };
}

export function transactionsToCSV(transactions: TxForExport[]): string {
  const rows = transactions.map((t) => {
    const m = mapRow(t);
    return [
      m.Date,
      m.Carrier,
      m['Policy Number'],
      m['Insured Name'],
      m['Product Type'],
      m['Payment Type'],
      Number(m.Premium).toFixed(2),
      m['Commission Rate'] !== null ? Number(m['Commission Rate']).toFixed(4) : '',
      Number(m['Agency Commission']).toFixed(2),
      m.Producer,
      Number(m['Producer Amount']).toFixed(2),
      Number(m['Agency Net']).toFixed(2),
      m.Notes,
    ];
  });
  return [HEADERS, ...rows].map((r) => r.map((c) => `"${c}"`).join(',')).join('\n');
}

export function transactionsToExcel(transactions: TxForExport[]): Buffer {
  const data = transactions.map(mapRow);
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Commissions');
  return Buffer.from(XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }));
}
