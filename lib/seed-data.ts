/**
 * The 21 seeded transactions: 12 debits + 9 credits.
 * Amounts are realistic and the running balance is always computed
 * from OPENING_BALANCE — never hardcoded.
 */
export type SeedTxn = {
  description: string;
  type: "DEBIT" | "CREDIT";
  amount: number;
  daysAgo: number;
  status: string;
  category: string;
};

export const SEED_TRANSACTIONS: SeedTxn[] = [
  { description: "Salary — Harbor Logistics Inc.", type: "CREDIT", amount: 18500.0, daysAgo: 2, status: "Completed", category: "Income" },
  { description: "Mortgage Payment — Cascade Home Loans", type: "DEBIT", amount: 4200.0, daysAgo: 3, status: "Completed", category: "Housing" },
  { description: "Transfer to Savings — Premium Savings", type: "DEBIT", amount: 5000.0, daysAgo: 5, status: "Completed", category: "Transfer" },
  { description: "Dividend — Harbor Index Fund", type: "CREDIT", amount: 1240.75, daysAgo: 6, status: "Completed", category: "Investments" },
  { description: "Card Payment — Harbor Rewards Visa", type: "DEBIT", amount: 3150.2, daysAgo: 8, status: "Completed", category: "Credit Card" },
  { description: "Client Payment — Northwind Traders", type: "CREDIT", amount: 9200.0, daysAgo: 10, status: "Completed", category: "Income" },
  { description: "Utilities — Seattle City Light", type: "DEBIT", amount: 486.32, daysAgo: 12, status: "Completed", category: "Utilities" },
  { description: "Grocery — Metropolitan Market", type: "DEBIT", amount: 342.18, daysAgo: 13, status: "Completed", category: "Groceries" },
  { description: "Interest — Premium Savings APY", type: "CREDIT", amount: 612.4, daysAgo: 15, status: "Completed", category: "Interest" },
  { description: "Insurance — Harbor Mutual Auto", type: "DEBIT", amount: 215.0, daysAgo: 16, status: "Completed", category: "Insurance" },
  { description: "Refund — Amazon Marketplace", type: "CREDIT", amount: 129.99, daysAgo: 18, status: "Completed", category: "Refund" },
  { description: "Dining — The Pink Door", type: "DEBIT", amount: 187.5, daysAgo: 19, status: "Completed", category: "Dining" },
  { description: "Wire Transfer — International Beneficiary", type: "DEBIT", amount: 7500.0, daysAgo: 21, status: "Completed", category: "Transfer" },
  { description: "Freelance Income — Design Studio", type: "CREDIT", amount: 3400.0, daysAgo: 23, status: "Completed", category: "Income" },
  { description: "Travel — Alaska Airlines", type: "DEBIT", amount: 892.4, daysAgo: 25, status: "Completed", category: "Travel" },
  { description: "Tax Refund — IRS", type: "CREDIT", amount: 2750.0, daysAgo: 28, status: "Completed", category: "Tax" },
  { description: "Subscription — Harbor Stream Premium", type: "DEBIT", amount: 15.99, daysAgo: 30, status: "Completed", category: "Subscriptions" },
  { description: "ATM Withdrawal — Downtown Seattle", type: "DEBIT", amount: 500.0, daysAgo: 32, status: "Completed", category: "Cash" },
  { description: "Deposit — Mobile Check Deposit", type: "CREDIT", amount: 1500.0, daysAgo: 35, status: "Completed", category: "Deposit" },
  { description: "Charity — Seattle Community Foundation", type: "DEBIT", amount: 250.0, daysAgo: 38, status: "Completed", category: "Charity" },
  { description: "Bonus — Annual Performance", type: "CREDIT", amount: 5000.0, daysAgo: 40, status: "Completed", category: "Income" },
];
