import { prisma } from "@/lib/prisma";
import { getCurrentUser, verifyPassword } from "@/lib/auth";
import { err } from "@/lib/validate";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Not authenticated." }, { status: 401 });
  const cards = await prisma.card.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" } });
  return Response.json({ cards });
}

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Not authenticated." }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const { cardId, action, limit, password } = body;
  if (!cardId) return err("Card ID is required.");

  const card = await prisma.card.findFirst({ where: { id: cardId, userId: user.id } });
  if (!card) return err("Card not found.", 404);

  if (action === "freeze") {
    const updated = await prisma.card.update({ where: { id: cardId }, data: { status: "Frozen" } });
    return Response.json({ ok: true, card: updated });
  }
  if (action === "unfreeze") {
    const updated = await prisma.card.update({ where: { id: cardId }, data: { status: "Active" } });
    return Response.json({ ok: true, card: updated });
  }
  if (action === "details") {
    const full = await prisma.user.findUnique({ where: { id: user.id } });
    const ok = full && (await verifyPassword(password || "", full.passwordHash));
    if (!ok) return err("Incorrect password. Card details were not revealed.");
    return Response.json({ ok: true, card: { ...card, number: `4539 •••• •••• ${card.last4}` } });
  }
  if (action === "limit") {
    const n = Number(limit);
    if (!n || n < 100 || n > 50000) return err("Limit must be between $100 and $50,000.");
    const updated = await prisma.card.update({ where: { id: cardId }, data: { limit: n } });
    return Response.json({ ok: true, card: updated });
  }
  if (action === "replace") {
    const updated = await prisma.card.update({
      where: { id: cardId },
      data: { last4: String(Math.floor(1000 + Math.random() * 9000)), status: "Active" },
    });
    await prisma.notification.create({
      data: {
        userId: user.id,
        title: "Card replacement requested",
        message: `Your ${card.type.toLowerCase()} card ending in ${updated.last4} is being replaced. Sample card — no real card issuing is connected.`,
      },
    });
    return Response.json({ ok: true, card: updated });
  }
  return err("Unknown action.");
}
