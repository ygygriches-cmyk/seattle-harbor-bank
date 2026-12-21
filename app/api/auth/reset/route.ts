import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth";
import { isStrongPassword, err } from "@/lib/validate";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const { token, password, confirmPassword } = body;

  if (!token) return err("Reset token is required.");
  if (!isStrongPassword(password || ""))
    return err("Password must be at least 8 characters with uppercase, lowercase, and a number.");
  if (password !== confirmPassword) return err("Passwords do not match.");

  const user = await prisma.user.findUnique({ where: { resetToken: token } });
  if (!user || !user.resetExpires || user.resetExpires < new Date())
    return err("This reset link is invalid or has expired. Request a new one.", 400);

  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await hashPassword(password), resetToken: null, resetExpires: null },
  });
  return Response.json({ ok: true, message: "Password updated. Please sign in with your new password." });
}
