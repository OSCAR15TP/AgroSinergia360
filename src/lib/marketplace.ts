import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, clampStr, db, handleFirestoreError, OperationType, toValidDocId } from '@/lib/firebase';

export const PLATFORM_COMMISSION_PERCENT = 10;

export type ProductCategory = 'cacao' | 'cafe' | 'arroz' | 'frutas' | 'hortalizas' | 'otros';
export type OrderStatus = 'pending' | 'confirmed' | 'delivered' | 'cancelled';

export const PRODUCT_CATEGORIES: { value: ProductCategory; label: string }[] = [
  { value: 'cacao', label: 'Cacao' },
  { value: 'cafe', label: 'Café' },
  { value: 'arroz', label: 'Arroz' },
  { value: 'frutas', label: 'Frutas' },
  { value: 'hortalizas', label: 'Hortalizas' },
  { value: 'otros', label: 'Otros' },
];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Pendiente',
  confirmed: 'Confirmado',
  delivered: 'Entregado',
  cancelled: 'Cancelado',
};

export interface MarketplaceProduct {
  id: string;
  seller_id: string;
  name: string;
  description: string;
  category: ProductCategory;
  unit: string;
  price: number;
  stock: number;
  is_active: boolean;
  created_at: string;
}

export interface ProductInput {
  name: string;
  description: string;
  category: ProductCategory;
  unit: string;
  price: number;
  stock: number;
  is_active: boolean;
}

export interface MarketplaceOrder {
  id: string;
  buyer_id: string;
  seller_id: string;
  product_id: string | null;
  product_name: string;
  quantity: number;
  unit: string;
  unit_price: number;
  total: number;
  commission_rate: number;
  commission: number;
  buyer_name: string;
  buyer_phone: string;
  delivery_note: string;
  status: OrderStatus;
  created_at: string;
}

export interface PlaceOrderInput {
  productId: string;
  quantity: number;
  buyerName: string;
  buyerPhone: string;
  deliveryNote: string;
}

