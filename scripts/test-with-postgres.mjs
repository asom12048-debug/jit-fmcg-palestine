import { spawnSync } from "node:child_process";
import { run, sleep } from "./run-command.mjs";

function docker(args, options = {}) {
  return spawnSync("docker", ["compose", ...args], { stdio: "inherit", ...options });
}

function cleanup() {
  docker(["down", "-v"]);
}

process.on("SIGINT", () => { cleanup(); process.exit(130); });
process.on("SIGTERM", () => { cleanup(); process.exit(143); });

try {
  run("docker", ["compose", "up", "-d", "postgres"]);
  let ready = false;
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const check = docker(["exec", "-T", "postgres", "pg_isready", "-U", "postgres", "-d", "jit_fmcg"], { stdio: "ignore" });
    if (check.status === 0) { ready = true; break; }
    sleep(2000);
  }
  if (!ready) {
    console.error("PostgreSQL did not become ready");
    process.exitCode = 1;
  } else {
    run("npm", ["ci", "--prefer-offline", "--no-audit", "--no-fund"]);
    run("npm", ["run", "db:deploy"]);
    run("npm", ["run", "db:seed"]);
    run("npm", ["test"], { env: { ...process.env, RUN_DB_TESTS: "true" } });
  }
} finally {
  cleanup();
}
