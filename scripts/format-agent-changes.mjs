import { execFileSync } from "node:child_process";
import { lstatSync, readFileSync, writeFileSync } from "node:fs";
import * as prettier from "prettier";

const event = JSON.parse(readFileSync(0, "utf8"));
let currentFile;

try {
  const entries = execFileSync("git", ["status", "--porcelain=v1", "-z", "--untracked-files=all"], {
    encoding: "utf8",
    maxBuffer: 100 * 1024 * 1024,
  })
    .split("\0")
    .slice(0, -1);

  for (let index = 0; index < entries.length; index++) {
    const entry = entries[index];
    const status = entry.slice(0, 2);
    const file = entry.slice(3);
    currentFile = file;
    if (status.includes("R") || status.includes("C")) index++;
    if (status === " D" || status === "D ") continue;

    let stat;
    try {
      stat = lstatSync(file);
    } catch (error) {
      if (error.code === "ENOENT") continue;
      throw error;
    }
    if (!stat.isFile()) continue;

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

    const content = readFileSync(file, "utf8");
    const formatted = await prettier.format(content, { ...options, filepath: file });
    if (formatted !== content) {
      writeFileSync(file, formatted);
      console.error(`Formatted: ${JSON.stringify(file)}`);
    }
  }
  console.log("{}");
} catch (error) {
  const detail = error instanceof Error ? error.message.split("\n")[0] : String(error);
  const location = currentFile ? ` ${JSON.stringify(currentFile)}` : "";
  const reason = `Could not format changed files${location}: ${detail}`;
  console.error(reason);
  if (event.stop_hook_active) {
    console.log("{}");
  } else {
    console.log(
      JSON.stringify({
        decision: "block",
        reason: `${reason}. Resolve the formatting error before finishing.`,
      }),
    );
  }
}