function isoFromTimestamp(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

function toProduct(id: string, row: Record<string, unknown>): MarketplaceProduct {
  return {
    id,
    seller_id: String(row.sellerId ?? ''),
    name: String(row.name ?? ''),
    description: String(row.description ?? ''),
    category: row.category as ProductCategory,
    unit: String(row.unit ?? 'kg'),
    price: Number(row.price ?? 0),
    stock: Number(row.stock ?? 0),
    is_active: Boolean(row.isActive),
    created_at: isoFromTimestamp(row.createdAt),
  };
}

function toOrder(id: string, row: Record<string, unknown>): MarketplaceOrder {
  return {
    id,
    buyer_id: String(row.buyerId ?? ''),
    seller_id: String(row.sellerId ?? ''),
    product_id: row.productId ? String(row.productId) : null,
    product_name: String(row.productName ?? ''),
    quantity: Number(row.quantity ?? 0),
    unit: String(row.unit ?? 'kg'),
    unit_price: Number(row.unitPrice ?? 0),
    total: Number(row.total ?? 0),
    commission_rate: Number(row.commissionRate ?? 0),
    commission: Number(row.commission ?? 0),
    buyer_name: String(row.buyerName ?? ''),
    buyer_phone: String(row.buyerPhone ?? ''),
    delivery_note: String(row.deliveryNote ?? ''),
    status: row.status as OrderStatus,
    created_at: isoFromTimestamp(row.createdAt),
  };
}

export async function fetchStoreProducts(userId: string): Promise<MarketplaceProduct[]> {
  if (!auth.currentUser) return [];
  const path = 'marketplaceProducts';
  try {
    const q = query(
      collection(db, path),
      where('isActive', '==', true),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => toProduct(d.id, d.data() as Record<string, unknown>))
      .filter((p) => p.seller_id !== userId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchMyProducts(userId: string): Promise<MarketplaceProduct[]> {
  if (!auth.currentUser) return [];
  const path = 'marketplaceProducts';
  try {
    const q = query(
      collection(db, path),
      where('sellerId', '==', userId),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => toProduct(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createProduct(input: ProductInput): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sign in required');
  const docRef = doc(collection(db, 'marketplaceProducts'));
  const path = `marketplaceProducts/${docRef.id}`;
  try {
    await setDoc(docRef, {
      sellerId: uid,
      name: clampStr(input.name, 120) || 'Producto',
      description: clampStr(input.description, 1000),
      category: input.category,
      unit: clampStr(input.unit, 20) || 'kg',
      price: Math.max(0.01, Math.round(Number(input.price) * 100) / 100),
      stock: Math.max(0, Math.min(1_000_000, Math.trunc(Number(input.stock)))),
      isActive: Boolean(input.is_active),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateProduct(productId: string, input: ProductInput): Promise<void> {
  const validId = toValidDocId(productId);
  const path = `marketplaceProducts/${validId}`;
  try {
    await updateDoc(doc(db, 'marketplaceProducts', validId), {
      name: clampStr(input.name, 120) || 'Producto',
      description: clampStr(input.description, 1000),
      category: input.category,
      unit: clampStr(input.unit, 20) || 'kg',
      price: Math.max(0.01, Math.round(Number(input.price) * 100) / 100),
      stock: Math.max(0, Math.min(1_000_000, Math.trunc(Number(input.stock)))),
      isActive: Boolean(input.is_active),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProduct(productId: string): Promise<void> {
  const validId = toValidDocId(productId);
  const path = `marketplaceProducts/${validId}`;
  try {
    await deleteDoc(doc(db, 'marketplaceProducts', validId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchMyOrders(): Promise<MarketplaceOrder[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  const path = 'marketplaceOrders';
  try {
    const [buyerSnap, sellerSnap] = await Promise.all([
      getDocs(query(collection(db, path), where('buyerId', '==', uid), limit(50))),
      getDocs(query(collection(db, path), where('sellerId', '==', uid), limit(50))),
    ]);
    const byId = new Map<string, MarketplaceOrder>();
    for (const d of [...buyerSnap.docs, ...sellerSnap.docs]) {
      byId.set(d.id, toOrder(d.id, d.data() as Record<string, unknown>));
    }
    return Array.from(byId.values()).sort((a, b) => b.created_at.localeCompare(a.created_at));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function placeOrder(input: PlaceOrderInput): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sign in required');

  const qty = Math.trunc(Number(input.quantity));
  if (!Number.isInteger(qty) || qty < 1 || qty > 1000) {
    throw new Error('Invalid quantity');
  }

  const productId = toValidDocId(input.productId);
  const productRef = doc(db, 'marketplaceProducts', productId);
  const orderRef = doc(collection(db, 'marketplaceOrders'));
  const path = `marketplaceOrders/${orderRef.id}`;

  try {
    await runTransaction(db, async (tx) => {
      const productSnap = await tx.get(productRef);
      if (!productSnap.exists()) throw new Error('Product is not available');
      const product = productSnap.data() as Record<string, unknown>;
      if (!product.isActive) throw new Error('Product is not available');
      const sellerId = String(product.sellerId ?? '');
      if (sellerId === uid) throw new Error('You cannot buy your own product');

      const currentStock = Number(product.stock ?? 0);
      if (currentStock < qty) throw new Error('Not enough stock');

      const unitPrice = Number(product.price ?? 0);
      const total = Math.round(unitPrice * qty * 100) / 100;
      const commission = commissionFor(total);

      tx.update(productRef, {
        stock: currentStock - qty,
        lastOrderId: orderRef.id,
        updatedAt: serverTimestamp(),
      });

      tx.set(orderRef, {
        buyerId: uid,
        sellerId,
        productId,
        productName: String(product.name ?? ''),
        quantity: qty,
        unit: String(product.unit ?? 'kg'),
        unitPrice,
        total,
        commissionRate: PLATFORM_COMMISSION_PERCENT / 100,
        commission,
        buyerName: clampStr(input.buyerName, 120) || 'Comprador',
        buyerPhone: clampStr(input.buyerPhone, 30),
        deliveryNote: clampStr(input.deliveryNote, 500),
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (error instanceof Error && KNOWN_ERRORS.some((entry) => error.message.includes(entry.match))) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function changeOrderStatus(orderId: string, status: OrderStatus): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sign in required');

  const validOrderId = toValidDocId(orderId);
  const orderRef = doc(db, 'marketplaceOrders', validOrderId);
  const path = `marketplaceOrders/${validOrderId}`;

  try {
    await runTransaction(db, async (tx) => {
      const orderSnap = await tx.get(orderRef);
      if (!orderSnap.exists()) throw new Error('Order not found');
      const order = orderSnap.data() as Record<string, unknown>;
      const currentStatus = order.status as OrderStatus;
      const isSeller = order.sellerId === uid;
      const isBuyer = order.buyerId === uid;

      const allowed =
        (currentStatus === 'pending' && (status === 'confirmed' || status === 'cancelled') && (isSeller || (isBuyer && status === 'cancelled'))) ||
        (currentStatus === 'confirmed' && (status === 'delivered' || status === 'cancelled') && isSeller);

      if (!allowed) throw new Error('Invalid status change');

      if (status === 'cancelled' && typeof order.productId === 'string' && order.productId) {
        const productRef = doc(db, 'marketplaceProducts', toValidDocId(order.productId));
        const productSnap = await tx.get(productRef);
        if (productSnap.exists()) {
          const currentStock = Number(productSnap.data().stock ?? 0);
          const qty = Number(order.quantity ?? 0);
          tx.update(productRef, {
            stock: currentStock + qty,
            lastOrderId: validOrderId,
            updatedAt: serverTimestamp(),
          });
        }
      }

      tx.update(orderRef, {
        status,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (error instanceof Error && KNOWN_ERRORS.some((entry) => error.message.includes(entry.match))) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

const KNOWN_ERRORS: { match: string; message: string }[] = [
  { match: 'Not enough stock', message: 'No hay suficiente stock para esa cantidad.' },
  { match: 'Product is not available', message: 'Este producto ya no está disponible.' },
  { match: 'cannot buy your own', message: 'No puedes comprar tu propio producto.' },
  { match: 'Invalid quantity', message: 'La cantidad debe estar entre 1 y 1000.' },
  { match: 'Invalid status change', message: 'Ese cambio de estado no está permitido.' },
  { match: 'Order not found', message: 'No encontramos este pedido.' },
];

export function marketplaceErrorMessage(error: unknown): string {
  const details = typeof error === 'object' && error !== null ? (error as { message?: unknown; code?: unknown }) : {};
  const raw = error instanceof Error ? error.message : typeof details.message === 'string' ? details.message : '';
  const code = typeof details.code === 'string' ? details.code : '';
  const normalized = `${code} ${raw}`.toLowerCase();
  const known = KNOWN_ERRORS.find((entry) => raw.includes(entry.match));

  if (known) return known.message;
  if (normalized.includes('permission') || normalized.includes('sign in required')) {
    return 'La tienda requiere haber iniciado sesión con tu cuenta verificada.';
  }
  if (normalized.includes('failed to fetch') || normalized.includes('networkerror') || normalized.includes('unavailable')) {
    return 'No se pudo contactar la base de datos. Comprueba la conexión y vuelve a intentarlo.';
  }
  return raw ? `Error del servicio de la tienda: ${raw}` : 'La tienda devolvió un error sin detalle.';
}

export function commissionFor(total: number): number {
  return Math.round(total * PLATFORM_COMMISSION_PERCENT) / 100;
}

export function formatMoney(value: number): string {
  return value.toLocaleString('es', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
