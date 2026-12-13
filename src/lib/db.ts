import { randomUUID } from "node:crypto";
import { Pool, type PoolClient } from "@neondatabase/serverless";
import { HttpError } from "@/lib/errors";
import { blobFilename } from "@/lib/blob";
import type {
  DashboardData,
  InventoryMovement,
  OrderDetail,
  OrderItem,
  OrderStatus,
  OrderSummary,
  PaymentMethod,
  Product,
  ProductCategory,
  ProductStatus,
} from "@/lib/types";

type DbRow = Record<string, unknown>;

type CmsGlobal = typeof globalThis & {
  monabahCmsSchemaReady?: Promise<void>;
};

const globalForCms = globalThis as CmsGlobal;
const orderStatuses: OrderStatus[] = ["processing", "shipped", "delivered", "cancelled"];

function databaseUrl() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not configured for the MONABAH CMS.");
  return url;
}

async function seedProducts(client: PoolClient) {
  const products = [
    ["MON-BAG-001", "amara-bow-tote", "The Amara Bow Tote", "Bags", "A softly structured ivory bag with a sculpted top handle, a sweet bow detail, and a playful hanging charm.", 200000, 1, "/products/mb-1.webp"],
    ["MON-BAG-002", "noir-check-satchel", "The Noir Check Satchel", "Bags", "A compact, structured bag with a bold black-and-cream check pattern and polished gold-tone accents.", 200000, 1, "/products/mb-2.webp"],
    ["MON-BAG-003", "pastel-arc-bag", "The Pastel Arc Bag", "Bags", "A playful mini-bag silhouette shown in blush, lilac, and warm beige, finished with rounded handles and polished hardware.", 200000, 1, "/products/mb-3.webp"],
    ["MON-BAG-004", "colette-bow-bag", "The Colette Bow Bag", "Bags", "A graceful, structured top-handle bag with a sculpted bow detail, shown in versatile neutral and rich berry tones.", 200000, 1, "/products/mb-4.webp"],
    ["MON-BAG-005", "ribbon-hobo-bag", "The Ribbon Hobo Bag", "Bags", "A relaxed, gently curved shoulder bag with a signature ribbon accent and polished hardware, shown in classic and statement colors.", 200000, 1, "/products/mb-5.webp"],
    ["MON-BAG-006", "quilted-charm-bag", "The Quilted Charm Bag", "Bags", "A structured blue quilted bag with top handles, a long shoulder strap, and a playful plush charm.", 200000, 1, "/products/mb-6.webp"],
  ] as const;
  const timestamp = new Date().toISOString();
  const rows = products.map(([sku, slug, name, category, description, price, stock, imageUrl]) => [
    randomUUID(),
    sku,
    slug,
    name,
    category,
    description,
    Number(price),
    Number(stock),
    imageUrl,
    "active",
    timestamp,
    timestamp,
  ]);
  const placeholders = rows.map((_, rowIndex) => {
    const offset = rowIndex * 12;
    return `(${Array.from({ length: 12 }, (_value, columnIndex) => {
      const parameter = `$${offset + columnIndex + 1}`;
      if (columnIndex === 6) return `${parameter}::bigint`;
      if (columnIndex === 7) return `${parameter}::integer`;
      return parameter;
    }).join(", ")})`;
  }).join(", ");

  await client.query(`
    INSERT INTO products
      (id, sku, slug, name, category, description, price_cents, stock, image_url, status, created_at, updated_at)
    SELECT seed.*
    FROM (VALUES ${placeholders}) AS seed
      (id, sku, slug, name, category, description, price_cents, stock, image_url, status, created_at, updated_at)
    WHERE NOT EXISTS (SELECT 1 FROM products)
    ON CONFLICT (sku) DO NOTHING
  `, rows.flat());
}

