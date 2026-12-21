import { prisma } from "@/lib/prisma";
import { verifyPassword, createSession, publicUser } from "@/lib/auth";
import { isEmail, err } from "@/lib/validate";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const { email, password } = body;

  if (!isEmail(email || "")) return err("A valid email address is required.");
  if (!password) return err("Password is required.");

  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase().trim() },
    include: { accounts: true },
  });
  if (!user) return err("Invalid email or password.", 401);

  const ok = await verifyPassword(password, user.passwordHash);
  if (!ok) return err("Invalid email or password.", 401);

  await createSession(user.id);
  return Response.json({ ok: true, user: publicUser(user) });
}
