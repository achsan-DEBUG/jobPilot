import { PrismaClient } from "@/generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { DATABASE_URL } from "./db-config";
const g = globalThis as unknown as { db?: PrismaClient };
export const db = (g.db ??= new PrismaClient({
  adapter: new PrismaBetterSqlite3({ url: DATABASE_URL }),
}));
export { FIELDS, STATUSES } from "./offer-fields";

// Import de la fonction d'analyse locale
export { analyseLocalAi } from "./analyze-offer-ollama";
