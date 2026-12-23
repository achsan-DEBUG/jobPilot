import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { version } from "pdfjs-dist/package.json";
import { logger } from "@/lib/logger";

export const runtime = "nodejs";

export async function GET(_: Request, { params }: { params: Promise<{ asset: string[] }> }) {
  logger.debug("Lecture d’une ressource statique PDF.js.");
  const [requestedVersion, directory, filename, ...rest] = (await params).asset;
  if (
    requestedVersion !== version ||
    rest.length ||
    !filename ||
    !/^[a-zA-Z0-9_.-]+$/.test(filename) ||
    filename.includes("..")
  ) {
    return new Response("Introuvable", { status: 404 });
  }
  const allowed =
    (directory === "build" && filename === "pdf.worker.mjs") ||
    (directory === "cmaps" && filename.endsWith(".bcmap")) ||
    (directory === "standard_fonts" && /\.(pfb|ttf)$/.test(filename)) ||
    (directory === "wasm" && /\.(wasm|js)$/.test(filename)) ||
    (directory === "images" && /\.(svg|png|gif)$/.test(filename));
  if (!allowed) return new Response("Introuvable", { status: 404 });
  try {
    const path =
      directory === "images" ? join("web", "images", filename) : join(directory, filename);
    const bytes = await readFile(join(process.cwd(), "node_modules", "pdfjs-dist", path));
    const type =
      filename.endsWith(".mjs") || filename.endsWith(".js")
        ? "text/javascript"
        : filename.endsWith(".wasm")
          ? "application/wasm"
          : filename.endsWith(".svg")
            ? "image/svg+xml"
            : filename.endsWith(".png")
              ? "image/png"
              : filename.endsWith(".gif")
                ? "image/gif"
                : "application/octet-stream";
    return new Response(bytes, {
      headers: {
        "Content-Type": type,
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT")
      return new Response("Introuvable", { status: 404 });
    logger.error(
      "Impossible de lire une ressource PDF.js.",
      error instanceof Error ? error.name : "unknown",
    );
    return new Response("Ressource indisponible", { status: 500 });
  }
}
