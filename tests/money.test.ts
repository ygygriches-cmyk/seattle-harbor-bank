import test from "node:test";
import assert from "node:assert/strict";
import { computeBalance, sumMoney } from "../lib/money";
import { SEED_TRANSACTIONS } from "../lib/seed-data";

const openingBalance = 800000;

test("seed ledger contains 21 sample transactions: 12 debits and 9 credits", () => {
  assert.equal(SEED_TRANSACTIONS.length, 21);
  assert.equal(SEED_TRANSACTIONS.filter((transaction) => transaction.type === "DEBIT").length, 12);
  assert.equal(SEED_TRANSACTIONS.filter((transaction) => transaction.type === "CREDIT").length, 9);
  assert.ok(SEED_TRANSACTIONS.every((transaction) => transaction.amount > 0));
});

test("sample deposits, withdrawals, and balance reconcile exactly to the cent", () => {
  const credits = SEED_TRANSACTIONS.filter((transaction) => transaction.type === "CREDIT");
  const debits = SEED_TRANSACTIONS.filter((transaction) => transaction.type === "DEBIT");
  assert.equal(sumMoney(credits.map((transaction) => transaction.amount)), 42333.14);
  assert.equal(sumMoney(debits.map((transaction) => transaction.amount)), 22739.59);
  assert.equal(computeBalance(openingBalance, SEED_TRANSACTIONS), 819593.55);
});

test("cent arithmetic avoids floating-point drift", () => {
  assert.equal(sumMoney([0.1, 0.2, 0.3, 0.04]), 0.64);
  assert.equal(computeBalance(10, [{ type: "DEBIT", amount: 0.1 }, { type: "CREDIT", amount: 0.2 }]), 10.1);
});
