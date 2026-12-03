// Compare a built dist/ with the recorded production artifact.
//
//   node scripts/compare-artifact.js [distDir] [--expect-identical]
//
// Prints every file that was added, removed or changed relative to
// .release/web-dist.tar.gz (the artifact main@53d90fc deploys). With
// --expect-identical it exits non-zero unless the two match exactly, which is
// how `npm run verify:baseline` proves the source-to-artifact path.
const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { execFileSync } = require("child_process");

const root = path.resolve(__dirname, "..");
const args = process.argv.slice(2);
const expectIdentical = args.includes("--expect-identical");
const distDir = path.resolve(root, args.find((a) => !a.startsWith("--")) || "dist");

function hashes(dir) {
  const out = {};
  (function walk(d) {
    for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, entry.name);
      if (entry.isDirectory()) walk(full);
      else out[path.relative(dir, full).split(path.sep).join("/")] = crypto.createHash("sha256").update(fs.readFileSync(full)).digest("hex");
    }
  })(dir);
  return out;
}

const baselineDir = fs.mkdtempSync(path.join(os.tmpdir(), "dhikr-baseline-"));
execFileSync("tar", ["-xzf", path.join(root, ".release/web-dist.tar.gz"), "-C", baselineDir]);
const baseline = hashes(baselineDir);
const built = hashes(distDir);
delete built["release.json"]; // provenance file added by build.js

const added = Object.keys(built).filter((f) => !(f in baseline)).sort();
const removed = Object.keys(baseline).filter((f) => !(f in built)).sort();
const changed = Object.keys(built).filter((f) => f in baseline && baseline[f] !== built[f]).sort();
fs.rmSync(baselineDir, { recursive: true, force: true });

const report = { baselineFiles: Object.keys(baseline).length, builtFiles: Object.keys(built).length, added, removed, changed };
console.log(JSON.stringify(report, null, 2));
if (expectIdentical && (added.length || removed.length || changed.length)) {
  console.error("Built artifact differs from the recorded production artifact.");
  process.exit(1);
}
