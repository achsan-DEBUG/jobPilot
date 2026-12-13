"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, STATUSES } from "@/lib/db";
import { analyseLocalAi } from "@/lib/ollama";
const t = z.string().trim().max(30000).default("");
const Offer = z.object({
  title: t.pipe(z.string().min(1)),
  company: t.pipe(z.string().min(1)),
  location: t,
  contract: t,
  remote: t,
  salary: t,
  description: t,
  notes: t,
  url: z.union([z.literal(""), z.url().refine((url) => url.startsWith("http"))]),
  status: z.string().refine((s) => STATUSES.includes(s)),
});
export async function save(f: FormData) {
  const id = Number(f.get("id")) || 0;
  const back = id ? `/offres/${id}` : "/offres";
  const p = Offer.safeParse(Object.fromEntries(f));
  if (!p.success)
    redirect(`${back}?erreur=${encodeURIComponent("Vérifiez l’intitulé, l’entreprise et l’URL.")}`);
  const d = { ...p.data, url: p.data.url || null };
  if (d.url && (await db.jobOffer.findFirst({ where: { url: d.url, NOT: { id } } })))
    redirect(`${back}?erreur=${encodeURIComponent("Une offre avec cette URL existe déjà.")}`);
  const old = id ? await db.jobOffer.findUniqueOrThrow({ where: { id } }) : null;
  const changed = old?.status !== d.status;
  const data = {
    ...d,
    appliedAt: old?.appliedAt ?? (d.status === "Candidature envoyée" ? new Date() : null),
    history: changed ? { create: { status: d.status } } : undefined,
  };
  const o = id
    ? await db.jobOffer.update({ where: { id }, data })
    : await db.jobOffer.create({ data });
  revalidatePath("/", "layout");
  redirect(`/offres/${o.id}?ok=1`);
}
export async function remove(f: FormData) {
  await db.jobOffer.delete({ where: { id: Number(f.get("id")) } });
  revalidatePath("/", "layout");
  redirect("/offres");
}
export async function runAnalysis(f: FormData) {
  const id = Number(f.get("id"));
  let error = "";
  try {
    const o = await db.jobOffer.findUniqueOrThrow({ where: { id } });
    const cv = await db.cVVersion.findFirst({ where: { isMaster: true } });
    const profile = cv?.content
      .replace(/(^|[^\\])%.*$/gm, "$1")
      .replace(/^[\s\S]*?\\begin\{document\}/, "")
      .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "[email]")
      .replace(/(\+33|0)[ .~]?[1-9]([ .~-]?\d{2}){4}/g, "[téléphone]");
    if (!o.description || !profile)
      throw new Error(
        "Renseignez d'abord la description de l'offre et importez votre CV maître dans « Mes CV ».",
      );
    const a = await analyseLocalAi(
      `Intitulé : ${o.title}\nEntreprise : ${o.company}\nLocalisation : ${o.location}\nContrat : ${o.contract}\n\nDescription :\n${o.description}`,
      profile,
    );
    await db.jobOffer.update({
      where: { id },
      data: { score: a.score, analysis: JSON.stringify(a) },
    });
  } catch (e) {
    error =
      e instanceof Error && e.name === "Error"
        ? e.message
        : "L'analyse a échoué (réseau ou réponse invalide). Réessayez.";
  }
  revalidatePath("/", "layout");
  redirect(`/offres/${id}${error ? `?erreur=${encodeURIComponent(error)}` : "?analyse=1"}`);
}
