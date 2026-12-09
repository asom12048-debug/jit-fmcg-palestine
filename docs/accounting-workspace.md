# Accounting workspace

Accountant users land at `/accounting`; admin users can open it from their workspace. Operational admin pages redirect accountant users away and operational admin APIs and the bulk order API are blocked at the request boundary. Financial queries and settlement endpoints also require a financial role on the server.

The report uses rolling 7, 30, or 90 day periods. Delivered order totals use the recorded final payable amount and delivery date. Only delivery collection transactions are included in the posted cash metric, using their own posting date. Credit-delivery totals are not an outstanding receivable balance or an aging report. The CSV exports delivered order rows for the selected period, not cash movements or payroll, and refuses to truncate oversized results.

The shift screen separates open and settled shifts. It allows recording an actual cash handover via the existing settlement endpoint, not arbitrary edits to shifts, orders, credit limits, balances, catalogs or bonuses. A variance is not approved through this screen. No customer repayments, automatic disbursements, payroll execution, or general ledger posting are introduced.

Release checks: sign in separately as admin, accountant and retailer; try direct administrative URLs and data endpoints as accountant; compare paid, credit and delivery collection totals with staging records; export a filtered period; verify a cash mismatch is rejected and a confirmed matching handover closes an open test shift only once.
