# Retailer phone onboarding

New retailers register at `/register` and sign in using a verified Palestinian mobile number and a password. The legacy email flows are unchanged and legacy accounts are not automatically enrolled in SMS recovery. A phone already present on a legacy account must be handled through a separately verified migration rather than opening a second account.

## Deployment

- Apply the repository's PostgreSQL migrations before deploying the application code.
- Provide `TWILIO_VERIFY_REGISTER_SID`, `TWILIO_VERIFY_RESET_SID`, `TWILIO_VERIFY_API_KEY` and `TWILIO_VERIFY_API_SECRET` through the deployment's secret manager. The two Verify service IDs must differ. Without these values, sending codes fails closed. Do not commit real credentials or expose them to browsers.
- Use HTTPS for geolocation. Review the geolocation header at `/register` and ensure the reverse proxy does not override it.
- Confirm Verify support and billing settings for the intended Palestinian carriers, then perform a controlled test on numbers you own or have permission to use. Test registration, duplicate registration, password reset, delivery assignment and access denial before enabling this on a production deployment.

## Delivery data

New orders snapshot the registered shop destination. Under each workspace's `مواقع المحلات` section, admins can see the saved order destinations, and drivers can see destinations for orders assigned to them in active delivery runs or their open shifts. The matching Google Maps destination is opened only when the operator chooses it. Existing orders without a snapshot are unchanged.
