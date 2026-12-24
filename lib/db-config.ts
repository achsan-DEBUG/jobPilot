import { resolve } from "node:path";

export const DATABASE_URL = "file:./prisma/jobpilot.db";
export const DATABASE_PATH = resolve("prisma", "jobpilot.db");
