import { describe, it, expect } from "vitest";
import * as XLSX from "xlsx";
import {
  escapeCsvCell,
  transactionsToCSV,
  transactionsToExcel,
  reportToCSV,
  reportToExcel,
} from "./export";

const decimalLike = { toString: () => "-12.50", toFixed: () => "-12.50" };

describe("escapeCsvCell", () => {
  const cases: [string, unknown, string][] = [
    ["DDE formula", "=cmd|' /c calc'!A1", `"'=cmd|' /c calc'!A1"`],
    ["plus formula", "+1+1", `"'+1+1"`],
    ["minus formula", "-2+3", `"'-2+3"`],
    ["at formula", "@SUM(A1)", `"'@SUM(A1)"`],
    ["tab prefix", "\t=1", `"'\t=1"`],
    ["cr prefix", "\r=1", `"'\r=1"`],
    ["plain text", "Acme Corp", `"Acme Corp"`],
    ["comma", "a,b", `"a,b"`],
    ["quote doubled", `say "hi"`, `"say ""hi"""`],
    ["newline", "a\nb", `"a\nb"`],
    ["negative number", -12.5, `"-12.5"`],
    ["negative numeric string", "-12.5", `"-12.5"`],
    ["positive numeric string", "123.45", `"123.45"`],
    ["empty", "", `""`],
    ["null", null, `""`],
    ["undefined", undefined, `""`],
    ["decimal-like", decimalLike, `"-12.50"`],
    ["leading space", " =1", `" =1"`],
    ["fullwidth equals", "\uFF1D1", `"\uFF1D1"`],
    ["minus expression", "-1+1", `"'-1+1"`],
    ["negative leading dot", "-.5", `"'-.5"`],
    ["negative trailing dot", "-5.", `"'-5."`],
    ["exponent notation", "1e5", `"1e5"`],
    ["already quote-prefixed", "'=x", `"'=x"`],
    ["formula on second line", "a\n=cmd", `"a\n=cmd"`],
    ["plus phone-like", "+1 555 0100", `"'+1 555 0100"`],
    ["quote after formula char", `=1+"a"`, `"'=1+""a"""`],
  ];
  it.each(cases)("%s", (_n, input, expected) => {
    expect(escapeCsvCell(input)).toBe(expected);
  });
});

const tx = (over: Record<string, unknown> = {}) =>
  ({
    transactionDate: "2025-01-15T00:00:00.000Z",
    carrier: { name: "Carrier" },
    policyNumber: "P-1",
    insuredName: "Jane Doe",
    productType: "Auto",
    paymentType: "COMMISSION",
    premium: 100,
    commissionRate: 0.1,
    agencyCommission: -10,
    producer: null,
    producerAmount: 0,
    agencyNet: -10,
    notes: null,
    ...over,
  }) as any;

describe("transactionsToCSV", () => {
  it("golden output for normal data is unchanged", () => {
    const d = new Date("2025-01-15T00:00:00.000Z").toLocaleDateString();
    const csv = transactionsToCSV([tx()]);
    expect(csv).toBe(
      [
        `"Date","Carrier","Policy Number","Insured Name","Product Type","Payment Type","Premium","Commission Rate","Agency Commission","Producer","Producer Amount","Agency Net","Notes"`,
        `"${d}","Carrier","P-1","Jane Doe","Auto","COMMISSION","100.00","0.1000","-10.00","","0.00","-10.00",""`,
      ].join("\n"),
    );
  });

  it("neutralizes formulas and doubles quotes", () => {
    const csv = transactionsToCSV([
      tx({ insuredName: "=HYPERLINK(\"http://x\")", notes: "@cmd" }),
    ]);
    expect(csv).toContain(`"'=HYPERLINK(""http://x"")"`);
    expect(csv).toContain(`"'@cmd"`);
  });
});

describe("reportToCSV", () => {
  it("neutralizes text cells, keeps negative numbers", () => {
    const csv = reportToCSV("commission-by-carrier", [
      { carrierName: "=evil()", totalCommission: -5, transactionCount: 2 },
    ]);
    expect(csv.split("\n")[1]).toBe(`"'=evil()","-5.00","2"`);
  });
});

describe("reportToCSV null handling", () => {
  it("renders null/undefined as empty cells", () => {
    // Intentional fix: old code printed the literal text "null"/"undefined".
    const csv = reportToCSV("commission-by-carrier", [
      { carrierName: null, totalCommission: 1, transactionCount: undefined },
    ]);
    expect(csv.split("\n")[1]).toBe(`"","1.00",""`);
  });
});

function cells(buf: Buffer) {
  const wb = XLSX.read(buf, { type: "buffer" });
  return wb.Sheets[wb.SheetNames[0]];
}

describe("xlsx exports", () => {
  it("transactionsToExcel prefixes dangerous strings, keeps numbers numeric", () => {
    const ws = cells(
      transactionsToExcel([tx({ insuredName: "=1+1", notes: "+SUM(A1)" })]),
    );
    expect(ws.D2.t).toBe("s");
    expect(ws.D2.v).toBe("'=1+1");
    expect(ws.M2.v).toBe("'+SUM(A1)");
    expect(ws.I2.t).toBe("n");
    expect(ws.I2.v).toBe(-10);
    expect(ws.C2.v).toBe("P-1");
  });

  it("reportToExcel neutralizes strings", () => {
    const ws = cells(
      reportToExcel("commission-by-carrier", [
        { carrierName: "@x", totalCommission: -3, transactionCount: 1 },
      ]),
    );
    expect(ws.A2.v).toBe("'@x");
    expect(ws.B2.t).toBe("n");
    expect(ws.B2.v).toBe(-3);
  });
});
