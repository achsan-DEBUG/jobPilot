import { z } from "zod";

const list = z.array(z.string());

export const Analysis = z.object({
  model: z.string().min(1).optional(),
  resume: list,
  experience: z.string(),
  seniorite: z.string(),
  score: z.number().int().min(0).max(100),
  justification: z.string(),
  modificationsCV: z.array(
    z.object({
      section: z.string(),
      avant: z.string(),
      apres: z.string(),
      raison: z.string(),
    }),
  ),
  scoreApres: z.number().int().min(0).max(100),
  pointsForts: list,
  lacunes: list,
  incertitudes: list,
});
