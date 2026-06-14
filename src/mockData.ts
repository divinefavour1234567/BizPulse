import { Transaction } from "./types";

// Helper to backdate dates from today's real date to simulate a realistic log
const getPastDateString = (daysAgo: number): string => {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().split("T")[0];
};

export const MOCK_BUSINESS_CONTEXT = "Alhaji Umar Retail & Distribution Store, Lagos, Mainland (sells rice, oil, beverages, and household goods)";

export const INITIAL_MOCK_TRANSACTIONS: Transaction[] = [
  // Current Week (0-7 days ago)
  {
    id: "tx-001",
    date: getPastDateString(1),
    description: "MONIEPOINT POS SETTLEMENT - DAILY CR",
    amount: 385000,
    balance: 785000,
    category: "Sales Revenue"
  },
  {
    id: "tx-002",
    date: getPastDateString(1),
    description: "NIP TRANSFER: TO CHIDI OKOYE WHOLESALE DIST",
    amount: -150000,
    balance: 400000,
    category: "Supplier Payments"
  },
  {
    id: "tx-003",
    date: getPastDateString(2),
    description: "TOTAL PETROLEUM: DIESEL FUEL FOR STAL GEN",
    amount: -35000,
    balance: 550000,
    category: "Utilities"
  },
  {
    id: "tx-004",
    date: getPastDateString(2),
    description: "TFR FROM: CHINASO MERCHANDISE SGRP",
    amount: 85000,
    balance: 585000,
    category: "Sales Revenue"
  },
  {
    id: "tx-005",
    date: getPastDateString(3),
    description: "PHCN ONLINE RECHARGE ELECTRICITY METER",
    amount: -12000,
    balance: 500000,
    category: "Utilities"
  },
  {
    id: "tx-006",
    date: getPastDateString(4),
    description: "MONIEPOINT POS SETTLEMENT - SUNDAY DAILY CR",
    amount: 145000,
    balance: 512000,
    category: "Sales Revenue"
  },
  {
    id: "tx-007",
    date: getPastDateString(5),
    description: "LAPO MICROFINANCE LOAN INTER-REPAYMENT",
    amount: -25000,
    balance: 367000,
    category: "Loan Repayments"
  },
  {
    id: "tx-008",
    date: getPastDateString(6),
    description: "STAFF SALARY: ISAH WEEKLY DESK ASSISTANT WAGE",
    amount: -20000,
    balance: 392000,
    category: "Salaries"
  },
  
  // Previous Week (8-14 days ago)
  {
    id: "tx-009",
    date: getPastDateString(8),
    description: "MONIEPOINT POS SETTLEMENT - WEEKLY ACC",
    amount: 412000,
    balance: 412000,
    category: "Sales Revenue"
  },
  {
    id: "tx-010",
    date: getPastDateString(9),
    description: "NIP BANK TRANSFER: DANGOTE DISTRIBUTORS LTD",
    amount: -220000,
    balance: -2000,
    category: "Supplier Payments"
  },
  {
    id: "tx-011",
    date: getPastDateString(10),
    description: "TRANSFER TO PERSONAL ACC: UMAR SAVINGS",
    amount: -50000,
    balance: 218000,
    category: "Transfers"
  },
  {
    id: "tx-012",
    date: getPastDateString(11),
    description: "CASH DEPOSIT - BANK COUNTER DIRECT GLO",
    amount: 95000,
    balance: 268000,
    category: "Sales Revenue"
  },
  {
    id: "tx-013",
    date: getPastDateString(12),
    description: "STALL ASSOCIATION RENT SHOP FEE EXTENSION",
    amount: -40000,
    balance: 173000,
    category: "Rent"
  },
  {
    id: "tx-014",
    date: getPastDateString(14),
    description: "STAFF SALARY: ISAH WEEKLY DESK ASSISTANT WAGE",
    amount: -20000,
    balance: 213000,
    category: "Salaries"
  },

  // Dynamic Older Periods (15-28 days ago)
  {
    id: "tx-015",
    date: getPastDateString(16),
    description: "OPAY POS BULK SETTLEMENT - BUSINESS CR",
    amount: 320000,
    balance: 233000,
    category: "Sales Revenue"
  },
  {
    id: "tx-016",
    date: getPastDateString(18),
    description: "NIP TRANSFER: TO GIG LOGISTICS SHP SERVICES",
    amount: -18000,
    balance: -87000,
    category: "Supplier Payments"
  },
  {
    id: "tx-017",
    date: getPastDateString(20),
    description: "ATM CASH WITHDRAWAL - ECOBANK COUNTER FEE",
    amount: -30000,
    balance: -69000,
    category: "Transfers"
  },
  {
    id: "tx-018",
    date: getPastDateString(21),
    description: "STAFF SALARY: ISAH WEEKLY DESK ASSISTANT WAGE",
    amount: -20000,
    balance: -39000,
    category: "Salaries"
  },
  {
    id: "tx-019",
    date: getPastDateString(25),
    description: "PALMPAY SETTLEMENT DAILY DIRECT PAY",
    amount: 190000,
    balance: -19000,
    category: "Sales Revenue"
  },
  {
    id: "tx-020",
    date: getPastDateString(27),
    description: "GTB CHARGES: SMS NOTIFICATION CARD MAINTENANCE",
    amount: -3500,
    balance: -209000,
    category: "Miscellaneous"
  }
];

export const PREMIUM_CURRENCIES = [
  { code: "NGN", name: "Nigerian Naira (₦)", symbol: "₦" },
  { code: "USD", name: "US Dollar ($)", symbol: "$" },
  { code: "EUR", name: "Euro (€)", symbol: "€" },
  { code: "GBP", name: "British Pound (£)", symbol: "£" }
];
