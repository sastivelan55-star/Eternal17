import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
const baseline = JSON.parse(
  readFileSync("docs/phase-4/baseline.json", "utf8").replace(/^\uFEFF/, ""),
);
const basePaths = new Set();
let differences = 0;
for (const { path, sha256 } of baseline) {
  const file = path.replaceAll("\\", "/");
  basePaths.add(file);
  for (const dir of ["./", "../Eternal 17/"]) {
    try {
      if (
        createHash("sha256")
          .update(readFileSync(dir + file))
          .digest("hex")
          .toUpperCase() === sha256
      )
        continue;
    } catch {}
    console.log("Review", dir + file);
    differences++;
  }
}
const files = [];
function collect(dir) {
  for (const e of readdirSync(dir || ".", { withFileTypes: true })) {
    const path = dir + e.name;
    if (
      [
        "node_modules",
        "dist",
        "tools/phase4-weapons/game-check",
        "tools/phase4-weapons/out",
      ].includes(path)
    )
      continue;
    if (e.isDirectory()) {
      collect(path + "/");
      continue;
    }
    if (basePaths.has(path)) continue;
    if (
      !/^(src\/weapon-system\/|tools\/phase4-weapons\/|tests\/phase4-weapons\/|docs\/phase-4\/|public\/assets\/weapon-library\/|phase4-preview\.html$)/.test(
        path,
      )
    )
      throw Error("Unexpected file " + path);
    files.push(path);
  }
}
collect("");
const report = "docs/phase-4/FILES.txt";
if (!files.includes(report)) files.push(report);
writeFileSync(report, files.sort().join("\n") + "\n");
console.log(
  baseline.length,
  "baseline files per directory,",
  differences,
  "differences,",
  files.length,
  "owned files. Generated output and dependency copies excluded.",
);
if (differences) process.exitCode = 1;
