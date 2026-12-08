export const OPERATIONS_MARKER: string;
export const relationFields: Record<string, string[]>;
export function mergeOperationsSchemas(input: { main: string; warehouse: string; fulfillment: string; delivery: string }): string;
export function mergeOperationsSchemaFiles(input: { mainPath: URL; warehousePath: URL; fulfillmentPath: URL; deliveryPath: URL }): Promise<string>;
