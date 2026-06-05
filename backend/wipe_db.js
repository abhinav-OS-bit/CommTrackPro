const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function wipe() {
  console.log("Wiping all tables...");
  const tablenames = await prisma.$queryRaw`SELECT tablename FROM pg_tables WHERE schemaname='public'`;
  
  const tables = tablenames
    .map(({ tablename }) => tablename)
    .filter((name) => name !== '_prisma_migrations')
    .map((name) => `"public"."${name}"`);

  try {
    if (tables.length > 0) {
      const query = `TRUNCATE TABLE ${tables.join(', ')} CASCADE;`;
      await prisma.$executeRawUnsafe(query);
    }
    console.log("Wipe successful.");
  } catch (error) {
    console.log("Error wiping:", error);
  } finally {
    await prisma.$disconnect();
  }
}
wipe();
