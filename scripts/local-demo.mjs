import "dotenv/config";
import { spawnSync } from "node:child_process";

function run(command, args) {
  const result = spawnSync(command, args, { stdio: "inherit", env: process.env, shell: process.platform === "win32" });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is missing. Copy .env.example to .env first.");
  process.exit(2);
}
if (process.env.ALLOW_DEMO_SEED !== "true" || !process.env.DEMO_SEED_PASSWORD) {
  console.error("ALLOW_DEMO_SEED=true and DEMO_SEED_PASSWORD are required for local demo setup.");
  process.exit(2);
}

console.log("[local-demo] Starting PostgreSQL...");
run("docker", ["compose", "up", "-d", "postgres"]);

let ready = false;
for (let attempt = 0; attempt < 30; attempt += 1) {
  const probe = spawnSync("docker", ["compose", "exec", "-T", "postgres", "pg_isready", "-U", "postgres", "-d", "jit_fmcg"], { stdio: "ignore", shell: process.platform === "win32" });
  if (probe.status === 0) { ready = true; break; }
  await new Promise(resolve => setTimeout(resolve, 2000));
}
if (!ready) {
  console.error("PostgreSQL did not become ready within 60 seconds.");
  process.exit(1);
}

console.log("[local-demo] Applying migrations...");
run("npm", ["run", "db:deploy"]);
console.log("[local-demo] Loading safe local demo data...");
run("npm", ["run", "db:seed"]);
console.log("[local-demo] Ready. Start the app with: npm run dev");
