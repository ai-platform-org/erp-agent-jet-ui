import type { InvoiceRecord } from "../contracts/investigation";

const suppliers = [
  { name: "Acme Corporation", id: "SUP-1001" },
  { name: "Global Supplies Inc.", id: "SUP-1002" },
  { name: "ABC Technologies", id: "SUP-1003" },
  { name: "Northstar Components", id: "SUP-1004" },
  { name: "Summit Office Products", id: "SUP-1005" }
];

const units = [
  { name: "Vision Operations", id: "OU-204" },
  { name: "Vision Services", id: "OU-205" },
  { name: "US Business Group", id: "OU-206" }
];

const statuses: InvoiceRecord["status"][] = ["Pending approval", "Pending approval", "Approved", "On hold"];

export const mockInvoices: InvoiceRecord[] = Array.from({ length: 45 }, (_, index) => {
  const supplier = suppliers[index % suppliers.length];
  const unit = units[index % units.length];
  const day = String((index % 27) + 1).padStart(2, "0");
  return {
    invoiceId: `MOCK-INV-${String(index + 1).padStart(4, "0")}`,
    invoiceNumber: `INV-${10021 + index}`,
    supplier: supplier.name,
    supplierId: supplier.id,
    operatingUnit: unit.name,
    operatingUnitId: unit.id,
    invoiceDate: `2026-11-${day}`,
    amount: [4500, 8200, 2100, 6700, 3250, 11900, 980, 5420, 7600][index % 9],
    currency: "USD",
    status: statuses[index % statuses.length],
    description: ["Professional services", "Office supplies", "Hardware procurement", "Consulting services"][index % 4]
  };
});
