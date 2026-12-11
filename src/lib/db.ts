import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { DatabaseSync, type SQLOutputValue } from "node:sqlite";
import { randomUUID } from "node:crypto";
import type {
  DashboardData,
  InventoryMovement,
  OrderDetail,
  OrderItem,
  OrderStatus,
  OrderSummary,
  Product,
  ProductCategory,
  ProductStatus,
} from "@/lib/types";
import { HttpError } from "@/lib/errors";

type SqlRow = Record<string, SQLOutputValue>;

export const storageDir = process.env.VERCEL
  ? "/tmp/storage"
  : resolve(process.cwd(), "storage");
export const uploadsDir = resolve(storageDir, "uploads");
mkdirSync(storageDir, { recursive: true });
mkdirSync(uploadsDir, { recursive: true });

type CmsGlobal = typeof globalThis & { monabahCmsDatabase?: DatabaseSync };
const globalForCms = globalThis as CmsGlobal;

function database() {
  if (globalForCms.monabahCmsDatabase) return globalForCms.monabahCmsDatabase;

  const db = new DatabaseSync(resolve(storageDir, "monabah-cms.sqlite"));
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      sku TEXT NOT NULL UNIQUE,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      category TEXT NOT NULL CHECK (category IN ('Bags', 'Hoodies')),
      description TEXT NOT NULL,
      price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
      stock INTEGER NOT NULL CHECK (stock >= 0),
      image_url TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('active', 'draft')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      customer_name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL,
      shipping_address TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('processing', 'shipped', 'delivered', 'cancelled')),
      subtotal_cents INTEGER NOT NULL CHECK (subtotal_cents >= 0),
      tracking_number TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      shipped_at TEXT,
      delivered_at TEXT
    );
    CREATE TABLE IF NOT EXISTS order_items (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id TEXT REFERENCES products(id) ON DELETE SET NULL,
      product_name TEXT NOT NULL,
      sku TEXT NOT NULL,
      quantity INTEGER NOT NULL CHECK (quantity > 0),
      unit_price_cents INTEGER NOT NULL CHECK (unit_price_cents >= 0)
    );
    CREATE TABLE IF NOT EXISTS inventory_movements (
      id TEXT PRIMARY KEY,
      product_id TEXT REFERENCES products(id) ON DELETE SET NULL,
      product_name TEXT NOT NULL,
      adjustment INTEGER NOT NULL,
      reason TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS orders_status_created_at ON orders(status, created_at);
    CREATE INDEX IF NOT EXISTS movements_created_at ON inventory_movements(created_at);
  `);

  seedProducts(db);
  globalForCms.monabahCmsDatabase = db;
  return db;
}

function seedProducts(db: DatabaseSync) {
  const count = Number(db.prepare("SELECT COUNT(*) AS count FROM products").get()?.count ?? 0);
  if (count > 0) return;

  const products = [
    ["MON-BAG-001", "amara-bow-tote", "The Amara Bow Tote", "Bags", "A softly structured ivory bag with a sculpted top handle, a sweet bow detail, and a playful hanging charm.", 200000, 1, "/products/mb-1.webp"],
    ["MON-BAG-002", "noir-check-satchel", "The Noir Check Satchel", "Bags", "A compact, structured bag with a bold black-and-cream check pattern and polished gold-tone accents.", 200000, 1, "/products/mb-2.webp"],
    ["MON-BAG-003", "pastel-arc-bag", "The Pastel Arc Bag", "Bags", "A playful mini-bag silhouette shown in blush, lilac, and warm beige, finished with rounded handles and polished hardware.", 200000, 1, "/products/mb-3.webp"],
    ["MON-BAG-004", "colette-bow-bag", "The Colette Bow Bag", "Bags", "A graceful, structured top-handle bag with a sculpted bow detail, shown in versatile neutral and rich berry tones.", 200000, 1, "/products/mb-4.webp"],
    ["MON-BAG-005", "ribbon-hobo-bag", "The Ribbon Hobo Bag", "Bags", "A relaxed, gently curved shoulder bag with a signature ribbon accent and polished hardware, shown in classic and statement colors.", 200000, 1, "/products/mb-5.webp"],
    ["MON-BAG-006", "quilted-charm-bag", "The Quilted Charm Bag", "Bags", "A structured blue quilted bag with top handles, a long shoulder strap, and a playful plush charm.", 200000, 1, "/products/mb-6.webp"],
  ] as const;
  const insert = db.prepare(`
    INSERT INTO products
      (id, sku, slug, name, category, description, price_cents, stock, image_url, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)
  `);
  const timestamp = new Date().toISOString();
  for (const [sku, slug, name, category, description, price, stock, imageUrl] of products) {
    insert.run(randomUUID(), sku, slug, name, category, description, price, stock, imageUrl, timestamp, timestamp);
  }
}

function text(row: SqlRow, key: string) {
  return String(row[key] ?? "");
}

function nullableText(row: SqlRow, key: string) {
  const value = row[key];
  return value === null || value === undefined ? null : String(value);
}

function numeric(row: SqlRow, key: string) {
  return Number(row[key] ?? 0);
}

function toProduct(row: SqlRow): Product {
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

function toOrderSummary(row: SqlRow): OrderSummary {
  return {
    id: text(row, "id"),
    customerName: text(row, "customer_name"),
    email: text(row, "email"),
    phone: text(row, "phone"),
    shippingAddress: text(row, "shipping_address"),
    status: text(row, "status") as OrderStatus,
    subtotalCents: numeric(row, "subtotal_cents"),
    trackingNumber: nullableText(row, "tracking_number"),
    itemCount: numeric(row, "item_count"),
    createdAt: text(row, "created_at"),
    updatedAt: text(row, "updated_at"),
    shippedAt: nullableText(row, "shipped_at"),
    deliveredAt: nullableText(row, "delivered_at"),
  };
}

function toOrderItem(row: SqlRow): OrderItem {
  return {
    id: text(row, "id"),
    productId: nullableText(row, "product_id"),
    productName: text(row, "product_name"),
    sku: text(row, "sku"),
    quantity: numeric(row, "quantity"),
    unitPriceCents: numeric(row, "unit_price_cents"),
  };
}

function withTransaction<T>(work: () => T): T {
  const db = database();
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = work();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function listProducts(filters: { query?: string; category?: string; status?: string } = {}) {
  const clauses: string[] = [];
  const values: string[] = [];
  if (filters.query) {
    clauses.push("(name LIKE ? OR sku LIKE ?)");
    values.push(`%${filters.query}%`, `%${filters.query}%`);
  }
  if (filters.category === "Bags" || filters.category === "Hoodies") {
    clauses.push("category = ?");
    values.push(filters.category);
  }
  if (filters.status === "active" || filters.status === "draft") {
    clauses.push("status = ?");
    values.push(filters.status);
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  return database()
    .prepare(`SELECT * FROM products ${where} ORDER BY updated_at DESC, name`)
    .all(...values)
    .map((row) => toProduct(row as SqlRow));
}

export function getProduct(id: string) {
  const row = database().prepare("SELECT * FROM products WHERE id = ?").get(id);
  return row ? toProduct(row as SqlRow) : null;
}

export type ProductInput = Omit<Product, "id" | "createdAt" | "updatedAt">;

export function saveProduct(input: ProductInput, id?: string) {
  return withTransaction(() => {
    const db = database();
    const timestamp = new Date().toISOString();
    const existing = id ? getProduct(id) : null;
    if (id && !existing) throw new HttpError(404, "Product not found.");

    const duplicate = db
      .prepare("SELECT id FROM products WHERE (sku = ? OR slug = ?) AND id != ?")
      .get(input.sku, input.slug, id ?? "");
    if (duplicate) throw new HttpError(409, "That SKU or product URL is already in use.");

    if (id && existing) {
      db.prepare(`
        UPDATE products
        SET sku = ?, slug = ?, name = ?, category = ?, description = ?, price_cents = ?,
            stock = ?, image_url = ?, status = ?, updated_at = ?
        WHERE id = ?
      `).run(
        input.sku, input.slug, input.name, input.category, input.description,
        input.priceCents, input.stock, input.imageUrl, input.status, timestamp, id,
      );
      if (existing.stock !== input.stock) {
        db.prepare(`
          INSERT INTO inventory_movements (id, product_id, product_name, adjustment, reason, created_at)
          VALUES (?, ?, ?, ?, ?, ?)
        `).run(randomUUID(), id, input.name, input.stock - existing.stock, "Product edit", timestamp);
      }
      return getProduct(id)!;
    }

    const newId = randomUUID();
    db.prepare(`
      INSERT INTO products
        (id, sku, slug, name, category, description, price_cents, stock, image_url, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      newId, input.sku, input.slug, input.name, input.category, input.description,
      input.priceCents, input.stock, input.imageUrl, input.status, timestamp, timestamp,
    );
    return getProduct(newId)!;
  });
}

