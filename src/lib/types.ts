export type ProductCategory = "Bags" | "Hoodies";
export type ProductStatus = "active" | "draft";
export type OrderStatus = "processing" | "shipped" | "delivered" | "cancelled";
export type PaymentMethod = "cash_on_delivery" | "bank_transfer" | "easypaisa";

export type Product = {
  id: string;
  sku: string;
  slug: string;
  name: string;
  category: ProductCategory;
  description: string;
  priceCents: number;
  stock: number;
  imageUrl: string;
  status: ProductStatus;
  createdAt: string;
  updatedAt: string;
};

export type OrderSummary = {
  id: string;
  customerName: string;
  email: string;
  phone: string;
  shippingAddress: string;
  streetAddress: string;
  city: string | null;
  postalCode: string | null;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  subtotalCents: number;
  totalCents: number;
  trackingNumber: string | null;
  itemCount: number;
  createdAt: string;
  updatedAt: string;
  shippedAt: string | null;
  deliveredAt: string | null;
};

export type OrderItem = {
  id: string;
  productId: string | null;
  productSlug: string;
  productName: string;
  sku: string;
  optionLabel: string;
  quantity: number;
  unitPriceCents: number;
};

export type OrderDetail = OrderSummary & { items: OrderItem[] };

export type InventoryMovement = {
  id: string;
  productId: string | null;
  productName: string;
  adjustment: number;
  reason: string;
  createdAt: string;
};

export type DashboardData = {
  products: { total: number; active: number; lowStock: number; units: number };
  orders: Record<OrderStatus, number>;
  recentOrders: OrderSummary[];
  lowStockProducts: Product[];
};
