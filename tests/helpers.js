// Shared test helpers: serve the BUILT artifact (dist/) the way Vercel does,
// and drive it in Chromium with every outbound request recorded.
const fs = require("fs");
const http = require("http");
const path = require("path");
const { chromium } = require("playwright");

const ROOT = path.resolve(__dirname, "..");
const DIST = path.join(ROOT, "dist");
const VENDOR = path.join(__dirname, ".vendor");
const vercel = JSON.parse(fs.readFileSync(path.join(ROOT, "vercel.json"), "utf8"));

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".jsx": "text/plain; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml", ".mp3": "audio/mpeg", ".txt": "text/plain" };

// apiConfig: null -> 503 like an unconfigured deployment; object -> 200 JSON.
function startServer({ apiConfig = null, dist = DIST } = {}) {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");
    let pathname = decodeURIComponent(url.pathname);
    if (pathname === "/api/config") {
      res.writeHead(apiConfig ? 200 : 503, { "content-type": "application/json" });
      return res.end(JSON.stringify(apiConfig || { error: "Production authentication is not configured." }));
    }
    const rewrite = vercel.rewrites.find((r) => r.source === pathname);
    if (rewrite) pathname = rewrite.destination;
    if (pathname.endsWith("/")) pathname += "index.html";
    const file = path.join(dist, pathname);
    if (!file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404, { "content-type": "text/plain" });
      return res.end("Not found");
    }
    res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream", "cache-control": "no-store" });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve({ server, origin: `http://127.0.0.1:${server.address().port}` })));
}

const CDN = {
  "https://cdnjs.cloudflare.com/ajax/libs/react/18.2.0/umd/react.production.min.js": "react.production.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/react-dom/18.2.0/umd/react-dom.production.min.js": "react-dom.production.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/babel-standalone/7.23.9/babel.min.js": "babel.min.js",
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2": "supabase.js",
};

// blockSupabase: the Supabase library CDN and any *.supabase.co host fail.
// blockCdn: React/Babel also fail (worst case: only our own origin works).
async function openPage({ origin, blockSupabase = true, blockCdn = false, supabaseRoutes = null, contextOptions = {}, serviceWorkers = "block" }) {
  const browser = await chromium.launch();
  const context = await browser.newContext({ serviceWorkers, ...contextOptions });
  const requests = [];
  context.on("request", (req) => requests.push({ url: req.url(), method: req.method(), postData: req.postData() || "", headers: req.headers() }));
  await context.route("**/*", async (route) => {
    const url = route.request().url();
    if (url.startsWith(origin)) return route.continue();
    if (CDN[url]) {
      if (blockCdn || (blockSupabase && url.includes("supabase-js"))) return route.abort("blockedbyclient");
      return route.fulfill({ status: 200, contentType: "text/javascript", body: fs.readFileSync(path.join(VENDOR, CDN[url])) });
    }
    if (/\.supabase\.co\//.test(url)) {
      if (blockSupabase || !supabaseRoutes) return route.abort("blockedbyclient");
      return supabaseRoutes(route);
    }
    // Fonts and anything else external: not needed to function; fail fast offline.
    return route.abort("internetdisconnected");
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  return { browser, context, page, requests, errors };
}

// The recorded production artifact (main@53d90fc), unpacked once per run.
function baselineDist() {
  const dir = path.join(require("os").tmpdir(), "dhikr-baseline-dist");
  if (!fs.existsSync(path.join(dir, "index.html"))) {
    fs.mkdirSync(dir, { recursive: true });
    require("child_process").execFileSync("tar", ["-xzf", path.join(ROOT, ".release/web-dist.tar.gz"), "-C", dir]);
  }
  return dir;
}

// A stand-in Supabase project for signed-in route checks. No real project is contacted.
const FAKE_SUPABASE = { url: "https://test-project.supabase.co", publishableKey: "test-publishable-key" };
const FAKE_USER = { id: "00000000-0000-4000-8000-000000000001", aud: "authenticated", role: "authenticated", email: "reader@example.test", user_metadata: { display_name: "Amina Test" }, app_metadata: { provider: "email" }, created_at: "2026-01-01T00:00:00Z" };
function fakeJwt() {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  return `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: FAKE_USER.id, role: "authenticated", exp: 4102444800 })}.signature`;
}
function fakeSessionScript() {
  const session = { access_token: fakeJwt(), refresh_token: "test-refresh", token_type: "bearer", expires_in: 3600, expires_at: 4102444800, user: FAKE_USER };
  return `localStorage.setItem("sb-test-project-auth-token", ${JSON.stringify(JSON.stringify(session))});`;
}
async function fakeSupabaseRoutes(route) {
  const url = new URL(route.request().url());
  const rpc = url.pathname.replace(/^\/rest\/v1\/rpc\//, "");
  const bodies = {
    my_dhikr_progress: { history: [], completedToday: [] },
    my_dhikr_circles: [{ id: "circle-1", name: "Family circle", invite_code: "TEST01", role: "owner" }],
    my_dhikr_experience: { onboardingCompleted: true, preferences: { goals: [], duration: 3, audio: "arabic", reminder: "", school: "" }, reflections: [], savedItems: [] },
    circle_today: { members: [{ display_name: "Amina Test", participated: false }], intention: "" },
  };
  if (url.pathname.startsWith("/auth/v1/user")) return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(FAKE_USER) });
  if (url.pathname.startsWith("/rest/v1/rpc/") && rpc in bodies) return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(bodies[rpc]) });
  return route.fulfill({ status: 200, contentType: "application/json", body: "null" });
}

module.exports = { startServer, openPage, baselineDist, fakeSessionScript, fakeSupabaseRoutes, FAKE_SUPABASE, ROOT, DIST };
