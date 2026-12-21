import { prisma } from "@/lib/prisma";
import { getCurrentUser, publicUser, verifyPassword, hashPassword } from "@/lib/auth";
import { isPhone, isStrongPassword, err } from "@/lib/validate";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Not authenticated." }, { status: 401 });
  return Response.json({ user: publicUser(user) });
}

export async function PATCH(req: Request) {
  const session = await getCurrentUser();
  if (!session) return Response.json({ error: "Not authenticated." }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const data: Record<string, string | boolean | null> = {};

  if (body.name !== undefined) {
    if (!String(body.name).trim()) return err("Name cannot be empty.");
    data.name = String(body.name).trim();
  }
  if (body.phone !== undefined) {
    if (!isPhone(String(body.phone))) return err("A valid phone number is required.");
    data.phone = String(body.phone).trim();
  }
  for (const k of ["address", "city", "state", "zip"]) {
    if (body[k] !== undefined) data[k] = String(body[k]).trim();
  }
  if (body.profileImage !== undefined) {
    const img = String(body.profileImage);
    if (img && !img.startsWith("data:image/")) return err("Profile image must be an image file.");
    if (img.length > 2_500_000) return err("Profile image is too large (max ~2MB).");
    data.profileImage = img || null;
  }
  if (body.twoFactor !== undefined) data.twoFactor = Boolean(body.twoFactor);
  if (body.emailNotifications !== undefined) data.emailNotifications = Boolean(body.emailNotifications);
  if (body.smsNotifications !== undefined) data.smsNotifications = Boolean(body.smsNotifications);

  // Password change requires current password
  if (body.newPassword) {
    const full = await prisma.user.findUnique({ where: { id: session.id } });
    if (!full) return err("User not found.", 404);
    const ok = await verifyPassword(body.currentPassword || "", full.passwordHash);
    if (!ok) return err("Current password is incorrect.");
    if (!isStrongPassword(body.newPassword)) return err("New password must be at least 8 characters with uppercase, lowercase, and a number.");
    data.passwordHash = await hashPassword(body.newPassword);
  }

  if (Object.keys(data).length === 0) return err("Nothing to update.");

  const updated = await prisma.user.update({ where: { id: session.id }, data: data as any });
  return Response.json({ ok: true, user: publicUser(updated) });
}
