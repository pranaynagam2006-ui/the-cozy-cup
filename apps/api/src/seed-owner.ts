import { PrismaClient, StaffRole } from "@prisma/client";
import { hashStaffPassword } from "./auth/auth.service";

async function seedOwner(): Promise<void> {
  const email = process.env.BOOTSTRAP_OWNER_EMAIL?.trim().toLowerCase();
  const displayName = process.env.BOOTSTRAP_OWNER_NAME?.trim();
  const password = process.env.BOOTSTRAP_OWNER_PASSWORD;
  if (!email || !displayName || !password || password.length < 14) {
    throw new Error(
      "Set BOOTSTRAP_OWNER_EMAIL, BOOTSTRAP_OWNER_NAME, and a BOOTSTRAP_OWNER_PASSWORD of at least 14 characters",
    );
  }

  const prisma = new PrismaClient();
  try {
    const existing = await prisma.staffUser.findUnique({ where: { email } });
    if (existing) {
      throw new Error("An account already exists for the bootstrap owner email");
    }
    await prisma.staffUser.create({
      data: {
        email,
        displayName,
        passwordHash: await hashStaffPassword(password),
        role: StaffRole.OWNER,
      },
    });
  } finally {
    await prisma.$disconnect();
  }
}

void seedOwner();
