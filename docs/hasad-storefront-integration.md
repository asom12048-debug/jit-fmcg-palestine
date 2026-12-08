# Hasad storefront integration

This is the first integration slice, not a production deployment. `/admin/products` edits existing catalog records. `/retailer` shows a strip of active discounted products using the existing net price helper. The order and wallet engines are unchanged. No schema migration is included.

## Required checks before merge

- Run the repository verification pipeline (`npm run verify`) against a test setup. Execute the new `tests/catalog-admin.test.ts` suite.
- Verify that ADMIN can change catalog fields, that ACCOUNTANT is read-only and that unauthenticated and retailer roles cannot mutate products.
- Verify that changing a valid discount updates the offer price, disabling a product removes it on reload, and an existing cart can handle retired products without sending invalid quantities.
- Historical display concern: existing order details join the current Product record and read its name and unitSize. Editing those fields may therefore change historical order display. Introduce immutable order item snapshots or separate storefront overrides before enabling editable names/sizes in production. Do not infer past names from current product values.
- Remaining: category → type → brand navigation wired to cart; create products safely with stock/unit linkage; editable interface copy and campaign scheduling; printable invoices; server-enforced rewards conversion with the agreed 100 ILS threshold and migration policy. Do not reinterpret the existing cashback ledger as points or change sales units without verifying inventory, order and historic accounting flows.
