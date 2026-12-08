# Hasad storefront integration

Draft only, not deployed. Admin presentation overrides, product drafts, published discount cards, filtered catalog and the existing checkout share Product IDs. The draft product uses a carton as a stock base unit (1), no synthetic stock, and must be onboarded through the actual procurement/receiving flow. This branch does not reinterpret existing inventory units. Offers are actual product discounts with optional display title and visibility; there is no independent timed campaign engine. Only the four main storefront labels are configurable, not every string in the app.

The printable order statement uses immutable captured item labels for future orders. Older lines without a snapshot are explicitly labeled as such. It is not a tax invoice or proof of payment.

Rewards use existing currency-denominated earned cashback. Existing balances stay intact, initially unconverted; the default rollout intentionally changes spend eligibility and needs explicit review before deployment. Unlocks require at least 100 ILS of unconverted earned value and existing unlocked credit can be used across purchases. No points rate is invented, no cash withdrawal is added. Test refunds and other balance adjustments for compatibility if they are enabled in the target deployment.

## Required before merge
- Apply the three new migrations in a clean PostgreSQL test environment using the existing project migration runner. Confirm the target warehouse schema already includes ProductUnit and its relations. Verify that provisioning (including warehouse migrations) works on an existing database and on an empty database.
- Run `npm run verify`, `npm run test:db`, and retailer/admin end-to-end checks. Check existing integration fixtures that previously assumed cashback could be used without unlocking. No full test run is claimed for this branch.
- Test ADMIN vs ACCOUNTANT permissions, type/brand filtering, offer edits, publishing, cart navigation, invoice ownership and after-rename snapshots.
- Verify unlock at 99.9999 and 100, replay and concurrent requests, purchase with partial spend, preservation of the remaining unlocked credit and ability to earn additional rewards. Verify the migration policy for existing balances before enabling in production.
- Verify the existing checkout daily-spend UI when credit covers part of the order, and multi-user cart behavior on shared browsers (the existing cart uses a shared localStorage key). The server still validates retailer ownership, cart IDs and final payable.
