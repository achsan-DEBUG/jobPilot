import { z } from "zod";
import { db } from "@/lib/db";
const s = z
  .string()
  .trim()
  .default("")
  .transform((v) => v.slice(0, 30000));
const Body = z.object({
  title: s.pipe(z.string().min(1)),
  company: s.pipe(z.string().min(1)),
  location: s,
  contract: s,
  remote: s,
  salary: s,
  description: s,
  url: z.url().refine((url) => url.startsWith("http")),
});
export async function POST(req: Request) {
  const token = process.env.JOBPILOT_TOKEN;
  if (!token || req.headers.get("x-jobpilot-token") !== token)
    return Response.json({ error: "Jeton JobPilot absent ou incorrect." }, { status: 401 });
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success)
    return Response.json({ error: "Intitulé, entreprise ou URL manquant." }, { status: 400 });
  if (await db.jobOffer.findUnique({ where: { url: p.data.url } }))
    return Response.json({ error: "Offre déjà enregistrée." }, { status: 409 });
  const o = await db.jobOffer.create({
    data: { ...p.data, history: { create: { status: "À analyser" } } },
  });
  return Response.json({ id: o.id }, { status: 201 });
}
