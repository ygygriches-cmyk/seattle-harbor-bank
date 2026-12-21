-- Database-enforced financial ledger integrity and immutability.

ALTER TABLE "LedgerLine" ADD CONSTRAINT "LedgerLine_amountCents_positive" CHECK ("amountCents" > 0);
ALTER TABLE "PaymentOrder" ADD CONSTRAINT "PaymentOrder_amountCents_positive" CHECK ("amountCents" > 0);
ALTER TABLE "Hold" ADD CONSTRAINT "Hold_amountCents_positive" CHECK ("amountCents" > 0);
ALTER TABLE "SavingsGoal" ADD CONSTRAINT "SavingsGoal_targetCents_positive" CHECK ("targetCents" > 0);
ALTER TABLE "Card" ADD CONSTRAINT "Card_limits_nonnegative" CHECK (
  "dailyLimitCents" >= 0 AND "monthlyLimitCents" >= 0 AND "atmLimitCents" >= 0
);

CREATE OR REPLACE FUNCTION "shb_protect_journal_entry"()
RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Journal entries are immutable and cannot be deleted';
  END IF;
  IF OLD."status" <> 'PENDING' THEN
    RAISE EXCEPTION 'Posted or finalized journal entries cannot be modified';
  END IF;
  IF NEW."id" <> OLD."id" OR NEW."reference" <> OLD."reference" OR NEW."kind" <> OLD."kind"
     OR NEW."currency" <> OLD."currency" OR NEW."createdAt" <> OLD."createdAt" THEN
    RAISE EXCEPTION 'Core journal attributes are immutable';
  END IF;
  IF NEW."status" NOT IN ('COMPLETED', 'FAILED') THEN
    RAISE EXCEPTION 'Invalid journal state transition';
  END IF;
  IF NEW."status" = 'COMPLETED' THEN
    IF EXISTS (
      SELECT 1 FROM "LedgerLine"
      WHERE "journalEntryId" = NEW."id"
      GROUP BY "journalEntryId"
      HAVING COUNT(*) < 2
         OR COALESCE(SUM(CASE WHEN "direction" = 'DEBIT' THEN "amountCents" ELSE 0 END), 0)
         <> COALESCE(SUM(CASE WHEN "direction" = 'CREDIT' THEN "amountCents" ELSE 0 END), 0)
    ) OR NOT EXISTS (SELECT 1 FROM "LedgerLine" WHERE "journalEntryId" = NEW."id") THEN
      RAISE EXCEPTION 'Cannot complete an unbalanced journal entry';
    END IF;
    IF NEW."postedAt" IS NULL THEN
      NEW."postedAt" := CURRENT_TIMESTAMP;
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "JournalEntry_immutable_guard"
BEFORE UPDATE OR DELETE ON "JournalEntry"
FOR EACH ROW EXECUTE FUNCTION "shb_protect_journal_entry"();

CREATE OR REPLACE FUNCTION "shb_protect_ledger_lines"()
RETURNS trigger AS $$
DECLARE
  parent_status TEXT;
  parent_currency TEXT;
  ledger_currency TEXT;
BEGIN
  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    RAISE EXCEPTION 'Ledger lines are append-only and immutable';
  END IF;
  SELECT "status"::text, "currency" INTO parent_status, parent_currency
  FROM "JournalEntry" WHERE "id" = NEW."journalEntryId";
  IF parent_status IS NULL OR parent_status <> 'PENDING' THEN
    RAISE EXCEPTION 'Lines can only be added while a journal entry is pending';
  END IF;
  SELECT "currency" INTO ledger_currency FROM "LedgerAccount" WHERE "id" = NEW."ledgerAccountId";
  IF ledger_currency IS DISTINCT FROM parent_currency THEN
    RAISE EXCEPTION 'Ledger account and journal currencies must match';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "LedgerLine_immutable_guard"
BEFORE INSERT OR UPDATE OR DELETE ON "LedgerLine"
FOR EACH ROW EXECUTE FUNCTION "shb_protect_ledger_lines"();

CREATE OR REPLACE FUNCTION "shb_audit_immutable"()
RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Audit logs are append-only';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "AuditLog_append_only"
BEFORE UPDATE OR DELETE ON "AuditLog"
FOR EACH ROW EXECUTE FUNCTION "shb_audit_immutable"();
