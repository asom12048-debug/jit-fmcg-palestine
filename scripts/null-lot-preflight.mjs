import pg from 'pg';

// Read-only audit. Never modifies existing inventory records.
const url = process.env.NULL_LOT_AUDIT_DATABASE_URL;
if (!url) throw new Error('NULL_LOT_AUDIT_DATABASE_URL is required; no database was scanned');
const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  await client.query('BEGIN READ ONLY');
  const version = await client.query('SHOW server_version_num');
  const balance = await client.query(`SELECT "locationId", "productId", bucket, COUNT(*)::int AS copies, SUM(quantity)::bigint AS total_quantity, array_agg(id ORDER BY id) AS ids, array_agg(version ORDER BY id) AS versions FROM "StockBalance" WHERE "lotId" IS NULL GROUP BY "locationId", "productId", bucket HAVING COUNT(*) > 1 ORDER BY "locationId", "productId", bucket`);
  const allocation = await client.query(`SELECT "fulfillmentId", "orderItemId", "locationId", COUNT(*)::int AS copies, SUM("reservedQuantity")::bigint AS reserved_total, SUM("pickedQuantity")::bigint AS picked_total, array_agg(id ORDER BY id) AS ids FROM "FulfillmentAllocation" WHERE "lotId" IS NULL GROUP BY "fulfillmentId", "orderItemId", "locationId" HAVING COUNT(*) > 1 ORDER BY "fulfillmentId", "orderItemId", "locationId"`);
  const affectedMovements = await client.query(`SELECT m."warehouseId", m."locationId", m."productId", m.bucket, m.type, m."referenceType", m."referenceId", COUNT(*)::int AS entries, SUM(m.quantity)::bigint AS signed_quantity FROM "StockMovement" m WHERE m."lotId" IS NULL AND EXISTS (SELECT 1 FROM "StockBalance" b WHERE b."lotId" IS NULL AND b."locationId"=m."locationId" AND b."productId"=m."productId" AND b.bucket=m.bucket GROUP BY b."locationId",b."productId",b.bucket HAVING COUNT(*) > 1) GROUP BY m."warehouseId",m."locationId",m."productId",m.bucket,m.type,m."referenceType",m."referenceId" ORDER BY m."locationId",m."productId",m.bucket`);
  await client.query('COMMIT');
  console.log(JSON.stringify({ postgresVersionNum: Number(version.rows[0].server_version_num), balanceDuplicates: balance.rows, allocationDuplicates: allocation.rows, movementsForDuplicateBalances: affectedMovements.rows, safeToMigrate: Number(version.rows[0].server_version_num) >= 150000 && balance.rows.length === 0 && allocation.rows.length === 0 }, null, 2));
  if (Number(version.rows[0].server_version_num) < 150000 || balance.rows.length || allocation.rows.length) process.exitCode = 2;
} catch (error) {
  await client.query('ROLLBACK').catch(() => {});
  throw error;
} finally { await client.end(); }
