import { beforeEach, describe, expect, it, vi } from "vitest";
import { testRequest } from "../helpers/test-request";

const mocks = vi.hoisted(() => ({ role: vi.fn(), query: vi.fn(), execute: vi.fn(), transaction: vi.fn(), refresh: vi.fn() }));
vi.mock("@/lib/authorize", () => ({ requireRole: mocks.role }));
vi.mock("@/lib/prisma", () => ({ prisma: { $queryRaw: mocks.query, $executeRaw: mocks.execute, $transaction: mocks.transaction } }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.refresh }));
import { addGalleryImage, removeGalleryImage } from "@/app/(admin)/admin/products/merchandising/gallery-actions";
import { GET } from "@/app/api/catalog-gallery/[id]/route";

const id = "1d3303bc-6284-44c8-b44e-99a0499db120";
const png = Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0nQAAAAASUVORK5CYII=", "base64"));
function upload(type = "image/png") { const form = new FormData(); form.set("imageFile", new File([png], "photo.png", { type })); return form; }
const read = (key = id) => GET(testRequest(`/api/catalog-gallery/${key}`), { params: Promise.resolve({ id: key }) });

beforeEach(() => {
  vi.resetAllMocks();
  mocks.role.mockResolvedValue({ user: { role: "ADMIN" } });
  mocks.transaction.mockImplementation(fn => fn({ $queryRaw: mocks.query, $executeRaw: mocks.execute }));
  mocks.query.mockResolvedValue([{ id: "p1" }]);
  mocks.execute.mockResolvedValue(1);
});

describe("catalog photo gallery", () => {
  it("saves one validated file and refreshes the storefront", async () => {
    expect(await addGalleryImage("p1", upload())).toEqual({ ok: true, id: expect.any(String) });
    expect(mocks.role).toHaveBeenCalledWith(["ADMIN"]);
    expect(mocks.query.mock.calls[0]?.[0].join("")).toContain("FOR UPDATE");
    expect(mocks.execute.mock.calls[0]?.slice(1)).toEqual([expect.any(String), "p1", png, "image/png", 5, "p1"]);
    expect(mocks.refresh).toHaveBeenCalledWith("/retailer/catalog");
  });
  it("rejects invalid files and does not bypass admin permissions", async () => {
    expect((await addGalleryImage("p1", upload("image/jpeg"))).ok).toBe(false);
    mocks.role.mockRejectedValue(new Error("denied"));
    await expect(addGalleryImage("p1", upload())).rejects.toThrow("denied");
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
  it("does not report success when no slot is available", async () => {
    mocks.execute.mockResolvedValue(0);
    expect((await addGalleryImage("p1", upload())).ok).toBe(false);
    expect(mocks.refresh).not.toHaveBeenCalled();
  });
  it("scopes deletion to the product and photo ID", async () => {
    expect(await removeGalleryImage("p1", id)).toEqual({ ok: true, id });
    expect(mocks.execute.mock.calls[0]?.slice(1)).toEqual(["p1", id]);
    expect((await removeGalleryImage("p1", "bad-id")).ok).toBe(false);
    expect(mocks.execute).toHaveBeenCalledTimes(1);
  });
  it("returns image bytes to a retailer only through an active-product lookup", async () => {
    mocks.role.mockResolvedValue({ user: { role: "RETAILER" } });
    mocks.query.mockResolvedValue([{ bytes: png, mime: "image/png" }]);
    const response = await read();
    expect(response.status).toBe(200);
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(png);
    expect(mocks.query.mock.calls[0]?.[0].join("")).toContain('p."isActive"');
    expect(mocks.query.mock.calls[0]?.slice(1)).toEqual([id, false]);
    mocks.role.mockRejectedValue(new Error("denied"));
    expect((await read()).status).toBe(404);
    expect(mocks.query).toHaveBeenCalledTimes(1);
  });
});
