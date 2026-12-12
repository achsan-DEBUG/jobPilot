import { db } from "@/lib/db";
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const v = await db.cVVersion.findUnique({ where: { id: Number((await params).id) || 0 } });
  if (!v) return new Response("Introuvable", { status: 404 });
  return new Response(v.content, {
    headers: {
      "Content-Type": "application/x-tex; charset=utf-8",
      "Content-Disposition": `attachment; filename="cv-${v.id}.tex"`,
    },
  });
}
