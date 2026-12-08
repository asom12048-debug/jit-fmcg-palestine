const required = ["DATABASE_URL", "AUTH_SECRET", "AUTH_TRUST_HOST"];
const errors = [];

for (const name of required) {
  const value = process.env[name];
  if (!value?.trim()) errors.push(`${name} is required`);
}

const secret = process.env.AUTH_SECRET ?? "";
if (secret.length < 32) errors.push("AUTH_SECRET must contain at least 32 characters");
if (/change|replace|example|local|test|ci-only|docker-build/i.test(secret)) errors.push("AUTH_SECRET appears to be a placeholder");
if (process.env.AUTH_TRUST_HOST !== "true") errors.push("AUTH_TRUST_HOST must be true in production");

const rawUrl = process.env.DATABASE_URL;
if (rawUrl) {
  try {
    const url = new URL(rawUrl);
    if (!["postgres:", "postgresql:"].includes(url.protocol)) errors.push("DATABASE_URL must use PostgreSQL");
    if (!url.username || !url.password) errors.push("DATABASE_URL must include explicit credentials supplied by the secret manager");
    if (["postgres", "root", "admin"].includes(url.username.toLowerCase())) errors.push("DATABASE_URL must not use a superuser-style application account");
    const sslMode = url.searchParams.get("sslmode");
    if (process.env.ALLOW_INSECURE_DATABASE !== "true" && !["require", "verify-ca", "verify-full"].includes(sslMode ?? "")) errors.push("DATABASE_URL must require TLS using sslmode=require, verify-ca, or verify-full");
  } catch { errors.push("DATABASE_URL is not a valid URL"); }
}

if (errors.length) {
  console.error("Production environment validation failed:");
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}
console.log("Production environment validation passed. Secret values were not printed.");
