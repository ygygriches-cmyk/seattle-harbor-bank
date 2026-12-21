import { prisma } from "../lib/prisma";
import { hashPassword } from "../lib/auth";
import { seedAccountForUser } from "../lib/transactions";

async function main() {
  const email = "demo@seattleharbor.bank";
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log("Demo user already exists:", email);
    return;
  }
  const user = await prisma.user.create({
    data: {
      name: "Demo Customer",
      email,
      phone: "+1 (206) 555-0142",
      passwordHash: await hashPassword("Demo1234!"),
      emailVerified: true,
      address: "1201 Third Avenue",
      city: "Seattle",
      state: "WA",
      zip: "98101",
    },
  });
  await seedAccountForUser(user.id);
  console.log("Seeded demo user:", email, "/ Demo1234!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
