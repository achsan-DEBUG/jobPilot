import { execFileSync } from "node:child_process";
import * as prettier from "prettier";

const changes = execFileSync(
  "git",
  ["diff", "--cached", "--raw", "--no-renames", "--diff-filter=ACMRT", "-z", "--"],
  { encoding: "utf8", maxBuffer: 100 * 1024 * 1024 },
)
  .split("\0")
  .slice(0, -1);

let hasFormattingErrors = false;

for (let index = 0; index < changes.length; index += 2) {
  const mode = changes[index].split(" ")[1];
  const file = changes[index + 1];
  if (mode !== "100644" && mode !== "100755") continue;

  const options = await prettier.resolveConfig(file, {
    config: ".prettierrc.json",
    editorconfig: true,
  });
  const info = await prettier.getFileInfo(file, {
    ignorePath: [".gitignore", ".prettierignore"],
    resolveConfig: false,
    plugins: options?.plugins,
  });
  if (info.ignored || !info.inferredParser) continue;

  const content = execFileSync("git", ["cat-file", "blob", `:0:${file}`], {
    encoding: "utf8",
    maxBuffer: 100 * 1024 * 1024,
  });
  if (!(await prettier.check(content, { ...options, filepath: file }))) {
    console.error(`Formatting required: ${JSON.stringify(file)}`);
    hasFormattingErrors = true;
  }
}

if (hasFormattingErrors) {
  console.error(
    "Format the affected files and stage the desired changes again. Partially staged files may need extra care.",
  );
  process.exitCode = 1;
}
