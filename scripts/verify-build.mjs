import { run } from "./run-command.mjs";

run("npm", ["ci", "--prefer-offline", "--no-audit", "--no-fund"]);
run("npm", ["run", "db:generate"]);
run("npm", ["run", "typecheck"]);
run("npm", ["run", "test:run"]);
run("npm", ["run", "build"]);
