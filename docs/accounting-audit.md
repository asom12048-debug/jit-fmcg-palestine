# Accounting audit

The audit screen records successful receivable payment inserts and actual shift settlements after the migration is applied. Accountants see their own entries recorded under that role; administrators see all financial entries. The audit is read-only in the app. A database trigger rejects ordinary row updates and deletes; this does not protect against a database owner changing the schema. Entries are not retroactive and do not claim to cover reads, exports or failed attempts.

A payment is audited by an AFTER INSERT trigger in the same transaction. A settlement is audited in the same transaction as the cash movement and shift update. Retried operations do not add another event; audit failures abort the corresponding write. The actor-role snapshot is stored, and the displayed name comes from the user record. No authentication secrets are stored in the audit table.

Staging checks: apply the migration; post a partial payment; verify the before/after balance and actor; retry it; settle a test shift and verify one event; confirm a mismatched settlement creates none; test another accountant's view and the administrator view; verify a failed audit insert rolls the financial change back.
