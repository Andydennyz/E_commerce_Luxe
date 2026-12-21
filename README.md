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

## 🌐 Live Demo

**Live application:** https://e-commerce-luxe.pages.dev/

The application is deployed using Cloudflare Pages, with backend services powered by Convex and authentication configured through Hercules.

<<<<<<< HEAD
## Store workspaces

PD STORES remains the storefront at the root URL, with its existing data and `/admin` panel preserved. Signed-in users can request a named workspace at `/workspaces`; the separate platform-owner console at `/platform-admin` reviews requests and manages client workspace status. Access to that console is restricted to `andywesonga@gmail.com` and `khaliddina688@gmail.com`. Owners can archive and restore client workspaces without removing their data, rename them, transfer ownership to an existing team member, and view team details and management history. PD STORES is protected from these client-workspace actions. Approved storefronts use `/store/<workspace-slug>`, and each workspace admin panel is at `/store/<workspace-slug>/admin`. Workspace admins manage staff from the Team tab; staff join through email-bound links at `/workspace-invite/<token>` and can manage catalog and content only.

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
