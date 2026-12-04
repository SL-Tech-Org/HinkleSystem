# Role-Based Access Control (RBAC)

Project: HinkleSystem — Lave-Auto Kimber
Jira: [SLH-16 — Role-Based Access Control](https://champlainsaintlambert.atlassian.net/browse/SLH-16)

## Overview

Hinkle uses Firebase Authentication for identity, Spring Security for backend authorization, and Angular for guarded routes and role-specific navigation. The backend is the authoritative security boundary; hiding links or guarding Angular routes does not replace API authorization.

| Role | Access |
| --- | --- |
| Guest | Public browsing; no authenticated portal access. |
| CUSTOMER | Customer self-service and permitted appointment operations. |
| EMPLOYEE | Staff operations and assigned work. |
| OWNER | Business management and inherited Employee permissions. |

Guest is an unauthenticated state, not a Firebase custom claim. Authenticated accounts have a Firebase custom claim named `role`, whose value is `CUSTOMER`, `EMPLOYEE`, or `OWNER`. Owner inherits Employee, but neither staff role inherits Customer.

## Architecture

1. Angular signs the user in through Firebase Authentication.
2. The interceptor attaches a Firebase ID token to relative `/api/` requests.
3. `FirebaseAuthenticationFilter` verifies the token through Firebase Admin SDK and validates its role claim.
4. Spring Security establishes a request-scoped authentication context and checks endpoint permissions.
5. Angular loads `/api/auth/current-user` and uses the verified role for route authorization and login redirection.

Backend authentication is stateless. A protected request without valid authentication returns HTTP 401; an authenticated request lacking required permissions returns HTTP 403. Missing or unsupported role claims are rejected. The filter may reject an invalid supplied token even on a public endpoint.

### Backend classes

Location: `src/main/java/org/sltech/hinkle/security/`

| Class | Responsibility |
| --- | --- |
| `FirebaseConfig` | Initializes Firebase Admin SDK from application default credentials and configured project ID. |
| `FirebaseAuthenticationFilter` | Verifies ID tokens, validates role claims, establishes authentication. |
| `SecurityConfig` | Stateless security chain, role hierarchy and endpoint permissions. |
| `Role` | Supported authenticated roles. |
| `CurrentUserController` | Exposes the verified current identity and role. |
| `CurrentUserResponse` | Response DTO. |
| `OwnershipAuthorization` | Verified customer identity and persisted-owner authorization checks. |

```http
GET /api/auth/current-user
Authorization: Bearer <firebase-id-token>
```

Example response:

```json
{
  "firebaseUid": "example-user-uid",
  "role": "OWNER"
}
```

### Endpoint permission policy

The table describes the configured role gates, not a claim that every business controller already exists. Matchers are evaluated in order. Unmatched requests are denied.

| HTTP method and path | Permitted roles |
| --- | --- |
| GET `/`, `/actuator/health` | Public |
| GET `/api/services`, `/api/services/*`, `/api/services/*/prices`, `/api/services/*/reviews`, `/api/services/*/discounts`, `/api/discounts` | Public |
| GET `/api/auth/current-user` | Authenticated roles |
| `/api/customers/me`, `/api/customers/me/**`, `/api/reviews/**`; POST `/api/customers` | Customer |
| GET `/api/customers`, `/api/customers/*` (except self-service rule above) | Owner |
| `/api/reports/**`, `/api/expenses/**`, `/api/employees/**`, `/api/schedules/employees/**` | Owner |
| `/api/services/**`, `/api/discounts/**` (except public GET rules) | Owner |
| GET `/api/schedules/me`, `/api/customers/*/vehicles` | Employee, Owner |
| PATCH `/api/appointments/*/status` | Employee, Owner |
| PUT `/api/appointments/*/employees` | Owner |
| GET `/api/appointments/availability`, `/api/appointments`, `/api/appointments/*` | Customer, Employee, Owner |
| POST `/api/appointments` | Customer (own booking), Employee and Owner (on behalf of a customer); service-level checks required |
| PUT or DELETE `/api/appointments/*` | Customer, Employee, Owner, subject to business rules |

Resource ownership is not established by these matchers. Before implementing or exposing business controllers, enforce customer ownership, employee assignment restrictions and operation-specific authorization using the verified identity. In particular, review appointment modification/cancellation and staff access to vehicle records. Review broad domain matchers whenever a new operation is added. Registration must securely provision the Customer role before accessing Customer-only endpoints; clients must never choose privileged roles.

### Customer record ownership

`OwnershipAuthorization` is a Spring component for customer-only resource checks. It reads the verified Firebase UID established by `FirebaseAuthenticationFilter` from the Spring Security context. It rejects missing authentication, non-customer roles, invalid identities and mismatched or absent stored owner UIDs. It does not grant staff access; staff operations require their own approved role and assignment rules.

Integration contract for customer business services (illustrative pseudocode; domain classes and repositories do not exist on the RBAC branch yet):

```java
// List: scope the database query to the authenticated customer.
String uid = ownershipAuthorization.requireCustomerUid();
return repository.findAllByCustomerFirebaseUid(uid);

// Read/update/delete: load persisted ownership, then authorize before access.
var record = repository.findById(id).orElseThrow(/* map to HTTP 404 */);
ownershipAuthorization.requireCustomerOwnership(record.getCustomerFirebaseUid());
// Only now read, modify or delete the record inside the service transaction.
```

For new records, derive ownership from `requireCustomerUid()` (or resolve the customer's database ID from that UID). Never trust a UID/customer ID in a URL, form or request body to establish ownership. Do not allow general update DTOs to change the owner or re-parent records to another customer's resources. Prefer owner-scoped repository queries and transactional writes; ensure every related resource (such as a vehicle selected when booking) belongs to the same authenticated customer. For `/api/customers/me`, resolve the record using the authenticated UID, not a client-supplied identity. Return 403 for forbidden access or 404 for owner-scoped missing records; unauthenticated HTTP requests remain 401 at the security boundary.

For appointment creation specifically, all three authenticated roles pass the endpoint role gate. A Customer may book only for themselves: resolve the customer from the verified Firebase UID, reject a conflicting customer identifier, and validate that the selected vehicle belongs to that customer. An Employee or Owner may create an appointment on behalf of an existing customer under the approved staff authorization rules. Resolve and validate the target customer and vehicle on the server; the appointment belongs to that customer, not the staff member creating it. Do not apply the customer-only `OwnershipAuthorization` helper to staff as though they were customers, and do not let staff permissions bypass customer isolation. The future appointment service must enforce these checks before persistence; the current role-gate tests do not establish them. Add integration tests for customer self-booking, rejected cross-customer bookings, permitted staff bookings on behalf of customers, and invalid or mismatched customer/vehicle IDs.

Before exposing each private business endpoint, test two distinct customer identities: own-record operations succeed, cross-customer reads/updates/deletes fail, listings contain only own records, and rejected writes leave persisted data unchanged. `OwnershipAuthorizationTest` verifies the reusable component, not the future repository/controller integration. Existing role gates alone are not sufficient. Do not expose a new private controller until those checks are integrated and tested.

### Frontend

Shared authentication code is in `frontend/shared/src/lib/auth/` and shared layouts are in `frontend/shared/src/lib/layout/`.

| Component | Responsibility |
| --- | --- |
| `AuthService` | Firebase login, logout and token retrieval. |
| `AuthorizationService` | Loads verified identity and role, checks permissions and clears cached authorization. |
| `authInterceptor` | Adds bearer token to Hinkle API requests. |
| `roleGuard` | Rejects unauthorized route access. |
| `Login` | Authenticates and redirects to the permitted portal. |
| `AccessDenied` | Unauthorized access feedback. |
| `PortalLayout`, `PublicNavbar`, `PublicFooter` | Shared responsive navigation and page structure. |

| Application | Local origin | Portal |
| --- | --- | --- |
| Customer | http://localhost:4200 | `/` (public website; authenticated account menu) |
| Staff | http://localhost:4201 | `/employee-portal` and `/owner-portal` |

The two local origins have separate Firebase browser sessions. Use the appropriate sign-in page; do not transfer tokens in URLs. Customers return to the public homepage after verified sign-in; their account menu offers sign out only. Legacy customer routes remain guarded and use the public layout until customer business pages are implemented. Employee and Owner dashboards retain the blue sidebar, with only Dashboard and Sign out visible until the corresponding business pages are implemented. Hidden staff routes remain guarded; hiding links is not an authorization mechanism.

## Local setup

Prerequisites: JDK 21, Node.js 24, npm, Docker Compose, and authorized access to the Firebase development project. Use test accounts and test data only.

Copy the root `.env.example` to `.env` and configure:

```dotenv
HINKLE_DB_PASSWORD=
FIREBASE_PROJECT_ID=
GOOGLE_APPLICATION_CREDENTIALS=
SPRING_PROFILES_ACTIVE=local
```

Set `GOOGLE_APPLICATION_CREDENTIALS` to the absolute path of the approved credentials JSON outside the repository. The project ID must match the frontend Firebase project. The Gradle development tasks load simple `KEY=value` lines from `.env`; existing environment variables take precedence. Do not use production credentials or commit the actual `.env`.

From the root, start the database and backend (Git Bash):

```bash
docker compose up -d --wait db
./gradlew bootRun
```

PowerShell users may use `.\gradlew.bat bootRun` instead. Compose reads the root `.env`; an existing database volume retains its original password. The backend health endpoint is `http://localhost:8080/actuator/health`.

From `frontend/`:

```bash
npm ci
npm run build:shared
npm run start:customer
```

In another frontend terminal:

```bash
npm run start:employee
```

The Angular dev servers proxy API requests to Spring Boot. Localhost links and development proxies are not production deployment configuration.

## Role administration

`RoleProvisioningTool` and `RoleVerificationTool` are developer-only command-line tools in `src/test/java/org/sltech/hinkle/security/`. Gradle uses the test runtime classpath, so they are not packaged in the production JAR.

For existing authorized test accounts, verify claims:

```bash
./gradlew verifyRoles --args="customer@example.com employee@example.com owner@example.com"
```

Assign a role only with administrative approval:

```bash
./gradlew assignRole --args="customer@example.com CUSTOMER"
```

Use the actual approved account email. Sign out and back in after updating claims. Previously issued ID tokens may remain valid until expiry unless revocation is explicitly enforced; local logout is not global token revocation.

## Automated tests and coverage

Backend tests use JUnit, Mockito and Spring Boot. The test profile excludes real Firebase initialization; mocked Firebase authentication permits tests without private keys. Test-only endpoints verify role gates independently of business functionality and must be updated if real controllers introduce conflicting mappings.

From the root:

```bash
./gradlew clean test jacocoTestReport
./gradlew bootJar
```

Reports:

- `build/reports/tests/test/index.html`
- `build/reports/jacoco/test/html/index.html`

Frontend tests use Angular and Vitest. From `frontend/`:

```bash
npm ci
npm run build:shared
npm test
npm run build
npx ng test shared --watch=false --coverage
npx ng test custFrontend --watch=false --coverage
npx ng test empFrontend --watch=false --coverage
```

Coverage reports are under `frontend/coverage/`. Shared tests may also execute in the Customer suite; do not count repeated executions as distinct cases.

### Playwright E2E

Three authenticated journeys are executed on desktop and mobile (six RBAC executions). They cover Customer protected access and logout, Employee access and Owner denial, and Owner access with inherited Employee permissions. They do not prove every API business rule.

Start the local database and backend first. Configure `E2E_CUSTOMER_EMAIL`, `E2E_CUSTOMER_PASSWORD`, `E2E_EMPLOYEE_EMAIL`, `E2E_EMPLOYEE_PASSWORD`, `E2E_OWNER_EMAIL`, and `E2E_OWNER_PASSWORD` in the test terminal. The helper also accepts corresponding `CUSTOMER_TEST_*`, `EMPLOYEE_TEST_*`, and `OWNER_TEST_*` variables. `frontend/.env.e2e.example` lists the required values; copying it alone does not export variables unless the Playwright configuration explicitly loads the file. Never commit passwords.

From `frontend/`:

```bash
npx playwright install chromium
npm run build:shared
npx playwright test rbac.spec.ts --workers=1
npx playwright show-report
```

The configured web servers start both Angular apps. Review reports locally; traces, videos and screenshots may contain sensitive information.

## CI and security

GitHub Actions builds the backend and both frontends, runs automated tests and packages artifacts. Authenticated E2E requires approved test credentials, matching Firebase project configuration and a backend credential source. Store any CI credentials in a restricted GitHub environment with required approval and branch protections; do not grant privileged credentials to untrusted pull request code. Prefer short-lived credentials where possible. Never use `pull_request_target` to execute untrusted code with secrets.

The CI credential and account variable names used in the proposed workflow are `FIREBASE_PROJECT_ID`, `FIREBASE_SERVICE_ACCOUNT_JSON`, `CUSTOMER_TEST_EMAIL`, `CUSTOMER_TEST_PASSWORD`, `EMPLOYEE_TEST_EMAIL`, `EMPLOYEE_TEST_PASSWORD`, `OWNER_TEST_EMAIL`, and `OWNER_TEST_PASSWORD`. Do not print their values. The service account must belong to an approved test project and have only necessary permissions.

## Extending RBAC

For each new functionality, derive permissions from the approved use case, configure specific API matchers before broad rules, implement server-side record-level checks, guard the Angular route, restrict navigation, and test both permitted and forbidden requests. Example Angular route:

```typescript
{
  path: 'reports',
  component: ReportsComponent,
  canActivate: [roleGuard],
  data: { roles: [Role.OWNER] }
}
```

## Scope and remaining responsibilities

SLH-16 establishes authentication, role authorization, protected navigation and testing infrastructure. Business record ownership integration (using the reusable component above), secure registration integration, production HTTPS and deployment configuration, and preview environments remain separate work or integration responsibilities. Coverage is useful evidence, not proof that every security requirement is satisfied.