export function deleteProduct(id: string) {
  const result = database().prepare("DELETE FROM products WHERE id = ?").run(id);
  if (Number(result.changes) === 0) throw new HttpError(404, "Product not found.");
}

export function listOrders(status?: string) {
  const where = ["processing", "shipped", "delivered", "cancelled"].includes(status ?? "")
    ? "WHERE o.status = ?"
    : "";
  const statement = database().prepare(`
    SELECT o.*, COUNT(i.id) AS item_count
    FROM orders o
    LEFT JOIN order_items i ON i.order_id = o.id
    ${where}
    GROUP BY o.id
    ORDER BY o.created_at DESC
  `);
  const rows = where ? statement.all(status!) : statement.all();
  return rows.map((row) => toOrderSummary(row as SqlRow));
}

export function getOrder(id: string): OrderDetail | null {
  const row = database().prepare(`
    SELECT o.*, COUNT(i.id) AS item_count
    FROM orders o
    LEFT JOIN order_items i ON i.order_id = o.id
    WHERE o.id = ?
    GROUP BY o.id
  `).get(id);
  if (!row) return null;
  const order = toOrderSummary(row as SqlRow);
  const items = database()
    .prepare("SELECT * FROM order_items WHERE order_id = ? ORDER BY rowid")
    .all(id)
    .map((item) => toOrderItem(item as SqlRow));
  return { ...order, items };
}

