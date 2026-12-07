import { execFileSync } from "node:child_process";

const tracked = execFileSync("git", ["ls-files"], { encoding: "utf8" })
  .split(/\r?\n/)
  .filter(Boolean);

const forbidden = tracked.filter((file) =>
  /(^|\/)(\.env($|\.)|id_rsa($|\.)|id_ed25519($|\.)|.*\.(pem|p12|pfx|key))$/i.test(file) &&
  !/\.example$/i.test(file)
);

if (forbidden.length > 0) {
  console.error("Baseline verification failed: sensitive files are tracked:");
  for (const file of forbidden) console.error(`- ${file}`);
  process.exit(1);
}

console.log("Tracked-file secret guard passed.");
