/**
 * Firestore Security Rules Test Specification (Dirty Dozen Verification)
 * Run against Firebase Emulator Suite (@firebase/rules-unit-testing) when emulator is available.
 */
export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  payload: Record<string, unknown>;
}

export const DIRTY_DOZEN_TESTS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Cross-tenant farm write',
    collection: '/users/userA/ricePlots/plot-1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'plot-1', ownerId: 'userA', name: 'Lote Ajeno' },
  },
  {
    id: 2,
    name: 'Shadow update ghost field on marketplaceProducts',
    collection: '/marketplaceProducts/prod-1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { sellerId: 'userA', name: 'Cafe', isAdmin: true },
  },
  {
    id: 3,
    name: 'Unverified email write attempt',
    collection: '/users/userUnverified/farmConfig/main',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { ownerId: 'userUnverified', farmName: 'Test' },
  },
  {
    id: 4,
    name: 'ID poisoning with invalid characters',
    collection: '/marketplaceProducts/bad$id!',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { sellerId: 'userA', name: 'Cafe' },
  },
  {
    id: 5,
    name: 'Unscoped marketplaceOrders list PII leak',
    collection: '/marketplaceOrders',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    payload: {},
  },
  {
    id: 6,
    name: 'Self-purchase order attempt',
    collection: '/marketplaceOrders/ord-self',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { buyerId: 'userA', sellerId: 'userA', productId: 'prod-1', status: 'pending' },
  },
  {
    id: 7,
    name: 'Order creation without atomic stock decrement',
    collection: '/marketplaceOrders/ord-nosync',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { buyerId: 'userB', sellerId: 'userA', productId: 'prod-1', quantity: 2, status: 'pending' },
  },
  {
    id: 8,
    name: 'Order tampering with negative total',
    collection: '/marketplaceOrders/ord-neg',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { buyerId: 'userB', sellerId: 'userA', total: -10, status: 'pending' },
  },
  {
    id: 9,
    name: 'Terminal state resurrection from delivered',
    collection: '/marketplaceOrders/ord-delivered',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { status: 'pending' },
  },
  {
    id: 10,
    name: 'Buyer unauthorized order confirmation',
    collection: '/marketplaceOrders/ord-1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { status: 'confirmed' },
  },
  {
    id: 11,
    name: 'Non-seller product price hijack',
    collection: '/marketplaceProducts/prod-1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { price: 0.01 },
  },
  {
    id: 12,
    name: 'Client-forged createdAt timestamp mutation',
    collection: '/users/userA/events/ev-1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
  },
];
