import { PrismaClient } from '@prisma/client';
import '../config.js'; // ensures DATABASE_URL is derived before the client connects

export const prisma = new PrismaClient();

export async function disconnect(): Promise<void> {
  await prisma.$disconnect();
}