export type NewOrderInput = {
  customerName: string;
  email: string;
  phone: string;
  shippingAddress: string;
  items: { productId: string; quantity: number }[];
};

export function createOrder(input: NewOrderInput) {
  return withTransaction(() => {
    const db = database();
    const timestamp = new Date().toISOString();
    const orderId = `MB-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 4).toUpperCase()}`;
    const merged = new Map<string, number>();
    for (const item of input.items) {
      merged.set(item.productId, (merged.get(item.productId) ?? 0) + item.quantity);
    }
    let subtotal = 0;
    const rows = [...merged.entries()].map(([productId, quantity]) => {
      const product = getProduct(productId);
      if (!product || product.status !== "active") {
        throw new HttpError(400, "An order item is no longer available.");
      }
      if (product.stock < quantity) {
        throw new HttpError(409, `${product.name} only has ${product.stock} in stock.`);
      }
      subtotal += product.priceCents * quantity;
      return { product, quantity };
    });

    db.prepare(`
      INSERT INTO orders
        (id, customer_name, email, phone, shipping_address, status, subtotal_cents, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, 'processing', ?, ?, ?)
    `).run(
      orderId, input.customerName, input.email, input.phone, input.shippingAddress,
      subtotal, timestamp, timestamp,
    );

    const insertItem = db.prepare(`
      INSERT INTO order_items (id, order_id, product_id, product_name, sku, quantity, unit_price_cents)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const updateStock = db.prepare("UPDATE products SET stock = stock - ?, updated_at = ? WHERE id = ?");
    const insertMovement = db.prepare(`
      INSERT INTO inventory_movements (id, product_id, product_name, adjustment, reason, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    for (const { product, quantity } of rows) {
      insertItem.run(randomUUID(), orderId, product.id, product.name, product.sku, quantity, product.priceCents);
      updateStock.run(quantity, timestamp, product.id);
      insertMovement.run(randomUUID(), product.id, product.name, -quantity, `Order ${orderId}`, timestamp);
    }
    return getOrder(orderId)!;
  });
}

export function transitionOrder(
  id: string,
  status: OrderStatus,
  trackingNumber: string | null,
) {
  return withTransaction(() => {
    const db = database();
    const order = getOrder(id);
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
      const restore = db.prepare("UPDATE products SET stock = stock + ?, updated_at = ? WHERE id = ?");
      const movement = db.prepare(`
        INSERT INTO inventory_movements (id, product_id, product_name, adjustment, reason, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `);
      for (const item of order.items) {
        if (!item.productId) continue;
        const product = getProduct(item.productId);
        if (!product) continue;
        restore.run(item.quantity, timestamp, product.id);
        movement.run(randomUUID(), product.id, product.name, item.quantity, `Cancelled order ${id}`, timestamp);
      }
    }
    db.prepare(`
      UPDATE orders
      SET status = ?, tracking_number = COALESCE(?, tracking_number), updated_at = ?,
          shipped_at = CASE WHEN ? = 'shipped' THEN ? ELSE shipped_at END,
          delivered_at = CASE WHEN ? = 'delivered' THEN ? ELSE delivered_at END
      WHERE id = ?
    `).run(status, trackingNumber, timestamp, status, timestamp, status, timestamp, id);
    return getOrder(id)!;
  });
}

export function adjustInventory(productId: string, adjustment: number, reason: string) {
  return withTransaction(() => {
    const product = getProduct(productId);
    if (!product) throw new HttpError(404, "Product not found.");
    const nextStock = product.stock + adjustment;
    if (nextStock < 0) throw new HttpError(409, "Inventory cannot go below zero.");
    const timestamp = new Date().toISOString();
    const db = database();
    db.prepare("UPDATE products SET stock = ?, updated_at = ? WHERE id = ?")
      .run(nextStock, timestamp, productId);
    db.prepare(`
      INSERT INTO inventory_movements (id, product_id, product_name, adjustment, reason, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(randomUUID(), productId, product.name, adjustment, reason, timestamp);
    return getProduct(productId)!;
  });
}

export function getInventoryMovements(limit = 30): InventoryMovement[] {
  return database()
    .prepare("SELECT * FROM inventory_movements ORDER BY created_at DESC LIMIT ?")
    .all(limit)
    .map((row) => {
      const movement = row as SqlRow;
      return {
        id: text(movement, "id"),
        productId: nullableText(movement, "product_id"),
        productName: text(movement, "product_name"),
        adjustment: numeric(movement, "adjustment"),
        reason: text(movement, "reason"),
        createdAt: text(movement, "created_at"),
      };
    });
}

export function getDashboardData(): DashboardData {
  const db = database();
  const products = listProducts();
  const orderCounts = {
    processing: 0,
    shipped: 0,
    delivered: 0,
    cancelled: 0,
  };
  for (const row of db.prepare("SELECT status, COUNT(*) AS count FROM orders GROUP BY status").all()) {
    const item = row as SqlRow;
    const status = text(item, "status") as OrderStatus;
    orderCounts[status] = numeric(item, "count");
  }
  const lowStockProducts = products.filter((product) => product.status === "active" && product.stock <= 5);
  const recentOrders = listOrders().slice(0, 6);
  return {
    products: {
      total: products.length,
      active: products.filter((product) => product.status === "active").length,
      lowStock: lowStockProducts.length,
      units: products.reduce((sum, product) => sum + product.stock, 0),
    },
    orders: orderCounts,
    recentOrders,
    lowStockProducts,
  };
}
