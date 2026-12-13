# MONABAH CMS

This is a separate admin application backed by Neon PostgreSQL and Vercel Blob. Its read-only public catalog API serves active bag products and published product images to integrations; the storefront reads the catalog and order status/items directly from the same Neon database. Hoodie products, administrator APIs, drafts, inventory counts, and customer order details remain private. The CMS creates its tables on first database access and seeds the six sample bags only when the products table is empty.

## Run locally

Requires Node.js 24 or later.

```powershell
cd cms
npm install
Copy-Item .env.example .env.local
```

Edit `.env.local` and set a unique `CMS_ADMIN_PASSWORD` (at least 16 characters), `CMS_SESSION_SECRET` (at least 32 random characters), your Neon `DATABASE_URL`, and your Vercel Blob `BLOB_READ_WRITE_TOKEN`. Start the CMS:

```powershell
npm run dev
```

Open `http://localhost:3001`. On an empty database, the first run seeds six MONABAH bags at PKR 2,000 each with one unit in stock. Product uploads are stored as public Vercel Blob images, and their returned URLs are saved with the product in PostgreSQL. Configure the storefront's `DATABASE_URL` to use this same Neon database; the storefront reads active catalog changes directly on each request. Hoodies remain marked “Coming soon” on the storefront. Customer checkouts create orders here, reserve inventory, and can be tracked from the private receipt link.

If the storefront is running locally, set `DATABASE_URL` in the repository-root `.env.local` to the same Neon connection string used by this CMS and restart the storefront.

Storefront checkouts and CMS orders share the `orders` and `order_items` tables. Both apps read `DATABASE_URL` from their local `.env.local` files or the deployment environment. The CMS schema initializer and checkout route idempotently add structured delivery fields, `total_cents`, and canonical item fields (`product_slug`, `name`, `variant`, `price_cents`) while retaining legacy CMS columns for compatibility. Existing rows are backfilled where possible; no manual SQL migration is required.

## Bulk product import

From **Products**, download the CSV template or upload a CSV with WooCommerce-style columns: `Name`, `SKU`, `Category` (or `Categories`), `Regular price`, `Stock` (or `Stock quantity`), and `Images`. `Slug`, `Description` (or `Short description`), and `Status` (or `Published`) are optional. Prices are in PKR; categories must be `Bags` or `Hoodies`. Use a CMS product path or an existing Vercel Blob URL for images. When a SKU already exists, that product is updated; otherwise it is created. The import validates the whole file before saving, so invalid rows prevent all changes. CSVs may contain up to 500 products and be no larger than 5 MB.

## Local checks

```powershell
npm run lint
npm run typecheck
npm run build
```

## Deployment notes

Deploy this project separately from the storefront and configure `DATABASE_URL`, `BLOB_READ_WRITE_TOKEN`, `CMS_ADMIN_PASSWORD`, and `CMS_SESSION_SECRET` in the hosting provider's environment settings. Configure the storefront's `DATABASE_URL` to the same Neon database. Keep administrator routes behind HTTPS and the configured password; only active product details and images are publicly served. No local database or persistent filesystem is required.
