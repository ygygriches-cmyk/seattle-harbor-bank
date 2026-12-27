-- Require SMS verification for newly registered customer accounts.
ALTER TABLE "User"
  ADD COLUMN "phoneVerifiedAt" TIMESTAMP(3),
  ADD COLUMN "phoneVerificationRequired" BOOLEAN NOT NULL DEFAULT false;
