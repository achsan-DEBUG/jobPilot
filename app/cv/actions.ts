"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { pruneCvPdfs } from "@/lib/cv-render";
export async function importMaster(f: FormData) {
  const file = f.get("file");
  if (await db.cVVersion.findFirst({ where: { isMaster: true } })) redirect("/cv");
  if (!(file instanceof File) || !file.name.endsWith(".tex") || !file.size || file.size > 500000)
    redirect("/cv?erreur=1");
  await db.cVVersion.create({
    data: { name: "CV maître", content: await file.text(), isMaster: true },
  });
  redirect("/cv");
}
export async function newVersion(f: FormData) {
  const name = String(f.get("name") || "").trim() || "Nouvelle version";
  const content = String(f.get("content") || "").replace(/\r\n/g, "\n");
  const v = await db.cVVersion.create({
    data: { name, content, offerId: Number(f.get("offerId")) || null },
  });
  redirect(`/cv/${v.id}`);
}
export async function removeVersion(f: FormData) {
  await db.cVVersion.deleteMany({ where: { id: Number(f.get("id")), isMaster: false } });
  await pruneCvPdfs();
  redirect("/cv");
}
