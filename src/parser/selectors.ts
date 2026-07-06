export const SELECTORS = {
  companyName: "h1.margin-0, h1.h2, h1", // Choose first matched h1
  quartersTable: "#quarters table.data-table",
  pnlTable: "#profit-loss table.data-table",
  tableHeaderRow: "thead tr",
  tableBodyRows: "tbody tr",
  companyLinks: "div.company-links a, .company-links span",
};

export const METRIC_KEY_MAP: Record<string, { key: string; unit: "crores" | "percent" | "rupees" | "ratio" }> = {
  "Sales": { key: "sales", unit: "crores" },
  "Expenses": { key: "expenses", unit: "crores" },
  "Operating Profit": { key: "operating_profit", unit: "crores" },
  "OPM %": { key: "opm_percent", unit: "percent" },
  "Other Income": { key: "other_income", unit: "crores" },
  "Interest": { key: "interest", unit: "crores" },
  "Depreciation": { key: "depreciation", unit: "crores" },
  "Profit before tax": { key: "profit_before_tax", unit: "crores" },
  "Tax %": { key: "tax_percent", unit: "percent" },
  "Net Profit": { key: "net_profit", unit: "crores" },
  "EPS in Rs": { key: "eps_in_rs", unit: "rupees" },
};