async function initializeSchema(client: PoolClient) {
  await client.query("BEGIN");
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS products (
        id TEXT PRIMARY KEY,
        sku TEXT NOT NULL UNIQUE,
        slug TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        category TEXT NOT NULL CHECK (category IN ('Bags', 'Hoodies')),
        description TEXT NOT NULL,
        price_cents BIGINT NOT NULL CHECK (price_cents >= 0),
        stock INTEGER NOT NULL CHECK (stock >= 0),
        image_url TEXT NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('active', 'draft')),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    `);
    await client.query(`
      CREATE TABLE IF NOT EXISTS orders (
        id TEXT PRIMARY KEY,
        customer_name TEXT NOT NULL,
        full_name TEXT,
        email TEXT NOT NULL,
        phone TEXT NOT NULL,
        shipping_address TEXT NOT NULL,
        street_address TEXT,
        city TEXT,
        postal_code TEXT,
        status TEXT NOT NULL CHECK (status IN ('processing', 'shipped', 'delivered', 'cancelled')),
        subtotal_cents BIGINT NOT NULL CHECK (subtotal_cents >= 0),
        total_cents BIGINT CHECK (total_cents >= 0),
        payment_method TEXT NOT NULL DEFAULT 'cash_on_delivery' CHECK (payment_method IN ('cash_on_delivery', 'bank_transfer', 'easypaisa')),
        tracking_token_hash TEXT UNIQUE,
        tracking_number TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        shipped_at TEXT,
        delivered_at TEXT
      )
    `);
    await client.query(`
      ALTER TABLE orders
      ADD COLUMN IF NOT EXISTS payment_method TEXT NOT NULL DEFAULT 'cash_on_delivery'
      CHECK (payment_method IN ('cash_on_delivery', 'bank_transfer', 'easypaisa'))
    `);
    await client.query("ALTER TABLE orders ADD COLUMN IF NOT EXISTS full_name TEXT");
    await client.query("ALTER TABLE orders ADD COLUMN IF NOT EXISTS street_address TEXT");
    await client.query("ALTER TABLE orders ADD COLUMN IF NOT EXISTS city TEXT");
    await client.query("ALTER TABLE orders ADD COLUMN IF NOT EXISTS postal_code TEXT");
    await client.query("ALTER TABLE orders ADD COLUMN IF NOT EXISTS total_cents BIGINT");
    await client.query(`
      UPDATE orders
      SET full_name = COALESCE(NULLIF(full_name, ''), customer_name),
          street_address = COALESCE(NULLIF(street_address, ''), shipping_address),
          total_cents = COALESCE(total_cents, subtotal_cents)
      WHERE full_name IS NULL OR street_address IS NULL OR total_cents IS NULL
    `);
    await client.query("ALTER TABLE orders ADD COLUMN IF NOT EXISTS tracking_token_hash TEXT");
    await client.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS orders_tracking_token_hash
      ON orders(tracking_token_hash)
      WHERE tracking_token_hash IS NOT NULL
    `);
    await client.query(`
      CREATE TABLE IF NOT EXISTS order_items (
        id TEXT PRIMARY KEY,
        order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
        product_id TEXT REFERENCES products(id) ON DELETE SET NULL,
        product_slug TEXT NOT NULL DEFAULT '',
        product_name TEXT NOT NULL,
        name TEXT NOT NULL DEFAULT '',
        sku TEXT NOT NULL,
        option_label TEXT NOT NULL DEFAULT '',
        variant TEXT NOT NULL DEFAULT '',
        quantity INTEGER NOT NULL CHECK (quantity > 0),
        unit_price_cents BIGINT NOT NULL CHECK (unit_price_cents >= 0),
        price_cents BIGINT CHECK (price_cents >= 0),
        sort_order INTEGER NOT NULL DEFAULT 0
      )
    `);
    await client.query(`
      ALTER TABLE order_items
      ADD COLUMN IF NOT EXISTS sort_order INTEGER NOT NULL DEFAULT 0
    `);
    await client.query(`
      ALTER TABLE order_items
      ADD COLUMN IF NOT EXISTS option_label TEXT NOT NULL DEFAULT ''
    `);
    await client.query("ALTER TABLE order_items ADD COLUMN IF NOT EXISTS product_slug TEXT NOT NULL DEFAULT ''");
    await client.query("ALTER TABLE order_items ADD COLUMN IF NOT EXISTS name TEXT NOT NULL DEFAULT ''");
    await client.query("ALTER TABLE order_items ADD COLUMN IF NOT EXISTS variant TEXT NOT NULL DEFAULT ''");
    await client.query("ALTER TABLE order_items ADD COLUMN IF NOT EXISTS price_cents BIGINT");
    await client.query(`
      UPDATE order_items AS item
      SET product_slug = product.slug
      FROM products AS product
      WHERE item.product_id = product.id AND item.product_slug = ''
    `);
    await client.query(`
      UPDATE order_items
      SET name = COALESCE(NULLIF(name, ''), product_name),
          variant = COALESCE(NULLIF(variant, ''), option_label),
          price_cents = COALESCE(price_cents, unit_price_cents)
      WHERE name = '' OR variant = '' OR price_cents IS NULL
    `);
    await client.query(`
      CREATE TABLE IF NOT EXISTS inventory_movements (
        id TEXT PRIMARY KEY,
        product_id TEXT REFERENCES products(id) ON DELETE SET NULL,
        product_name TEXT NOT NULL,
        adjustment INTEGER NOT NULL,
        reason TEXT NOT NULL,
        created_at TEXT NOT NULL
      )
    `);
    await client.query("CREATE INDEX IF NOT EXISTS orders_status_created_at ON orders(status, created_at)");
    await client.query("CREATE INDEX IF NOT EXISTS movements_created_at ON inventory_movements(created_at)");
    await seedProducts(client);
    await client.query("COMMIT");
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("CMS schema initialization rollback failed:", rollbackError);
    }
    throw error;
  }
}

