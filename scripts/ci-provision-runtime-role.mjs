import { Client } from "pg";

if (process.env.CI !== "true") throw new Error("This helper is restricted to CI");
const migrationUrl = process.env.MIGRATION_DATABASE_URL;
const runtimeUrl = process.env.DATABASE_URL;
if (!migrationUrl || !runtimeUrl) throw new Error("MIGRATION_DATABASE_URL and DATABASE_URL are required");
const migration = new URL(migrationUrl);
const runtime = new URL(runtimeUrl);
if (!["localhost", "127.0.0.1"].includes(migration.hostname) || !["localhost", "127.0.0.1"].includes(runtime.hostname)) throw new Error("CI role provisioning is restricted to local disposable PostgreSQL");
if (runtime.username !== "jit_app" || migration.username !== "jit_migrator" || runtime.pathname !== "/jit_preflight" || migration.pathname !== "/jit_preflight") throw new Error("Unexpected CI database or role");

const mode = process.argv[2];
if (!new Set(["bootstrap", "grant", "verify"]).has(mode)) throw new Error("Expected bootstrap, grant, or verify mode");

async function expectPermissionDenied(client, label, statement) {
  await client.query("BEGIN");
  try {
    try {
      await client.query(statement);
    } catch (error) {
      if (error?.code === "42501") return;
      throw error;
    }
    throw new Error(`Runtime role unexpectedly permitted: ${label}`);
  } finally {
    await client.query("ROLLBACK");
  }
}

if (mode === "verify") {
  const client = new Client({ connectionString: runtimeUrl, application_name: "jit-runtime-role-verification" });
  await client.connect();
  try {
    const { rows: [role] } = await client.query(`
      SELECT current_user AS username, current_database() AS database,
        rolsuper, rolcreatedb, rolcreaterole, rolreplication, rolbypassrls,
        pg_has_role(current_user, 'jit_migrator', 'MEMBER') AS migrator_member,
        has_schema_privilege(current_user, 'public', 'USAGE') AS public_usage
      FROM pg_roles WHERE rolname = current_user
    `);
    if (role?.username !== "jit_app" || role.database !== "jit_preflight" || !role.public_usage) {
      throw new Error("Runtime role identity, database or schema usage check failed");
    }
    if (role.rolsuper || role.rolcreatedb || role.rolcreaterole || role.rolreplication || role.rolbypassrls || role.migrator_member) {
      throw new Error("Runtime role has administrative privileges or migration role membership");
    }
    await expectPermissionDenied(client, "create schema", "CREATE SCHEMA jit_ci_runtime_ddl_probe");
    await expectPermissionDenied(client, "create public table", "CREATE TABLE public.jit_ci_runtime_ddl_probe (id integer)");
    console.log("CI runtime role identity and schema usage verified; administrative privileges and DDL denied.");
  } finally { await client.end(); }
  process.exit(0);
}

const client = new Client({ connectionString: migrationUrl, application_name: "jit-ci-role-provisioning" });
await client.connect();
try {
  if (mode === "bootstrap") {
    const exists = await client.query("SELECT 1 FROM pg_roles WHERE rolname = 'jit_app'");
    if (!exists.rowCount) await client.query("CREATE ROLE jit_app LOGIN PASSWORD 'local-ci-only' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION");
    await client.query("GRANT CONNECT ON DATABASE jit_preflight TO jit_app");
    console.log("Created isolated CI runtime role.");
  } else {
    await client.query("GRANT USAGE ON SCHEMA public TO jit_app");
    await client.query("GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO jit_app");
    await client.query("GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO jit_app");
    await client.query("ALTER DEFAULT PRIVILEGES FOR ROLE jit_migrator IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO jit_app");
    await client.query("ALTER DEFAULT PRIVILEGES FOR ROLE jit_migrator IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO jit_app");
    console.log("Granted runtime-only privileges to the CI application role.");
  }
} finally { await client.end(); }
