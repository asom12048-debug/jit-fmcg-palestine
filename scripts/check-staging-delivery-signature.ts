import { pathToFileURL } from "node:url";
import { parseSignatureWarehouseGrants } from "../src/lib/delivery-signature-access";

type Env = Readonly<Record<string, string | undefined>>;
export function checkStagingDeliverySignature(env: Env): string[] {
  const errors: string[] = [];
  if (env.REQUIRE_DRIVER_DELIVERY_PROOF !== "true") errors.push("REQUIRE_DRIVER_DELIVERY_PROOF must be true.");
  if (Object.hasOwn(env, "NEXT_PUBLIC_DELIVERY_SIGNATURE_WAREHOUSE_GRANTS")) errors.push("Remove NEXT_PUBLIC_DELIVERY_SIGNATURE_WAREHOUSE_GRANTS; grants must be server-only.");
  const grants = parseSignatureWarehouseGrants(env.DELIVERY_SIGNATURE_WAREHOUSE_GRANTS);
  if (!grants?.length) {
    errors.push("DELIVERY_SIGNATURE_WAREHOUSE_GRANTS must contain a valid non-empty JSON grant list.");
  } else {
    if (grants.some(row => new Set(row.warehouseIds).size !== row.warehouseIds.length)) errors.push("Remove duplicate warehouse IDs within a grant.");
    const isolated = new Set(grants.filter(row => row.warehouseIds.length === 1).map(row => row.warehouseIds[0]));
    if (isolated.size < 2) errors.push("Configure two test administrators scoped individually to two different warehouses.");
  }
  return errors;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const errors = checkStagingDeliverySignature(process.env);
  if (errors.length) {
    for (const error of errors) console.error(error);
    process.exitCode = 1;
  } else {
    console.log("Staging delivery signature configuration passed. Run the live download matrix next.");
  }
}
