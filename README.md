# MONABAH CMS

This is a separate admin application with its own SQLite database and image storage. Its read-only public catalog API serves active bag products and published product images to the storefront; hoodie products, administrator APIs, drafts, inventory counts, and orders remain private.

## Run locally

Requires Node.js 24 or later.

```powershell
cd cms
npm install
Copy-Item .env.example .env.local
```

Edit `.env.local` and set a unique `CMS_ADMIN_PASSWORD` (at least 16 characters) and `CMS_SESSION_SECRET` (at least 32 random characters). Start the CMS:

```powershell
npm run dev
```

Open `http://localhost:3001`. The first run seeds six MONABAH bags at PKR 2,000 each with one unit in stock. Point the storefront's `CMS_API_URL` at this CMS origin; the storefront then reads active bag catalog changes directly on each request. Hoodies remain marked “Coming soon” on the storefront. Orders are still entered manually, and the storefront's email checkout does not create CMS orders.

If the storefront is running locally, set `CMS_API_URL` in the repository-root `.env.local` to this CMS origin and restart the storefront. If the CMS is using a different port, use that origin instead.

## Local checks

```powershell
npm run lint
npm run typecheck
npm run build
```

## Deployment notes

Deploy this project separately from the storefront on persistent Node.js hosting. Persist the `storage/` directory; it contains the SQLite database and uploaded product images. Set the storefront's server-side `CMS_API_URL` to this CMS origin so the storefront can reach its public catalog API. Keep administrator routes behind HTTPS and the configured password; only active product details and images are publicly served. Do not deploy this local SQLite setup to an ephemeral/serverless filesystem. Store CMS secrets and the storefront API URL in the hosting provider's environment settings, not in source control.
