-- Staff role-based access control for support operations.
CREATE TYPE "UserRole" AS ENUM ('CUSTOMER', 'SUPPORT', 'ADMIN');
ALTER TABLE "User" ADD COLUMN "role" "UserRole" NOT NULL DEFAULT 'CUSTOMER';
ALTER TABLE "SupportMessage" ADD COLUMN "isStaff" BOOLEAN NOT NULL DEFAULT false;
