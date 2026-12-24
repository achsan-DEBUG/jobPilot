import sqlite from "@prisma/orm-sqlite/runtime";
import { contractFromJson } from "@prisma/orm-sqlite/static";
import type { Contract } from "@/generated/prisma/contract";
import contractJson from "@/generated/prisma/contract.json" with { type: "json" };
import { DATABASE_PATH } from "./db-config";

const contract = contractFromJson<Contract>(contractJson);
const createDb = () => sqlite({ contract, path: DATABASE_PATH });
const globalForDb = globalThis as typeof globalThis & { jobPilotDb?: ReturnType<typeof createDb> };
export const db = (globalForDb.jobPilotDb ??= createDb());
export { FIELDS, STATUSES } from "./offer-fields";

// Import de la fonction d'analyse locale
export { analyseLocalAi } from "./analyze-offer-ollama";
