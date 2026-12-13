import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "@/generated/prisma/client";
import { DATABASE_URL } from "./db-config";
const g = globalThis as unknown as { db?: PrismaClient };
export const db = (g.db ??= new PrismaClient({
  adapter: new PrismaBetterSqlite3({ url: DATABASE_URL }),
}));
export const STATUSES = [
  "À analyser",
  "À postuler",
  "Candidature envoyée",
  "Entretien",
  "Offre reçue",
  "Refus",
  "Abandonnée",
  "Archivée",
];
export const FIELDS = [
  ["title", "Intitulé du poste"],
  ["company", "Entreprise"],
  ["location", "Localisation"],
  ["contract", "Type de contrat"],
  ["remote", "Télétravail / hybride / présentiel"],
  ["salary", "Salaire"],
  ["url", "URL de l'annonce"],
] as const;

// Import de la fonction d'analyse locale
export { analyseLocalAi } from "./ollama";
