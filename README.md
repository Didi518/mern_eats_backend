# MERN Eats — Backend

A TypeScript REST API for a food ordering and restaurant management application. MERN Eats connects customers and restaurant owners through a complete ordering workflow, from restaurant discovery to payment confirmation, preparation and delivery tracking.

This repository contains the server-side application, maintained and modernized in 2026. The API is responsible for authentication, resource ownership, pricing, payment verification and persistent application data. The frontend is maintained in a separate repository.

**Live frontend:** [MERN Eats](https://mern-eats-frontend.onrender.com) · **API health:** [Health endpoint](https://mern-eats-backend.onrender.com/health)

> Portfolio project with a French-language user interface and a demonstration-oriented payment workflow. Use Stripe test mode when experimenting with the application.

## Features

- Auth0 authentication with JWT verification and verified-email account provisioning.
- Customer profiles and delivery details.
- Restaurant creation and management, cuisine selection, menus, prices and image uploads.
- City search with normalization and conservative typo tolerance, cuisine filters, sorting and pagination.
- Server-authoritative checkout with Stripe Checkout and signed webhook processing.
- Customer order history, individual order retrieval and restaurant-side order management.
- Forward-only order status transitions with atomic MongoDB updates.
- Cloudinary image storage, replacement and cleanup of superseded assets.
- Request and error logging, health checks and centralized HTTP error handling.

## Technology stack

| Area | Technology |
| --- | --- |
| Runtime and language | Node.js 24, TypeScript |
| HTTP API | Express 4 |
| Database | MongoDB, Mongoose 8 |
| Authentication | Auth0, express-oauth2-jwt-bearer |
| Validation | Zod, express-validator, Mongoose |
| Uploads and media | Multer 2, Cloudinary |
| Payments | Stripe Checkout, Stripe webhooks |
| Hosting | Render |

See `package.json` and `package-lock.json` for the precise dependency versions used by this repository.

## Architecture

```mermaid
flowchart LR
    Client[React frontend] -->|HTTPS / JSON or multipart| API[Express API]
    Auth0[Auth0] -->|Access token| Client
    API -->|JWT verification| Auth0
    API -->|Mongoose| DB[(MongoDB)]
    API -->|Image upload and cleanup| Media[Cloudinary]
    API -->|Server-priced session| Stripe[Stripe Checkout]
    Client -->|Hosted payment| Stripe
    Stripe -->|Signed webhook| API
```

The API follows a layered structure:

```text
src/
├── config/        # Database, Cloudinary and CORS configuration
├── controllers/   # HTTP handlers and business rules
├── middlewares/   # Authentication, uploads, validation, errors
├── models/        # Mongoose schemas and persistence constraints
├── routes/        # API route declarations
├── services/      # Stripe and Cloudinary integrations
├── types/         # Shared backend types
├── utils/         # Logging, pagination and search helpers
├── validators/    # Checkout request schema
└── index.ts       # Application bootstrap
```

### Data model

- **User:** Auth0 subject mapping, email and editable delivery/profile information.
- **Restaurant:** owner reference, location, cuisines, delivery fees and estimated time, menu items, image URL and Cloudinary public ID. A unique owner index enforces one restaurant per user when the index is present.
- **Order:** customer and restaurant references, delivery details, server-priced menu item snapshots, total, currency, status and Stripe payment references.

Menu item identifiers are retained across edits. Order line items preserve their original names and prices rather than relying on the current menu. Monetary values are stored and transmitted as integer euro cents.

## API reference

The API base path is `/api/v1`. The health endpoint is outside that prefix.

| Method | Path | Access / purpose |
| --- | --- | --- |
| GET | `/health` | Public — service health |
| GET | `/api/v1/restaurant/search/:city` | Public — search restaurants |
| GET | `/api/v1/restaurant/:restaurantId` | Public — restaurant details |
| POST | `/api/v1/my/user` | Authenticated — provision account |
| GET | `/api/v1/my/user` | Authenticated — own profile |
| PUT | `/api/v1/my/user` | Authenticated — update own profile |
| GET | `/api/v1/my/restaurant` | Authenticated — own restaurant |
| POST | `/api/v1/my/restaurant` | Authenticated — create own restaurant |
| PUT | `/api/v1/my/restaurant` | Authenticated — update own restaurant |
| GET | `/api/v1/my/restaurant/order` | Restaurant owner — restaurant orders |
| PATCH | `/api/v1/my/restaurant/order/:orderId/status` | Restaurant owner — advance order status |
| GET | `/api/v1/order` | Authenticated — paginated own orders |
| GET | `/api/v1/order/:orderId` | Authenticated — own order details |
| POST | `/api/v1/order/checkout/create-checkout-session` | Authenticated — create Stripe Checkout session |
| POST | `/api/v1/order/checkout/webhook` | Stripe signature — payment confirmation |

Protected endpoints expect `Authorization: Bearer <access_token>`. Restaurant creation and updates use `multipart/form-data` with indexed cuisine/menu fields and an `imageFile` upload. The image is required at creation and optional at update.

Search supports `searchQuery`, `selectedCuisines`, `sortOption` and `page`. Restaurant search returns ten items per page; customer order history returns five. Both return `data` and `pagination` metadata. Unknown or invalid resources are handled without exposing stack traces to clients.

## Authentication and authorization

Auth0 issues API access tokens. The API verifies the token signature, issuer and audience, then resolves the authenticated subject to the corresponding MongoDB user. Account provisioning uses a verified email claim populated by an Auth0 Post Login Action, rather than trusting an email supplied in the request body.

Protected queries are scoped to the authenticated user or their restaurant. Resource IDs alone do not grant access. For example, customer order lookup combines the order ID with the authenticated user's ID and returns `404` if no matching document exists. Restaurant-side status updates are constrained by the owning restaurant and the required previous status.

CORS is restricted to configured frontend origins; it is not a substitute for authentication or authorization.

## Checkout and payment integrity

The client supplies restaurant and menu item IDs, quantities and delivery details. The server validates the request, retrieves authoritative prices from MongoDB, rejects duplicate or unavailable menu items, and calculates the total including the restaurant's delivery fee.

Client-supplied prices, totals, currency, owner IDs and order statuses are not trusted. The checkout currently uses EUR, card payments, quantities from 1 to 20 per item, up to 50 distinct cart entries, and a total between €0.50 and €1,000.

```mermaid
sequenceDiagram
    participant C as Customer
    participant A as API
    participant D as MongoDB
    participant S as Stripe
    C->>A: Restaurant ID, item IDs, quantities, delivery details
    A->>D: Read menu prices and delivery fee
    A->>D: Create unpaid order snapshot
    A->>S: Create server-priced Checkout session
    A->>D: Store Stripe session ID
    A-->>C: Checkout URL and order ID
    C->>S: Complete payment
    S->>A: Signed checkout.session.completed event
    A->>A: Verify signature, payment state and session data
    A->>D: Atomically mark unpaid order as paid
    A-->>S: Acknowledge event
```

The webhook receives the raw request body before JSON parsing. It verifies the Stripe signature and checks the session ID, amount, currency and restaurant metadata against the stored order. A successful browser redirect is not proof of payment.

The Stripe session creation request uses an idempotency key derived from the order ID. The webhook's atomic update is restricted to orders still in the unpaid state, so repeated delivery of the same event cannot reset a later status or overwrite the recorded payment date. This replay protection is implemented; explicit replay testing remains part of the final verification campaign.

### Order lifecycle

```mermaid
stateDiagram-v2
    [*] --> commandee
    commandee --> reglee: Verified Stripe payment
    reglee --> enCours: Restaurant accepts
    enCours --> livraisonEnRoute: Dispatch
    livraisonEnRoute --> livree: Delivered
    livree --> [*]
```

Actual API status values are `commandée`, `réglée`, `enCours`, `livraisonEnRoute` and `livrée`. The restaurant cannot mark an unpaid order as paid, skip steps, or move a delivered order backwards. Invalid transitions are rejected rather than relying on the frontend to enforce them.

## Image upload lifecycle

Restaurant images are accepted only in JPEG, PNG or WebP format, with a maximum size of 5 MiB. Authentication runs before the upload middleware. Multer restricts multipart size and structure; the middleware checks declared MIME types and binary signatures before passing the request to the controller.

Images are streamed from the uploaded buffer to Cloudinary. MongoDB stores the HTTPS `secure_url` and `public_id`. On replacement, the API uploads the new image, saves the new document, then destroys the old asset and requests CDN invalidation. An ordinary edit without an image does not trigger an upload or deletion.

Mongoose optimistic concurrency helps prevent overlapping saves from silently overwriting one another. Confirmed database write failures trigger cleanup of the newly uploaded image. Ambiguous write failures preserve the image for investigation; failed cleanup is logged rather than invalidating a successful database update. Legacy documents without a public ID remain supported and require manual cleanup of their old assets. Signature checks are preliminary format checks, not a complete image decoder or malware scanner.

## Local development

### Prerequisites

- Node.js 24 and npm.
- A MongoDB instance (local or hosted).
- An Auth0 tenant with a Single Page Application and a registered API.
- A Cloudinary account.
- A Stripe account in test mode and the Stripe CLI for local webhooks.

Clone this repository, then run:

```bash
npm ci --include=dev
```

Copy `.env.example` to `.env` and configure your own credentials. Do not commit the populated file.

| Variable | Purpose |
| --- | --- |
| `NODE_ENV` | Runtime environment |
| `PORT` | Local HTTP port (5000 for the default development setup) |
| `MONGODB_CONNECTION_STRING` | MongoDB connection URI |
| `MONGODB_PASSWORD` | Password for the `<password>` placeholder, where used |
| `AUTH0_AUDIENCE` | Auth0 API identifier |
| `AUTH0_ISSUER_BASE_URL` | Auth0 issuer URL, including trailing slash |
| `AUTH0_CLAIM_NAMESPACE` | Namespace used for the verified email claim |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret |
| `STRIPE_API_KEY` | Stripe secret API key (test key for development) |
| `STRIPE_WEBHOOK_SECRET` | Signing secret for the active webhook destination |
| `FRONTEND_URL` | Frontend origin, without trailing slash |

Configure the allowed frontend origins in `src/config/allowedOrigins.ts` and the Auth0 application settings. The frontend and backend must use the same API audience. Enable refresh token support if using the frontend's refresh-token configuration.

The Auth0 Post Login Action should add the verified email to the access token using the same namespace as the backend. For example, replace the placeholder with your own namespace before deploying the Action:

```js
exports.onExecutePostLogin = async (event, api) => {
  const namespace = 'https://your-application.example'
  if (event.user.email && event.user.email_verified) {
    api.accessToken.setCustomClaim(`${namespace}/email`, event.user.email)
  }
}
```

For local Stripe development, run `stripe login` and start the listener with the backend's webhook URL:

```bash
stripe listen --events checkout.session.completed --forward-to localhost:5000/api/v1/order/checkout/webhook
```

Use the signing secret printed by that listener as `STRIPE_WEBHOOK_SECRET`. The CLI secret is different from the signing secret of a deployed webhook destination. The repository's development script runs the API and Stripe listener together; stop any separate listener before starting it.

```bash
npm run dev
```

Open `http://localhost:5000/health` to verify startup. An empty database is sufficient to start: create an account and a restaurant through the frontend. No private demo seeder is required.

## Build and deployment

```bash
npx tsc --noEmit
npm audit
npm run build
npm start
```

The backend is hosted as a Render Web Service. The deployment uses Node.js 24, `npm ci --include=dev && npm run build` as its build command, `npm start` as its start command, and `/health` as its health check path. Configure secrets in Render's environment settings rather than in source control. Configure the deployed Stripe webhook URL with its own signing secret and `checkout.session.completed` event subscription.

Use separate development and deployed databases and Stripe environments when possible, and verify that the webhook destination is enabled before testing hosted checkout.

## Security and verification

The 2026 maintenance pass included manual API testing with Postman, browser-based checkout and order management tests, TypeScript compilation and dependency checks. The following reflects the reported local verification results rather than an exhaustive security audit.

| Scenario | Observed behavior |
| --- | --- |
| Missing or corrupted JWT | `401` |
| Valid account without a restaurant | `404` |
| Cross-customer order lookup | `404`; owner's lookup succeeds |
| Invalid or repeated restaurant status transition | `400` or `409`, depending on the request |
| Valid restaurant status progression | `200` |
| Falsified checkout item price | MongoDB price used by Stripe |
| Invalid quantities, duplicate items, empty cart or invalid address | `400` |
| Invalid / nonexistent restaurant ID | `400` / `404` |
| Oversized image | `413` |
| Fake JPEG and disallowed SVG | `415` |
| Missing or falsified Stripe webhook signature | `400` |
| Successive image replacements | Previous tracked image removed; ordinary edits leave image unchanged |

Custom request/error logs provide timestamps, event IDs and request context. Sensitive credentials and access tokens must never be included in logs, exported Postman collections or committed files.

## Scope and known limitations

MERN Eats is a portfolio application, not a production-certified payment or delivery platform. It intentionally keeps its operational footprint small.

- Checkout idempotency is scoped to an existing order ID, not to all repeated client checkout submissions. Abandoned or failed sessions may leave unpaid orders requiring cleanup.
- Automated retries for Cloudinary cleanup and a durable reconciliation process are not implemented. MongoDB and Cloudinary do not share a transaction.
- Webhook replay, simultaneous status updates and cross-restaurant ownership tests with a second restaurant remain to be verified explicitly.
- Restaurant-side order retrieval is not yet paginated. Refunds, payment expiration workflows and delivery dispatch integrations are outside the current scope.
- The current verification campaign is manual; a comprehensive automated regression suite, rate limiting and operational monitoring would be natural next steps for a larger deployment.

Keep dependencies updated, use least-privilege service credentials and never use real payment data in test environments.
