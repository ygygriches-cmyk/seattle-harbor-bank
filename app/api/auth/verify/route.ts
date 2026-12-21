import { prisma } from "@/lib/prisma";
import { err } from "@/lib/validate";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const token = searchParams.get("token");
  if (!token) return err("Verification token is required.");

  const user = await prisma.user.findUnique({ where: { verifyToken: token } });
  if (!user) return err("This verification link is invalid.", 400);

  await prisma.user.update({
    where: { id: user.id },
    data: { emailVerified: true, verifyToken: null },
  });
  return Response.json({ ok: true, message: "Email verified successfully." });
}
