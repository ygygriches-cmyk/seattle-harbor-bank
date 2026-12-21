import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth";
import { seedAccountForUser } from "@/lib/transactions";
import { isEmail, isStrongPassword, isPhone, err } from "@/lib/validate";
import crypto from "crypto";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const { name, email, phone, password, confirmPassword } = body;

  if (!name?.trim()) return err("Full name is required.");
  if (!isEmail(email || "")) return err("A valid email address is required.");
  if (!isPhone(phone || "")) return err("A valid phone number is required.");
  if (!isStrongPassword(password || ""))
    return err("Password must be at least 8 characters with uppercase, lowercase, and a number.");
  if (password !== confirmPassword) return err("Passwords do not match.");

  const existing = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  if (existing) return err("An account with this email already exists. Please sign in.", 409);

  const verifyToken = crypto.randomBytes(24).toString("hex");
  const user = await prisma.user.create({
    data: {
      name: name.trim(),
      email: email.toLowerCase().trim(),
      phone: phone.trim(),
      passwordHash: await hashPassword(password),
      verifyToken,
    },
  });

  await seedAccountForUser(user.id);

  return Response.json(
    {
      ok: true,
      message: "Account created. Please sign in, then verify your email from the dashboard.",
      verifyLink: `/verify-email?token=${verifyToken}`,
    },
    { status: 201 }
  );
}
