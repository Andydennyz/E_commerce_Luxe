# ✨ E-Commerce Luxe

**A modern e-commerce platform built with React, TypeScript, Vite, Convex, and Docker.**

E-Commerce Luxe is a full-stack shopping application designed to deliver a smooth shopping experience, secure authentication, cart functionality, and payment integration. The project combines a modern frontend with a serverless backend and a reproducible Docker-based production environment.

<p align="center">
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-Ready-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Vite-Powered-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/badge/Docker-Containerized-2496ED?style=for-the-badge&logo=docker&logoColor=white" alt="Docker" />
  <img src="https://img.shields.io/badge/Convex-Backend-EE342F?style=for-the-badge" alt="Convex" />
</p>


<div align="center">

# ✨ E-COMMERCE LUXE

### THE NEXT GENERATION OF MULTI-TENANT COMMERCE

**A modern, scalable, multi-workspace e-commerce platform powered by React, Convex, Cloudflare Pages and D1.**

Built for intelligent storefront management, seamless shopping experiences, secure transactions, and scalable commerce infrastructure.

<br/>

[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-7-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)
[![Convex](https://img.shields.io/badge/Convex-Backend-EE342F?style=for-the-badge)](https://convex.dev/)
[![Cloudflare](https://img.shields.io/badge/Cloudflare-Pages-F38020?style=for-the-badge&logo=cloudflare&logoColor=white)](https://pages.cloudflare.com/)
[![D1](https://img.shields.io/badge/Cloudflare-D1-F38020?style=for-the-badge&logo=cloudflare&logoColor=white)](https://developers.cloudflare.com/d1/)
[![Docker](https://img.shields.io/badge/Docker-Containerized-2496ED?style=for-the-badge&logo=docker&logoColor=white)](https://www.docker.com/)

<br/>

### 🌐 [LIVE APPLICATION](https://e-commerce-luxe.pages.dev/)

### 📦 [SOURCE CODE](https://github.com/Andydennyz/E_commerce_Luxe)

</div>

---

# 🖥️ PROJECT OVERVIEW

E-Commerce Luxe is a full-stack commerce platform designed to support multiple independent storefronts through a centralized platform.

The architecture combines a modern React frontend, Convex as the authoritative application backend, and Cloudflare D1 as a tenant-scoped public catalog read replica.

Each storefront operates within its own workspace, with dedicated administration, product catalogs, categories, staff management, and storefront configuration.

The platform combines:

- Multi-tenant storefront architecture.
- Centralized platform administration.
- Independent workspace administration.
- Real-time application data through Convex.
- Asynchronous public catalog replication.
- Secure authentication and authorization.
- Integrated payment infrastructure.
- Cloudflare serverless deployment.
- Docker-based production packaging.

---

# 🏗️ SYSTEM ARCHITECTURE

## 01. High-Level Architecture

The application separates presentation, authentication, authoritative data management, public catalog delivery, and payment processing.

```mermaid
flowchart TB

    CUSTOMER["🛍️ Customers"]
    ADMIN["👨‍💻 Store Administrators"]
    PLATFORM["⚙️ Platform Administrators"]

    subgraph FRONTEND["FRONTEND LAYER"]
        REACT["React 19 + TypeScript"]
        VITE["Vite Application"]
        UI["Storefront & Admin Interfaces"]
    end

    subgraph EDGE["CLOUDFLARE EDGE"]
        PAGES["Cloudflare Pages"]
        FUNCTIONS["Pages Functions"]
        D1["Cloudflare D1"]
    end

    subgraph BACKEND["AUTHORITATIVE BACKEND"]
        CONVEX["Convex Backend"]
        AUTH["Authentication & Authorization"]
        DATA["Application Database"]
        STORAGE["Convex Storage"]
        SYNC["Replication & Outbox Jobs"]
    end

    subgraph PAYMENTS["PAYMENT INFRASTRUCTURE"]
        MPESA["M-Pesa"]
        PAYSTACK["Paystack"]
        STRIPE["Stripe"]
    end

    CUSTOMER --> REACT
    ADMIN --> REACT
    PLATFORM --> REACT

    REACT --> VITE
    VITE --> UI
    UI --> PAGES

    UI --> CONVEX
    UI --> FUNCTIONS

    FUNCTIONS --> D1

    CONVEX --> AUTH
    CONVEX --> DATA
    CONVEX --> STORAGE
    CONVEX --> SYNC

    SYNC --> FUNCTIONS
    FUNCTIONS --> D1

    CONVEX --> MPESA
    CONVEX --> PAYSTACK
    CONVEX --> STRIPE
```

### Architecture principles

| Component | Responsibility |
|:---|:---|
| React | User interface and application experience |
| TypeScript | Type safety |
| Vite | Development and production bundling |
| Convex | Authoritative database and backend |
| Hercules / OIDC | Authentication |
| Cloudflare Pages | Frontend hosting |
| Pages Functions | Server-side API and D1 access |
| Cloudflare D1 | Public catalog read replica |
| Convex Storage | Product and media storage |
| Docker | Containerized deployment |
| Nginx | Production frontend serving |

---

# 🗄️ 02. DISTRIBUTED DATABASE ARCHITECTURE

One of the most important architectural components of E-Commerce Luxe is its dual-database design.

Instead of making every public storefront request depend on the primary application database, the platform uses a specialized read architecture.

### Database responsibility separation

| Convex — Primary Database | Cloudflare D1 — Read Replica |
|:---|:---|
| Authentication-related data | Public workspace details |
| User information | Public categories |
| Shopping carts | Product listings |
| Favorites / wishlist | Product prices |
| Full reviews | Public product summaries |
| Orders | Public catalog metadata |
| Payment records | Storefront read queries |
| Private application data | Tenant-scoped catalog data |

**Convex remains the single source of truth.**

D1 is not an independent database for application writes. It is a rebuildable, one-way replica.

## Database synchronization flow

```mermaid
flowchart TD

    A["Admin Creates / Updates Product"]
    B["Convex Mutation"]
    C["Convex Primary Database"]
    D["Synchronization Outbox"]
    E["Background Sync Job"]
    F["Cloudflare Pages Function"]
    G["Cloudflare D1"]
    H["Public Storefront API"]
    I["React Storefront"]

    A --> B
    B --> C
    C --> D
    D --> E
    E --> F
    F --> G
    G --> H
    H --> I

    F -. "Failure / Retry" .-> E
```

### Synchronization capabilities

- Convex-first writes.
- Asynchronous replication.
- Idempotent synchronization.
- Bounded retry attempts.
- Failed-job tracking.
- Authorized administrative retries.
- Paginated initial backfill.
- Safe repeatable backfills.
- Product, category, and workspace synchronization.
- Deletion propagation.

### Intelligent storefront fallback

The frontend attempts to retrieve public catalog information from Cloudflare Pages Functions.

If the D1 API fails or returns invalid data, the application falls back to Convex.

```mermaid
flowchart TD

    START["Customer Opens Storefront"]
    REQUEST["Request Public Catalog"]
    D1["Cloudflare Pages API"]
    VALID{"Valid API Response?"}
    DATA["Render D1 Catalog"]
    CONVEX["Fetch from Convex"]
    FALLBACK["Render Convex Catalog"]

    START --> REQUEST
    REQUEST --> D1
    D1 --> VALID

    VALID -->|YES| DATA
    VALID -->|NO| CONVEX

    CONVEX --> FALLBACK
```

An important distinction: a valid empty catalog is treated as a successful response, not an API failure.

### Data ownership

```text
                    CONVEX
               AUTHORITATIVE DATA
                       |
                       |
                ONE-WAY SYNC
                       |
                       ▼
                CLOUDFLARE D1
                PUBLIC CATALOG
                       |
                       ▼
                 STOREFRONT API
                       |
                       ▼
                 REACT FRONTEND
```

**Important:** Replication is one-way. D1 is not a backup, and direct D1 modifications must never become a source of truth.

Product image binaries remain in Convex Storage. D1 stores image URLs or references only.

---

# 🏬 03. MULTI-TENANT WORKSPACE ARCHITECTURE

E-Commerce Luxe supports multiple independent storefronts operating under one centralized platform.

Each approved workspace receives its own storefront identity and administration environment.

### Workspace architecture

```mermaid
flowchart TB

    PLATFORM["E-COMMERCE LUXE PLATFORM"]

    PLATFORM --> DEFAULT["PD STORES<br/>Default Storefront"]
    PLATFORM --> W1["WORKSPACE A"]
    PLATFORM --> W2["WORKSPACE B"]
    PLATFORM --> W3["WORKSPACE C"]

    W1 --> A1["Products & Categories"]
    W1 --> A2["Workspace Admin"]
    W1 --> A3["Staff Management"]

    W2 --> B1["Products & Categories"]
    W2 --> B2["Workspace Admin"]
    W2 --> B3["Staff Management"]

    W3 --> C1["Products & Categories"]
    W3 --> C2["Workspace Admin"]
    W3 --> C3["Staff Management"]
```

### Workspace capabilities

| Feature | Description |
|:---|:---|
| Workspace requests | Users can request their own storefront |
| Approval workflow | Platform administrators review requests |
| Independent storefronts | Each workspace has its own storefront |
| Workspace administration | Dedicated admin panel |
| Team management | Invite and manage staff |
| Workspace isolation | Tenant-scoped application data |
| Workspace suspension | Administrators can suspend storefronts |
| Archiving | Preserve workspace data while archiving |
| Restoration | Restore archived workspaces |
| Ownership transfer | Transfer ownership to existing team members |
| Audit history | Track important workspace management actions |

### Storefront routing

```text
/
│
├── /admin
│
├── /workspaces
│
├── /platform-admin
│
├── /store/:workspaceSlug
│   │
│   └── /admin
│
└── /workspace-invite/:token
```

Each workspace operates independently while sharing the underlying platform infrastructure.

---

# 🛍️ 04. STOREFRONT FEATURES

The customer-facing shopping experience is built around a modern and responsive storefront.

| Feature | Functionality |
|:---|:---|
| Product catalog | Browse available products |
| Product categories | Organized product discovery |
| Product details | Detailed product information |
| Product images | Multiple product images |
| Product variants | Sizes and colors |
| Featured products | Highlight selected products |
| Trending products | Showcase trending products |
| New arrivals | Display recently added products |
| Product search | Search product listings |
| Related products | Discover similar products |
| Shopping cart | Add and manage cart items |
| Wishlist | Save favorite products |
| Reviews | Customer product reviews |
| Coupons | Discount management |
| Referrals | Referral functionality |
| Newsletter | Subscription management |

---

# 💳 05. PAYMENT INFRASTRUCTURE

The platform includes payment integration code for multiple payment providers.

```mermaid
flowchart TD

    CUSTOMER["Customer Checkout"]
    ORDER["Convex Order Creation"]
    PAYMENT["Payment Processing"]

    CUSTOMER --> ORDER
    ORDER --> PAYMENT

    PAYMENT --> MPESA["M-Pesa"]
    PAYMENT --> PAYSTACK["Paystack"]
    PAYMENT --> STRIPE["Stripe"]
    PAYMENT --> COD["Cash on Delivery"]

    MPESA --> STATUS["Payment Status"]
    PAYSTACK --> STATUS
    STRIPE --> STATUS
    COD --> STATUS

    STATUS --> DATABASE["Convex Order Records"]
```

### Supported payment methods

| Provider | Payment Method |
|:---|:---|
| M-Pesa | Mobile money |
| Paystack | Online payment |
| Stripe | Card and online payments |
| Cash on Delivery | Offline payment |

Payment credentials belong in backend-only environment configuration, never in frontend variables.

---

# 🔐 06. AUTHENTICATION & SECURITY

Authentication and application authorization are handled independently from the public catalog read layer.

### Security architecture

- Hercules-powered OpenID Connect authentication.
- Protected administrative routes.
- Workspace membership and role validation.
- Platform administration permissions.
- Email-bound workspace invitations.
- Tenant-scoped database operations.
- Server-side D1 access through Pages Functions.
- Protected internal synchronization endpoint.
- Environment-based secret management.
- Validated public API responses.

### Tenant isolation

Every public catalog database operation must be scoped to an explicit tenant key.

The default storefront uses its own distinct tenant key.

```text
TENANT A ──► TENANT A CATALOG
TENANT B ──► TENANT B CATALOG
TENANT C ──► TENANT C CATALOG
DEFAULT ───► DEFAULT CATALOG
```

No storefront should be able to retrieve another tenant's catalog through the public API.

### Database security principle

```text
BROWSER
   |
   ▼
PAGES FUNCTIONS
   |
   ▼
SERVER-SIDE D1 BINDING
   |
   ▼
CLOUDFLARE D1
```

The browser never connects directly to D1 or receives database credentials.

---

# ⚡ 07. PERFORMANCE & RESILIENCE

The platform uses several architectural techniques to improve responsiveness and reliability.

| Technique | Purpose |
|:---|:---|
| D1 read replica | Accelerate public catalog reads |
| React Query | Cache and manage asynchronous requests |
| Pagination | Limit catalog response sizes |
| Convex fallback | Preserve catalog availability during D1 failures |
| Asynchronous synchronization | Keep public catalog replication outside the customer request path |
| Idempotent jobs | Prevent duplicate synchronization effects |
| Bounded retries | Control repeated synchronization failures |
| Tenant indexing | Support scoped database queries |

### Failure behavior

| Failure | Expected behavior |
|:---|:---|
| D1 unavailable | Public catalog falls back to Convex |
| Invalid D1 response | Frontend falls back to Convex |
| Convex unavailable | Existing D1 public catalog reads may continue |
| Synchronization failure | Job is tracked and retried |
| Failed synchronization | Authorized administrator can retry |
| D1 data loss | Rebuild D1 through Convex backfill |

Convex remains necessary for authentication, application writes, and private or realtime operations.

**D1 is a read replica, not an authoritative backup.**

---

# 🧰 08. TECHNOLOGY STACK

<div align="center">

| Layer | Technology |
|:---|:---|
| Frontend | React 19 |
| Language | TypeScript |
| Bundler | Vite 7 |
| UI Components | Radix UI |
| Styling | Tailwind CSS 4 |
| Animations | Motion |
| Routing | React Router |
| Data Fetching | TanStack React Query |
| Authentication | Hercules / OIDC |
| Backend | Convex |
| Primary Database | Convex Database |
| Read Replica | Cloudflare D1 |
| Serverless API | Cloudflare Pages Functions |
| Media Storage | Convex Storage |
| Payments | M-Pesa, Paystack, Stripe |
| Containerization | Docker |
| Web Server | Nginx |
| Deployment | Cloudflare Pages |
| Version Control | Git & GitHub |

</div>

---

# 📂 09. PROJECT STRUCTURE

```text
E_commerce_Luxe/
│
├── convex/
│   ├── schema.ts
│   ├── products.ts
│   ├── categories.ts
│   ├── workspaces.ts
│   ├── workspaceAccess.ts
│   ├── adminAccess.ts
│   ├── storefrontSync.ts
│   │
│   └── _generated/
│
├── functions/
│   ├── _shared/
│   │   └── d1.ts
│   │
│   └── api/
│       ├── storefront/
│       │   ├── products/
│       │   ├── categories/
│       │   └── ...
│       │
│       └── internal/
│           └── storefront-sync.ts
│
├── migrations/
│   └── D1 database migrations
│
├── src/
│   ├── components/
│   ├── hooks/
│   │   └── use-storefront-data.ts
│   ├── pages/
│   ├── layouts/
│   ├── lib/
│   └── ...
│
├── public/
│
├── Dockerfile
├── docker-compose.yml
├── nginx.conf
├── wrangler.jsonc
│
├── package.json
├── package-lock.json
├── tsconfig.json
├── vite.config.ts
│
└── README.md
```

---

# 🚀 10. LOCAL DEVELOPMENT

### Prerequisites

- Node.js
- npm
- Git
- Docker Desktop (optional)
- Convex project configuration
- Hercules authentication configuration

### Clone the repository

```bash
git clone https://github.com/Andydennyz/E_commerce_Luxe.git

cd E_commerce_Luxe
```

### Install dependencies

```bash
npm ci
```

### Configure environment variables

Create `.env.local`:

```dotenv
VITE_HERCULES_WEBSITE_ID=
VITE_HERCULES_OIDC_AUTHORITY=
VITE_HERCULES_OIDC_CLIENT_ID=

VITE_CONVEX_URL=
VITE_CONVEX_SITE_URL=
```

Never place private credentials in `VITE_*` variables.

### Start development server

```bash
npm run dev
```

Open:

```text
http://localhost:5173
```

### Production build

```bash
npm run build
```

---

# ☁️ 11. CLOUDFLARE D1 CONFIGURATION

The Cloudflare D1 database provides the public storefront catalog.

### Step 1 — Create the D1 database

```bash
npx wrangler d1 create e-commerce-luxe-storefront
```

### Step 2 — Configure wrangler.jsonc

Update the D1 database binding and database ID.

```jsonc
{
  "name": "e-commerce-luxe",
  "pages_build_output_dir": "./dist",
  "compatibility_date": "2026-12-21",

  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "e-commerce-luxe-storefront",
      "database_id": "YOUR_DATABASE_ID",
      "migrations_dir": "./migrations"
    }
  ]
}
```

### Step 3 — Apply database migrations

```bash
npx wrangler d1 migrations apply e-commerce-luxe-storefront --remote
```

### Step 4 — Configure synchronization secrets

Configure the following backend-only settings:

| Variable | Location |
|:---|:---|
| `STOREFRONT_D1_SYNC_SECRET` | Cloudflare Pages secret and Convex environment |
| `STOREFRONT_D1_SYNC_URL` | Convex environment |

The synchronization URL should point to:

```text
https://YOUR_PAGES_DOMAIN/api/internal/storefront-sync
```

The secret must be generated securely and must never be committed to GitHub.

### Step 5 — Deploy

```bash
npm run build

npx wrangler pages deploy dist --project-name YOUR_PAGES_PROJECT
```

### Step 6 — Initialize the catalog

Open:

```text
/platform-admin
```

Use the **Backfill Catalog** action to populate D1 from Convex.

Failed synchronization jobs can be retried through the administrative interface.

### Local D1 migrations

```bash
npx wrangler d1 migrations apply e-commerce-luxe-storefront --local
```

**Note:** Running `npm run dev` alone starts Vite, not Cloudflare Pages Functions. Public storefront requests use the Convex fallback in that environment.

---

# 🐳 12. DOCKER DEPLOYMENT

E-Commerce Luxe includes a multi-stage Docker configuration for portable production deployment.

### Build and run

Create `.env.docker` with the required public frontend configuration.

```bash
docker compose --env-file .env.docker up -d --build
```

### Access application

```text
http://localhost:8080
```

### Container management

Check status:

```bash
docker compose ps
```

View logs:

```bash
docker compose logs -f ecommerce-luxe
```

Stop containers:

```bash
docker compose down
```

The Docker deployment serves the compiled frontend through Nginx. Convex and Cloudflare D1 remain independently hosted services.

---

# 🔄 13. BACKUP & RECOVERY STRATEGY

The database architecture distinguishes between replication and backup.

| System | Recovery Strategy |
|:---|:---|
| Convex | Authoritative data backup and recovery plan |
| Cloudflare D1 | Rebuild from Convex |
| Product images | Existing object-storage retention and recovery |
| Synchronization jobs | Retry failed jobs |
| Public catalog | Paginated initial backfill |

### D1 recovery workflow

```mermaid
flowchart TD

    A["D1 Data Loss / Corruption"]
    B["Preserve Convex Authoritative Data"]
    C["Recreate or Restore D1 Schema"]
    D["Start Authorized Backfill"]
    E["Paginated Convex Export"]
    F["Tenant-Scoped D1 Upserts"]
    G["Validate Catalog Records"]
    H["Resume Normal Replication"]

    A --> B
    B --> C
    C --> D
    D --> E
    E --> F
    F --> G
    G --> H
```

D1 recovery does not replace a separate backup strategy for Convex.

---

# 🧪 14. DEVELOPMENT & VERIFICATION

Available project scripts:

```bash
npm run dev
npm run build
npm run lint
npm run prettier-check
```

Important areas for automated verification:

- Tenant isolation.
- Catalog pagination.
- Synchronization idempotency.
- Synchronization retry behavior.
- Initial catalog backfill.
- D1 API response validation.
- Convex fallback behavior.
- Authentication and authorization.
- Payment workflow validation.

---

# 🗺️ 15. ARCHITECTURAL DESIGN PRINCIPLES

E-Commerce Luxe follows several important engineering principles:

| Principle | Implementation |
|:---|:---|
| Single source of truth | Convex |
| Read optimization | Cloudflare D1 |
| One-way replication | Convex → D1 |
| Tenant isolation | Explicit tenant keys |
| Fault tolerance | Convex storefront fallback |
| Data integrity | Idempotent synchronization |
| Security | Server-side D1 access |
| Scalability | Independent workspaces |
| Maintainability | Modular frontend and backend |
| Recoverability | Rebuildable D1 catalog |

---

# 🔮 16. FUTURE DEVELOPMENT

Potential areas for continued expansion:

- Advanced storefront analytics.
- Centralized platform observability.
- Automated synchronization monitoring.
- Advanced inventory management.
- Enhanced order tracking.
- Intelligent product recommendations.
- Advanced search infrastructure.
- Automated deployment pipelines.
- Multi-region storefront optimization.
- Enhanced tenant billing and subscription management.

---

# 👨‍💻 DEVELOPER

<div align="center">

### BUILT BY ANDYDENNYZ

**Engineering modern commerce infrastructure, one system at a time.**

[![GitHub](https://img.shields.io/badge/GitHub-Andydennyz-181717?style=for-the-badge&logo=github)](https://github.com/Andydennyz)

[![Repository](https://img.shields.io/badge/PROJECT-E--COMMERCE--LUXE-blue?style=for-the-badge&logo=github)](https://github.com/Andydennyz/E_commerce_Luxe)

<br/>

**E-COMMERCE LUXE**

*Modern Commerce. Intelligent Architecture. Limitless Possibilities.*

</div>





## 🌐 Live Website

**Live application:** https://e-commerce-luxe.pages.dev/

The application is deployed using Cloudflare Pages, with backend services powered by Convex and authentication configured through Hercules.

< HEAD
## Store workspaces

PD STORES remains the storefront at the root URL, with its existing data and `/admin` panel preserved. Signed-in users can request a named workspace at `/workspaces`; the separate platform-owner console at `/platform-admin` reviews requests and manages client workspace status. Access to that console is restricted to `andywesonga@gmail.com` and `khaliddina688@gmail.com`, who also have admin access to PD STORES. `rikashii069@gmail.com` is an admin of PD STORES only, not a platform admin. The console also captures recent signed-in browser exceptions, unhandled promise rejections, and React render errors for review; Convex server logs remain available from the deployment dashboard. Owners can archive and restore client workspaces without removing their data, rename them, transfer ownership to an existing team member, and view team details and management history. PD STORES is protected from these client-workspace actions. Approved storefronts use `/store/<workspace-slug>`, and each workspace admin panel is at `/store/<workspace-slug>/admin`. Workspace admins manage staff from the Team tab; staff join through email-bound links at `/workspace-invite/<token>` and can manage catalog and content only.

## Expanding the ESLint configuration
=======
## 📸 Overview
>>>>>>> 15b4c4ea4d36a5188c3b79f9ded1591191f5f170

E-Commerce Luxe brings together a modern web interface, authentication, shopping cart functionality, and backend integrations in one application.

The project is also configured for containerized deployment, allowing the production frontend to run inside Docker using Nginx.

## 🚀 Features

- **Modern frontend** — React and TypeScript with Vite for a fast development experience.
- **Authentication** — Hercules-powered OpenID Connect authentication.
- **Shopping cart** — Cart functionality integrated with the application.
- **Backend integration** — Convex for backend functions and application data.
- **Payment integrations** — M-Pesa and Paystack integration code for payment workflows.
- **Containerized deployment** — Multi-stage Docker build using Node.js and Nginx.
- **Docker Compose** — Simplified application builds and container lifecycle management.
- **Production web server** — Nginx serves the compiled frontend with SPA routing support.
- **Environment-based configuration** — Configuration separated from tracked source files.
- **Cloud deployment** — Hosted frontend with HTTPS through Cloudflare Pages.

## 🛠️ Technology Stack

| Technology | Purpose |
|---|---|
| React | Frontend user interface |
| TypeScript | Type-safe application development |
| Vite | Development server and production bundler |
| Convex | Backend functions and application data |
| Hercules / OIDC | Authentication |
| M-Pesa | Payment integration |
| Paystack | Payment integration |
| Docker | Application containerization |
| Docker Compose | Container orchestration |
| Nginx | Production frontend web server |
| Cloudflare Pages | Frontend hosting |
| Git & GitHub | Version control and collaboration |

## 🏗️ Architecture

```text
                       Customer
                          |
                          v
                   React Application
                    (TypeScript)
                          |
                          v
                   Nginx / HTTPS
                          |
              +-----------+-----------+
              |                       |
              v                       v
       Hercules / OIDC            Convex Backend
        Authentication                 |
                                       v
                              Backend Functions
                                       |
                              +--------+--------+
                              |                 |
                              v                 v
                            M-Pesa           Paystack
```

The frontend is built into static production assets and served by Nginx when running in Docker. Convex handles backend functionality independently of the frontend container.

## 💻 Getting Started

### Prerequisites

Install the following tools before running the project locally:

- [Node.js](https://nodejs.org/)
- [npm](https://www.npmjs.com/)
- [Git](https://git-scm.com/)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) — for containerized execution
- Access to the required Hercules and Convex configurations

### 1. Clone the repository

```bash
git clone https://github.com/Andydennyz/E_commerce_Luxe.git
```

Navigate into the project directory:

```bash
cd E_commerce_Luxe
```

### 2. Install dependencies

```bash
npm ci
```

### 3. Configure environment variables

Create a local environment file named `.env.local` in the project root.

Configure the public frontend settings required by the application:

```dotenv
VITE_HERCULES_WEBSITE_ID=
VITE_HERCULES_OIDC_AUTHORITY=
VITE_HERCULES_OIDC_CLIENT_ID=

VITE_CONVEX_URL=
VITE_CONVEX_SITE_URL=
```

Fill these values using your own Hercules and Convex project configuration.

**Important:** `VITE_*` values are bundled into the frontend and must not contain private API keys, payment secrets, or credentials.

Configure backend-only payment secrets in the appropriate Convex deployment environment. Do not commit secret values to GitHub.

### 4. Start the development server

```bash
npm run dev
```

Open the local development URL printed by Vite, typically:

```text
http://localhost:5173
```

### 5. Build for production

```bash
npm run build
```

Vite generates the production frontend assets in the `dist/` directory.

## 🐳 Running with Docker

E-Commerce Luxe includes a multi-stage Dockerfile and Docker Compose configuration for running the production frontend with Nginx.

### Prerequisites

Make sure Docker Desktop is running.

### 1. Configure Docker environment variables

Create a local `.env.docker` file containing the five public frontend variables listed in the Docker Compose configuration.

Use the same configuration values as your local environment. Keep `.env.docker` out of version control.

### 2. Build and start the application

From the project root, run:

```bash
docker compose --env-file .env.docker up -d --build
```

This command builds the frontend, creates the Docker image, and starts the container in the background.

### 3. Open the application

Visit:

**http://localhost:8080**

### 4. Check container status

```bash
docker compose ps
```

### 5. View application container logs

```bash
docker compose logs -f ecommerce-luxe
```

### 6. Stop the application

```bash
docker compose down
```

To start it again without rebuilding:

```bash
docker compose --env-file .env.docker up -d
```

The Docker image contains the compiled frontend and Nginx server. Convex remains a separate backend service.

## 🔐 Security Practices

Security and configuration management are important parts of this project.

- Environment files such as `.env.local` and `.env.docker` should remain untracked.
- Never commit API secrets, private keys, payment credentials, or production tokens.
- Never expose backend secrets through `VITE_*` variables.
- Store M-Pesa and Paystack credentials in the server-side environment used by the relevant backend functions.
- Keep `.gitignore` and `.dockerignore` configured to exclude sensitive files from Git and Docker build contexts.
- Configure authentication callback URLs and allowed origins for each deployment environment.
- Rotate credentials immediately if they are accidentally exposed.

## ☁️ Deployment

The frontend is deployed to Cloudflare Pages, while Docker provides a portable way to run the production frontend on another machine or server.

For a separate Docker host, configure the required public frontend variables and run the Compose command above.

Before deploying to a new production domain:

1. Configure the domain and HTTPS.
2. Update Hercules authentication callback URLs and allowed origins.
3. Verify the production Convex deployment and backend environment variables.
4. Test authentication, cart operations, and payment workflows.
5. Confirm that private credentials are not included in the frontend bundle or container build arguments.

### Cloudflare D1 public storefront catalog

Cloudflare D1 is a tenant-scoped read replica for public workspaces, categories, and products. Convex remains the source of truth and continues to own authentication, carts, favorites, reviews, orders, and other private or realtime data. The D1 migration creates the schema only; the platform-admin console queues the initial catalog backfill.

1. Create a D1 database and copy its ID into `wrangler.jsonc` in place of `REPLACE_WITH_DATABASE_ID`:

   ```powershell
   npx wrangler d1 create e-commerce-luxe-storefront
   ```

2. Apply the schema to the remote database:

   ```powershell
   npx wrangler d1 migrations apply e-commerce-luxe-storefront --remote
   ```

3. Configure the Pages project secret `STOREFRONT_D1_SYNC_SECRET` with a newly generated random value. Set the same value in the Convex deployment, and set `STOREFRONT_D1_SYNC_URL` there to the deployed Pages URL ending in `/api/internal/storefront-sync`. Do not add either value to frontend environment variables or commit them.

4. Build and deploy the site with Pages, then open `/platform-admin`. Use **Backfill catalog** to queue the initial sync; failed jobs can be retried from the same panel. The operation is safe to repeat.

   ```powershell
   npm run build
   npx wrangler pages deploy dist --project-name YOUR_PAGES_PROJECT
   ```

5. For local D1 schema work, use the local migration target:

   ```powershell
   npx wrangler d1 migrations apply e-commerce-luxe-storefront --local
   ```

   `npm run dev` alone does not run Pages Functions, so public reads use the existing Convex fallback there.

## 📁 Project Structure

```text
E_commerce_Luxe/
├── convex/              # Backend functions and integrations
├── src/                 # React application source
├── public/              # Public static assets, if present
├── dist/                # Production build output
├── .dockerignore        # Files excluded from Docker build context
├── .gitignore           # Files excluded from Git
├── .env.local           # Local configuration (not committed)
├── .env.docker          # Docker configuration (not committed)
├── Dockerfile           # Multi-stage production build
├── docker-compose.yml   # Container configuration
├── nginx.conf           # Nginx server configuration
├── package.json         # Dependencies and scripts
├── package-lock.json    # Locked npm dependency tree
└── README.md            # Project documentation
```

The `dist/` directory is generated by the production build and should not be committed.

## 🧪 Testing and Verification

After making changes, verify the application before deployment.

```bash
npm run build
```

For Docker:

```bash
docker compose --env-file .env.docker up -d --build
docker compose ps
```

Then open `http://localhost:8080` and test authentication, cart functionality, and any payment flows affected by the changes.

## 🗺️ Future Improvements

Potential areas for further development include:

- Automated frontend and backend testing
- CI/CD pipelines for validated deployments
- Improved product search, filtering, and sorting
- Order history and order tracking
- Expanded payment status handling and webhook validation
- Monitoring, structured logging, and error reporting
- Accessibility and performance improvements
- Automated container image publishing

## 🤝 Contributing

Contributions, suggestions, and bug reports are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Make your changes.
4. Test the changes locally.
5. Submit a pull request describing the improvements.

## 📄 License

No license has been specified here. Unless a license file is added to the repository, the project should not be assumed to permit unrestricted reuse, modification, or redistribution.

## 👨‍💻 Developer

**Andydennyz**

GitHub: [@Andydennyz](https://github.com/Andydennyz)

Project repository: [E_commerce_Luxe](https://github.com/Andydennyz/E_commerce_Luxe)

---

*Built with a focus on modern web development, secure configuration, and reproducible deployment.*
