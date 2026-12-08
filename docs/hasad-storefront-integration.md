# Hasad storefront integration

First integration slice, not a production deployment. `/admin/products` edits existing catalog records. `/retailer` shows active discounted products using the existing net price helper. The order and wallet engines are unchanged. No schema migration is included. The included tests have not been run in this environment.

## Required checks before merge

- Run the repository verification pipeline (`npm run verify`) against a test setup. Execute the new `tests/catalog-admin.test.ts` suite.
- Verify ADMIN can change catalog fields, ACCOUNTANT is read-only and unauthenticated and retailer roles cannot mutate products.
- Verify a valid discount updates the offer price, disabling a product removes it on reload, and an existing cart can handle retired products without sending invalid quantities.
- Existing order details join current Product names and unitSize. The current admin action rejects edits to these two fields for products with order items. Test concurrent order creation and catalog edits before enabling in production. Use immutable order item snapshots or separate storefront overrides to allow independent renames for previously sold products. Do not infer past names from current product values.
- Remaining: category → type → brand navigation wired to cart; create products safely with stock/unit linkage; editable interface copy and campaign scheduling; printable invoices; server-enforced rewards conversion with the agreed 100 ILS threshold and migration policy. Do not reinterpret the existing cashback ledger as points or change sales units without verifying inventory, order and historic accounting flows.
