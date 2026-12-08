# SLH-30 — Customer vehicle registration

## Scope

A signed-in CUSTOMER can optionally register zero, one or many vehicles and view only their own saved vehicles. Registration of a customer account does not require a vehicle. Edit/delete and appointment selection are separate stories (SLH-87, SLH-88, SLH-21).

## Contract

Both endpoints are covered by the existing customer-only `/api/customers/me/**` security matcher. The business service resolves the verified Firebase UID using `OwnershipAuthorization` and `CustomerRepository`, never a client-provided customer ID. The response exposes no Firebase UID or customer information. Lists are sorted by label, then UUID. Empty lists return HTTP 200 with `[]`.

- `POST /api/customers/me/vehicles`: JSON `{ "label": "My Civic", "vehicleType": "CAR" }`; returns HTTP 201 and `{ "vehicleId": "<uuid>", "label": "My Civic", "vehicleType": "CAR" }`.
- `GET /api/customers/me/vehicles`: HTTP 200, array of the same response objects.
- Errors: 400 invalid input, 401 missing/invalid authentication, 403 wrong role, 404 missing customer profile. Field validation errors use the existing `status`, `message`, `errors` response pattern.

Labels are required, nonblank, limited to 100 characters and stripped before storage. Duplicate labels are allowed because they are user-defined labels, not vehicle identifiers. Types match the existing SLH-19 enum: CAR, SUV, TRUCK, PICKUP_TRUCK. MINIVAN is not supported in this baseline.

## Database and dependency

`V9__create_vehicle_table.sql` follows SLH-19's V7 catalog changes and V8 Java image migration. Every row has a UUID and a non-null foreign key to the customer table. The migration does not modify existing service or appointment records.

The Angular customer page is `/customer-portal/vehicles`, reachable from My account → My vehicles. It uses the existing public layout, role guard and bearer-token interceptor. The employee and owner pages are unchanged.

## Verification

Run `./gradlew test` from the repository root, then `npm ci`, `npm run build:shared`, `npm test`, `npm run build` and `npm run e2e` from `frontend`. The HTTP integration tests mock Firebase verification but use a real Spring server and database. The E2E registration test uses the configured customer test account and persists unique vehicle labels; run it only against a development/test database. It creates the existing Firebase test account's database profile if absent, not a new Firebase account. No edit/delete endpoint is introduced for cleanup.

The appointment team can later use the GET response as its vehicle dropdown data source and must separately verify vehicle ownership at booking time.
