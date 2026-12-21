import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { err } from "@/lib/validate";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Not authenticated." }, { status: 401 });
  const beneficiaries = await prisma.beneficiary.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });
  return Response.json({ beneficiaries });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Not authenticated." }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const { name, bank, accountNumber } = body;
  if (!name?.trim() || !bank?.trim() || !accountNumber?.trim())
    return err("Name, bank, and account number are all required.");

  const b = await prisma.beneficiary.create({
    data: { userId: user.id, name: name.trim(), bank: bank.trim(), accountNumber: accountNumber.trim() },
  });
  return Response.json({ ok: true, beneficiary: b }, { status: 201 });
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Not authenticated." }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return err("Beneficiary ID is required.");
  await prisma.beneficiary.deleteMany({ where: { id, userId: user.id } });
  return Response.json({ ok: true });
}