async function ensureSchema(client: PoolClient) {
  if (!globalForCms.monabahCmsSchemaReady) {
    const ready = initializeSchema(client);
    globalForCms.monabahCmsSchemaReady = ready;
    void ready.catch(() => {
      if (globalForCms.monabahCmsSchemaReady === ready) {
        globalForCms.monabahCmsSchemaReady = undefined;
      }
    });
  }
  await globalForCms.monabahCmsSchemaReady;
}

async function withDatabase<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
  const pool = new Pool({ connectionString: databaseUrl() });
  let client: PoolClient | undefined;
  try {
    client = await pool.connect();
    await ensureSchema(client);
    return await work(client);
  } finally {
    client?.release();
    await pool.end();
  }
}

async function withTransaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
  return withDatabase(async (client) => {
    await client.query("BEGIN");
    let transactionStarted = true;
    try {
      const result = await work(client);
      await client.query("COMMIT");
      transactionStarted = false;
      return result;
    } catch (error) {
      if (transactionStarted) {
        try {
          await client.query("ROLLBACK");
        } catch (rollbackError) {
          console.error("CMS transaction rollback failed:", rollbackError);
        }
      }
      throw error;
    }
  });
}

function text(row: DbRow, key: string) {
  return String(row[key] ?? "");
}

function nullableText(row: DbRow, key: string) {
  const value = row[key];
  return value === null || value === undefined ? null : String(value);
}

function numeric(row: DbRow, key: string) {
  const value = Number(row[key] ?? 0);
  if (!Number.isSafeInteger(value)) throw new Error(`The CMS database returned an invalid ${key} value.`);
  return value;
}

function toProduct(row: DbRow): Product {
  return {
    id: text(row, "id"),
    sku: text(row, "sku"),
    slug: text(row, "slug"),
    name: text(row, "name"),
    category: text(row, "category") as ProductCategory,
    description: text(row, "description"),
    priceCents: numeric(row, "price_cents"),
    stock: numeric(row, "stock"),
    imageUrl: text(row, "image_url"),
    status: text(row, "status") as ProductStatus,
    createdAt: text(row, "created_at"),
    updatedAt: text(row, "updated_at"),
  };
}

function toOrderSummary(row: DbRow): OrderSummary {
  const streetAddress = nullableText(row, "street_address");
  const city = nullableText(row, "city");
  const postalCode = nullableText(row, "postal_code");
  return {
    id: text(row, "id"),
    customerName: text(row, "full_name") || text(row, "customer_name"),
    email: text(row, "email"),
    phone: text(row, "phone"),
    shippingAddress: streetAddress
      ? [streetAddress, city, postalCode].filter(Boolean).join(", ")
      : text(row, "shipping_address"),
    streetAddress: streetAddress ?? text(row, "shipping_address"),
    city,
    postalCode,
    status: text(row, "status") as OrderStatus,
    paymentMethod: text(row, "payment_method") as PaymentMethod,
    subtotalCents: numeric(row, "subtotal_cents"),
    totalCents: row.total_cents === null || row.total_cents === undefined
      ? numeric(row, "subtotal_cents")
      : numeric(row, "total_cents"),
    trackingNumber: nullableText(row, "tracking_number"),
    itemCount: numeric(row, "item_count"),
    createdAt: text(row, "created_at"),
    updatedAt: text(row, "updated_at"),
    shippedAt: nullableText(row, "shipped_at"),
    deliveredAt: nullableText(row, "delivered_at"),
  };
}

