# Field shop enrollment

1. Deploy the migrations and configure the same SMS provider as retailer phone enrollment. GPS capture requires HTTPS and the geolocation permission limited to `/driver/shops`.
2. In `تسجيل المحلات والبونص`, an administrator grants the explicit field-enrollment permission to an existing driver account. Drivers without that permission cannot enroll a shop. No new role is introduced.
3. At the shop, capture the owner name, shop phone, address, coordinates and edited storefront photo with the owner's consent. Ask the owner for the verification code sent to their phone. The verified store record, attribution and pending bonus are created in one transaction. The registered GPS coordinates feed the existing order destination snapshot.
4. Hand over the generated login alias and activation password in person. The alias is not an email mailbox. The activation password expires after 24 hours, is shown only on creation, and must be exchanged for a customer-selected password on `/activate-shop`. SMS password recovery also restores access on the verified phone. No plaintext activation or account password is kept in PostgreSQL.
5. Admin reviews the shop and enters the approved amount after the customer has activated the account. The result is separate from retailer cashback. After actual payment via the company payroll process, the administrator records the payroll reference. No payroll API or automatic disbursement is included.

Smoke test on staging: verify the SMS is delivered, a driver without the grant cannot enroll, duplicate phone enrollment fails, the activation password cannot be reused, the customer logs in via alias and phone, the private photo is accessible only to admin, and a bonus can be approved and marked paid only once.
