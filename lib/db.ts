import { PrismaClient } from "@prisma/client";
const g = globalThis as unknown as { db?: PrismaClient };
export const db = (g.db ??= new PrismaClient());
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