function toOrderItem(row: DbRow): OrderItem {
  return {
    id: text(row, "id"),
    productId: nullableText(row, "product_id"),
    productSlug: text(row, "product_slug"),
    productName: text(row, "name") || text(row, "product_name"),
    sku: text(row, "sku"),
    optionLabel: text(row, "variant") || text(row, "option_label"),
    quantity: numeric(row, "quantity"),
    unitPriceCents: row.price_cents === null || row.price_cents === undefined
      ? numeric(row, "unit_price_cents")
      : numeric(row, "price_cents"),
  };
}

async function listProductsFrom(
  client: PoolClient,
  filters: { query?: string; category?: string; status?: string } = {},
) {
  const clauses: string[] = [];
  const values: unknown[] = [];
  if (filters.query) {
    values.push(`%${filters.query}%`);
    const parameter = `$${values.length}`;
    clauses.push(`(name ILIKE ${parameter} OR sku ILIKE ${parameter})`);
  }
  if (filters.category === "Bags" || filters.category === "Hoodies") {
    values.push(filters.category);
    clauses.push(`category = $${values.length}`);
  }
  if (filters.status === "active" || filters.status === "draft") {
    values.push(filters.status);
    clauses.push(`status = $${values.length}`);
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const { rows } = await client.query(
    `SELECT * FROM products ${where} ORDER BY updated_at DESC, name`,
    values,
  );
  return rows.map((row) => toProduct(row));
}

async function getProductFrom(client: PoolClient, id: string, forUpdate = false) {
  const { rows } = await client.query(
    `SELECT * FROM products WHERE id = $1${forUpdate ? " FOR UPDATE" : ""}`,
    [id],
  );
  return rows[0] ? toProduct(rows[0]) : null;
}

async function listOrdersFrom(client: PoolClient, status?: string) {
  const filteredStatus = orderStatuses.includes(status as OrderStatus) ? status : undefined;
  const where = filteredStatus ? "WHERE o.status = $1" : "";
  const { rows } = await client.query(`
    SELECT o.*, COUNT(i.id)::bigint AS item_count
    FROM orders o
    LEFT JOIN order_items i ON i.order_id = o.id
    ${where}
    GROUP BY o.id
    ORDER BY o.created_at DESC
  `, filteredStatus ? [filteredStatus] : []);
  return rows.map((row) => toOrderSummary(row));
}

async function getOrderFrom(client: PoolClient, id: string): Promise<OrderDetail | null> {
  const { rows } = await client.query(`
    SELECT o.*, COUNT(i.id)::bigint AS item_count
    FROM orders o
    LEFT JOIN order_items i ON i.order_id = o.id
    WHERE o.id = $1
    GROUP BY o.id
  `, [id]);
  if (!rows[0]) return null;

  const order = toOrderSummary(rows[0]);
  const itemsResult = await client.query(
    "SELECT * FROM order_items WHERE order_id = $1 ORDER BY sort_order, id",
    [id],
  );
  return { ...order, items: itemsResult.rows.map((item) => toOrderItem(item)) };
}

export function listProducts(filters: { query?: string; category?: string; status?: string } = {}) {
  return withDatabase((client) => listProductsFrom(client, filters));
}

export function getProduct(id: string) {
  return withDatabase((client) => getProductFrom(client, id));
}

export type ProductInput = Omit<Product, "id" | "createdAt" | "updatedAt">;

function isUniqueViolation(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && error.code === "23505";
}

export async function saveProduct(input: ProductInput, id?: string) {
  try {
    return await withTransaction(async (client) => {
      const timestamp = new Date().toISOString();
      const existing = id ? await getProductFrom(client, id, true) : null;
      if (id && !existing) throw new HttpError(404, "Product not found.");

      const duplicate = await client.query(
        "SELECT id FROM products WHERE (sku = $1 OR slug = $2) AND id <> $3 LIMIT 1",
        [input.sku, input.slug, id ?? ""],
      );
      if (duplicate.rows.length) throw new HttpError(409, "That SKU or product URL is already in use.");

      if (id && existing) {
        const updated = await client.query(`
          UPDATE products
          SET sku = $1, slug = $2, name = $3, category = $4, description = $5, price_cents = $6::bigint,
              stock = $7::integer, image_url = $8, status = $9, updated_at = $10
          WHERE id = $11
          RETURNING *
        `, [
          input.sku, input.slug, input.name, input.category, input.description,
          Number(input.priceCents), Number(input.stock), input.imageUrl, input.status, timestamp, id,
        ]);
        if (!updated.rows[0]) throw new HttpError(404, "Product not found.");
        if (existing.stock !== input.stock) {
          await client.query(`
            INSERT INTO inventory_movements (id, product_id, product_name, adjustment, reason, created_at)
            VALUES ($1, $2, $3, $4::integer, $5, $6)
          `, [randomUUID(), id, input.name, Number(input.stock - existing.stock), "Product edit", timestamp]);
        }
        return toProduct(updated.rows[0]);
      }

      const newId = randomUUID();
      const created = await client.query(`
        INSERT INTO products
          (id, sku, slug, name, category, description, price_cents, stock, image_url, status, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7::bigint, $8::integer, $9, $10, $11, $12)
        RETURNING *
      `, [
        newId, input.sku, input.slug, input.name, input.category, input.description,
        Number(input.priceCents), Number(input.stock), input.imageUrl, input.status, timestamp, timestamp,
      ]);
      return toProduct(created.rows[0]);
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new HttpError(409, "That SKU or product URL is already in use.");
    }
    throw error;
  }
}

export async function importProducts(inputs: ProductInput[]) {
  try {
    return await withTransaction(async (client) => {
      const timestamp = new Date().toISOString();
      const existingRows = await client.query(
        "SELECT * FROM products WHERE sku = ANY($1::text[]) OR slug = ANY($2::text[]) FOR UPDATE",
        [inputs.map((input) => input.sku), inputs.map((input) => input.slug)],
      );
      const productsBySku = new Map<string, Product>();
      const productsBySlug = new Map<string, Product>();
      for (const row of existingRows.rows) {
        const product = toProduct(row);
        productsBySku.set(product.sku, product);
        productsBySlug.set(product.slug, product);
      }

      let created = 0;
      let updated = 0;
      for (const input of inputs) {
        const existing = productsBySku.get(input.sku);
        const slugOwner = productsBySlug.get(input.slug);
        if (slugOwner && slugOwner.id !== existing?.id) {
          throw new HttpError(409, `The product URL "${input.slug}" is already assigned to another SKU. No products were imported.`);
        }

        if (existing) {
          const result = await client.query(`
            UPDATE products
            SET sku = $1, slug = $2, name = $3, category = $4, description = $5, price_cents = $6::bigint,
                stock = $7::integer, image_url = $8, status = $9, updated_at = $10
            WHERE id = $11
            RETURNING *
          `, [
            input.sku, input.slug, input.name, input.category, input.description,
            Number(input.priceCents), Number(input.stock), input.imageUrl, input.status, timestamp, existing.id,
          ]);
          if (!result.rows[0]) throw new HttpError(404, `Product with SKU ${input.sku} was not found.`);
          const product = toProduct(result.rows[0]);
          if (existing.stock !== input.stock) {
            await client.query(`
              INSERT INTO inventory_movements (id, product_id, product_name, adjustment, reason, created_at)
              VALUES ($1, $2, $3, $4::integer, $5, $6)
            `, [randomUUID(), product.id, product.name, Number(input.stock - existing.stock), "CSV product import", timestamp]);
          }
          if (existing.slug !== product.slug && productsBySlug.get(existing.slug)?.id === existing.id) {
            productsBySlug.delete(existing.slug);
          }
          productsBySku.set(product.sku, product);
          productsBySlug.set(product.slug, product);
          updated += 1;
          continue;
        }

        const id = randomUUID();
        const result = await client.query(`
          INSERT INTO products
            (id, sku, slug, name, category, description, price_cents, stock, image_url, status, created_at, updated_at)
          VALUES ($1, $2, $3, $4, $5, $6, $7::bigint, $8::integer, $9, $10, $11, $12)
          RETURNING *
        `, [
          id, input.sku, input.slug, input.name, input.category, input.description,
          Number(input.priceCents), Number(input.stock), input.imageUrl, input.status, timestamp, timestamp,
        ]);
        if (!result.rows[0]) throw new Error("The database did not return the imported product.");
        const product = toProduct(result.rows[0]);
        productsBySku.set(product.sku, product);
        productsBySlug.set(product.slug, product);
        created += 1;
      }

      return { created, updated };
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new HttpError(409, "A product SKU or URL changed during import. No products were imported; refresh and try again.");
    }
    throw error;
  }
}

export async function deleteProduct(id: string) {
  await withDatabase(async (client) => {
    const result = await client.query("DELETE FROM products WHERE id = $1", [id]);
    if (result.rowCount === 0) throw new HttpError(404, "Product not found.");
  });
}

export function listOrders(status?: string) {
  return withDatabase((client) => listOrdersFrom(client, status));
}

export function getOrder(id: string) {
  return withDatabase((client) => getOrderFrom(client, id));
}

export type NewOrderInput = {
  customerName: string;
  email: string;
  phone: string;
  shippingAddress: string;
  items: { productId: string; quantity: number }[];
};

export function createOrder(input: NewOrderInput) {
  return withTransaction(async (client) => {
    const timestamp = new Date().toISOString();
    const orderId = `MB-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 4).toUpperCase()}`;
    const merged = new Map<string, number>();
    for (const item of input.items) {
      merged.set(item.productId, (merged.get(item.productId) ?? 0) + item.quantity);
    }

    const productRows = await client.query(
      "SELECT * FROM products WHERE id = ANY($1::text[]) FOR UPDATE",
      [[...merged.keys()]],
    );
    const products = new Map<string, Product>();
    for (const row of productRows.rows) {
      const product = toProduct(row);
      products.set(product.id, product);
    }

    let subtotal = 0;
    const items: { product: Product; quantity: number }[] = [];
    for (const [productId, quantity] of merged) {
      const product = products.get(productId);
      if (!product || product.status !== "active") {
        throw new HttpError(400, "An order item is no longer available.");
      }
      if (product.stock < quantity) {
        throw new HttpError(409, `${product.name} only has ${product.stock} in stock.`);
      }
      subtotal += product.priceCents * quantity;
      items.push({ product, quantity });
    }

    await client.query(`
      INSERT INTO orders
        (id, customer_name, full_name, email, phone, shipping_address, street_address, city, postal_code,
         status, subtotal_cents, total_cents, created_at, updated_at)
      VALUES ($1, $2, $2, $3, $4, $5, $5, '', '', 'processing', $6::bigint, $6::bigint, $7, $8)
    `, [
      orderId, input.customerName, input.email, input.phone, input.shippingAddress,
      Number(subtotal), timestamp, timestamp,
    ]);

    for (const [index, { product, quantity }] of items.entries()) {
      await client.query(`
        INSERT INTO order_items
          (id, order_id, product_id, product_slug, product_name, name, sku, quantity, unit_price_cents, price_cents, sort_order)
        VALUES ($1, $2, $3, $4, $5, $5, $6, $7::integer, $8::bigint, $8::bigint, $9::integer)
      `, [randomUUID(), orderId, product.id, product.slug, product.name, product.sku, Number(quantity), Number(product.priceCents), Number(index)]);
      await client.query(
        "UPDATE products SET stock = stock - $1::integer, updated_at = $2 WHERE id = $3",
        [Number(quantity), timestamp, product.id],
      );
      await client.query(`
        INSERT INTO inventory_movements (id, product_id, product_name, adjustment, reason, created_at)
        VALUES ($1, $2, $3, $4::integer, $5, $6)
      `, [randomUUID(), product.id, product.name, Number(-quantity), `Order ${orderId}`, timestamp]);
    }
    return getOrderFrom(client, orderId);
  });
}

export function transitionOrder(id: string, status: OrderStatus, trackingNumber: string | null) {
  return withTransaction(async (client) => {
    const lock = await client.query("SELECT id FROM orders WHERE id = $1 FOR UPDATE", [id]);
    if (!lock.rows.length) throw new HttpError(404, "Order not found.");
    const order = await getOrderFrom(client, id);
    if (!order) throw new HttpError(404, "Order not found.");

    const transitions: Record<OrderStatus, OrderStatus[]> = {
      processing: ["shipped", "cancelled"],
      shipped: ["delivered"],
      delivered: [],
      cancelled: [],
    };
    if (!transitions[order.status].includes(status)) {
      throw new HttpError(409, `An order cannot move from ${order.status} to ${status}.`);
    }

    const timestamp = new Date().toISOString();
    if (status === "cancelled") {
      for (const item of order.items) {
        if (!item.productId) continue;
        const productResult = await client.query(
          "SELECT * FROM products WHERE id = $1 FOR UPDATE",
          [item.productId],
        );
        if (!productResult.rows[0]) continue;
        const product = toProduct(productResult.rows[0]);
        await client.query(
          "UPDATE products SET stock = stock + $1::integer, updated_at = $2 WHERE id = $3",
          [Number(item.quantity), timestamp, product.id],
        );
        await client.query(`
          INSERT INTO inventory_movements (id, product_id, product_name, adjustment, reason, created_at)
          VALUES ($1, $2, $3, $4::integer, $5, $6)
        `, [randomUUID(), product.id, product.name, Number(item.quantity), `Cancelled order ${id}`, timestamp]);
      }
    }

    await client.query(`
      UPDATE orders
      SET status = $1, tracking_number = COALESCE($2, tracking_number), updated_at = $3,
          shipped_at = CASE WHEN $1 = 'shipped' THEN $3 ELSE shipped_at END,
          delivered_at = CASE WHEN $1 = 'delivered' THEN $3 ELSE delivered_at END
      WHERE id = $4
    `, [status, trackingNumber, timestamp, id]);
    return getOrderFrom(client, id);
  });
}

export function adjustInventory(productId: string, adjustment: number, reason: string) {
  return withTransaction(async (client) => {
    const productResult = await client.query("SELECT * FROM products WHERE id = $1 FOR UPDATE", [productId]);
    if (!productResult.rows[0]) throw new HttpError(404, "Product not found.");
    const product = toProduct(productResult.rows[0]);
    const nextStock = product.stock + adjustment;
    if (nextStock < 0) throw new HttpError(409, "Inventory cannot go below zero.");

    const timestamp = new Date().toISOString();
    const updated = await client.query(
      "UPDATE products SET stock = $1::integer, updated_at = $2 WHERE id = $3 RETURNING *",
      [Number(nextStock), timestamp, productId],
    );
    await client.query(`
      INSERT INTO inventory_movements (id, product_id, product_name, adjustment, reason, created_at)
      VALUES ($1, $2, $3, $4::integer, $5, $6)
    `, [randomUUID(), productId, product.name, Number(adjustment), reason, timestamp]);
    return toProduct(updated.rows[0]);
  });
}

export function getInventoryMovements(limit = 30) {
  return withDatabase(async (client) => {
    const { rows } = await client.query(
      "SELECT * FROM inventory_movements ORDER BY created_at DESC LIMIT $1::integer",
      [Number(limit)],
    );
    return rows.map((row): InventoryMovement => ({
      id: text(row, "id"),
      productId: nullableText(row, "product_id"),
      productName: text(row, "product_name"),
      adjustment: numeric(row, "adjustment"),
      reason: text(row, "reason"),
      createdAt: text(row, "created_at"),
    }));
  });
}

export function getDashboardData(): Promise<DashboardData> {
  return withDatabase(async (client) => {
    const [products, recentOrders, orderRows] = await Promise.all([
      listProductsFrom(client),
      listOrdersFrom(client),
      client.query("SELECT status, COUNT(*)::bigint AS count FROM orders GROUP BY status"),
    ]);
    const orderCounts: DashboardData["orders"] = {
      processing: 0,
      shipped: 0,
      delivered: 0,
      cancelled: 0,
    };
    for (const row of orderRows.rows) {
      const status = text(row, "status") as OrderStatus;
      orderCounts[status] = numeric(row, "count");
    }
    const lowStockProducts = products.filter((product) => product.status === "active" && product.stock <= 5);
    return {
      products: {
        total: products.length,
        active: products.filter((product) => product.status === "active").length,
        lowStock: lowStockProducts.length,
        units: products.reduce((sum, product) => sum + product.stock, 0),
      },
      orders: orderCounts,
      recentOrders: recentOrders.slice(0, 6),
      lowStockProducts,
    };
  });
}

export function getProductBlobUrlByFilename(filename: string, activeOnly = false) {
  return withDatabase(async (client) => {
    const activeCondition = activeOnly ? "status = 'active' AND " : "";
    const { rows } = await client.query(
      `SELECT image_url FROM products WHERE ${activeCondition}image_url LIKE $1 ORDER BY updated_at DESC LIMIT 1`,
      [`%/${filename}`],
    );
    const imageUrl = rows[0] ? text(rows[0], "image_url") : "";
    return blobFilename(imageUrl) === filename ? imageUrl : null;
  });
}
