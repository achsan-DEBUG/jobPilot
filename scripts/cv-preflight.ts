import { readFile, readdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { compilePdf, rendererPaths, runtimeDigest, runtimeRoot } from "../lib/cv-render-process.ts";
import { CvRenderError } from "../lib/cv-render-model.ts";

const sourcePath = process.argv[2];
if (!sourcePath || process.platform !== "win32") {
  console.error("Usage : npm run cv:preflight -- C:\\chemin\\cv-maitre.tex [provision]");
  process.exitCode = 1;
} else {
  const root = runtimeRoot();
  const manifest = join(root, "manifest.json");
  let runtimeValidated = false;
  try {
    const renderer = { root, fingerprint: "", ...(await rendererPaths(root)) };
    runtimeValidated = true;
    // A failed preflight must not leave an apparently usable renderer.
    await rm(manifest, { force: true });
    const source = await readFile(sourcePath, "utf8");
    if (process.argv.includes("--provision") || process.argv.includes("provision"))
      await compilePdf(source, renderer, { provision: true });
    await compilePdf(source, renderer);
    const digest = await runtimeDigest(root);
    await writeFile(manifest, JSON.stringify({ version: 1, digest }, null, 2) + "\n");
    console.log(
      "Préparation validée : compilation isolée sans réseau, PDF valide, environnement identifié.",
    );
  } catch (error) {
    console.error(
      error instanceof CvRenderError
        ? error.message
        : "Préparation du moteur PDF impossible. Vérifiez les chemins, les permissions et les outils.",
    );
    process.exitCode = 1;
  } finally {
    try {
      for (const tree of runtimeValidated ? ["config", "data"] : []) {
        const logs = join(root, "miktex", "texmfs", tree, "miktex", "log");
        const entries = await readdir(logs, { withFileTypes: true }).catch((error: unknown) => {
          if (error instanceof Error && "code" in error && error.code === "ENOENT") return [];
          throw error;
        });
        for (const entry of entries) {
          if (entry.isFile() && entry.name.endsWith(".log")) await rm(join(logs, entry.name));
        }
      }
    } catch {
      console.error("Impossible de supprimer les journaux privés de préparation MiKTeX.");
      process.exitCode = 1;
    }
  }
}
