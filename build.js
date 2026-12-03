// Source-to-artifact build for dhikrchallenge.com.
//
// The production web app is a static site: `web/` is the complete, reviewable
// source tree, and the deployed artifact is a byte-for-byte copy of it plus
// `release.json` (the revision and a SHA-256 of every file). There is no
// bundler step: the previous Vite pipeline only copied `public/` and left
// `index.html` untouched, which `npm run verify:baseline` proves against the
// recorded production artifact in `.release/web-dist.tar.gz`.
//
// Usage: node build.js [outDir]   (default: dist)
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execFileSync } = require("child_process");

const root = __dirname;
const source = path.join(root, "web");
const outDir = path.resolve(root, process.argv[2] || "dist");

function listFiles(dir, base = dir) {
  return fs.readdirSync(dir, { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name))
    .flatMap((entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) return listFiles(full, base);
      return entry.isFile() ? [path.relative(base, full).split(path.sep).join("/")] : [];
    });
}

function gitRevision() {
  if (process.env.VERCEL_GIT_COMMIT_SHA) return process.env.VERCEL_GIT_COMMIT_SHA;
  try {
    const sha = execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
    const dirty = execFileSync("git", ["status", "--porcelain", "--", "web", "build.js"], { cwd: root, stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
    return dirty ? `${sha}+uncommitted` : sha;
  } catch {
    return "unknown";
  }
}

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

const files = listFiles(source);
const manifest = {};
for (const file of files) {
  const from = path.join(source, file);
  const to = path.join(outDir, file);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
  manifest[file] = crypto.createHash("sha256").update(fs.readFileSync(from)).digest("hex");
}

fs.writeFileSync(
  path.join(outDir, "release.json"),
  JSON.stringify({ revision: gitRevision(), files: manifest }, null, 2) + "\n",
);

console.log(`Built ${files.length} files from web/ into ${path.relative(root, outDir) || "."}`);
