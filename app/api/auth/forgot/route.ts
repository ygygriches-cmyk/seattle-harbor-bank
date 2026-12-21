import { prisma } from "@/lib/prisma";
import { isEmail, err } from "@/lib/validate";
import crypto from "crypto";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const { email } = body;
  if (!isEmail(email || "")) return err("A valid email address is required.");

  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase().trim() } });
  // Always return success to avoid account enumeration.
  if (user) {
    const resetToken = crypto.randomBytes(24).toString("hex");
    await prisma.user.update({
      where: { id: user.id },
      data: { resetToken, resetExpires: new Date(Date.now() + 60 * 60 * 1000) },
    });
    return Response.json({
      ok: true,
      message: "If an account exists for that email, a password reset link has been prepared.",
      resetLink: `/reset-password?token=${resetToken}`,
    });
  }
  return Response.json({
    ok: true,
    message: "If an account exists for that email, a password reset link has been prepared.",
  });
}
