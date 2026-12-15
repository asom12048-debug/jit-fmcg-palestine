import { readFile, writeFile } from "node:fs/promises";

async function replace(path, from, to) {
  const source = await readFile(path, "utf8");
  if (!source.includes(from)) throw new Error(`Expected source pattern was not found in ${path}`);
  await writeFile(path, source.replace(from, to));
}

await replace(
  "src/components/retailer-store.tsx",
  "const visible=useMemo(()=>{let rows=products.filter",
  "const visible=useMemo(()=>{const rows=products.filter",
);

await replace(
  "src/components/warehouse/loading-delivery-board.tsx",
  'import { useRouter } from "next/navigation";',
  'import Image from "next/image";\nimport { useRouter } from "next/navigation";',
);
await replace(
  "src/components/warehouse/loading-delivery-board.tsx",
  '{data.proofImageData && <img src={data.proofImageData} alt="معاينة صورة إثبات التسليم"/>}',
  '{data.proofImageData && <Image src={data.proofImageData} alt="معاينة صورة إثبات التسليم" width={640} height={480} unoptimized/>}',
);

await replace(
  "tests/integration/signed-delivery-postgres.test.ts",
  'audit: vi.fn((_request: Request, _event: { action: string }) => "audit-request")',
  'audit: vi.fn((request: Request, event: { action: string }) => { void request; void event; return "audit-request"; })',
);
