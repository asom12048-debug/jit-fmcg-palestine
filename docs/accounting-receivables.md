# Receivables and payments

The accountant and admin roles can open Accounting > Receivables and payments. The ledger records actual cash or bank receipts against individual delivered credit orders; it does not move money or edit any order, price, stock, driver cash transaction, or cashback balance. The original order remains a credit delivery even after the new ledger shows the balance as paid.

The balance is the original final payable amount less receipts recorded in this ledger. No historical payments are imported automatically. Reconcile legacy accounts and receipts before relying on opening balances. Credit orders with no delivery date or with conflicting or incomplete recorded delivery proof are routed to Review and excluded from the actionable balance. Legacy credit orders without a delivery stop but with a delivery date are visible and require the same historical reconciliation.

Each receipt records its exact amount, method, reference, entry time and actor. References are unique per order, and an identical retry by the same actor can reuse the same entry ID. No edit, delete, or reversal interface is provided. The screen is a subledger, not a general ledger or bank reconciliation service.

Staging checks after applying the migration: post a partial receipt and the exact remaining amount to a test credit order; retry the same request; race two payments that would exceed one order's balance; verify a cash or bank receipt does not change driver shift cash; verify mismatched delivery quantities enter Review; and verify a non-financial role cannot read or post.
