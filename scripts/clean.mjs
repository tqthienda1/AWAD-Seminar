import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

const targets = [path.join(rootDir, ".turbo")];

for (const group of ["packages", "apps"]) {
  const groupDir = path.join(rootDir, group);
  if (!fs.existsSync(groupDir)) continue;
  for (const entry of fs.readdirSync(groupDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const pkgDir = path.join(groupDir, entry.name);
    targets.push(path.join(pkgDir, "dist"));
    targets.push(path.join(pkgDir, ".turbo"));
    targets.push(path.join(pkgDir, "tsconfig.tsbuildinfo"));
  }
}

for (const target of targets) {
  fs.rmSync(target, { recursive: true, force: true });
}

console.log(`Cleaned ${targets.length} cache/build paths.`);
