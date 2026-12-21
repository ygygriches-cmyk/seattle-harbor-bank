import { prisma } from "@/lib/prisma";
import { isEmail, err } from "@/lib/validate";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const subject = typeof body.subject === "string" ? body.subject.trim() : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";

  if (!name) return err("Name is required.");
  if (name.length > 100) return err("Name must be 100 characters or fewer.");
  if (!isEmail(email)) return err("A valid email address is required.");
  if (email.length > 254) return err("Email address is too long.");
  if (!subject) return err("Subject is required.");
  if (subject.length > 160) return err("Subject must be 160 characters or fewer.");
  if (message.length < 10 || message.length > 3000) return err("Message must be between 10 and 3,000 characters.");

  const saved = await prisma.contactMessage.create({ data: { name, email, subject, message } });
  return Response.json({
    ok: true,
    message: `Demo message ${saved.id.slice(-8)} was saved. This prototype has no live support inbox; no reply will be sent.`,
  }, { status: 201 });
}
