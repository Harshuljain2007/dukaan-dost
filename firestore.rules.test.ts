/**
 * Phase 0 Security Rules Test Specification for Dukaan Dost.
 * Verifies all "Dirty Dozen" adversarial payloads are rejected with PERMISSION_DENIED.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Read of Shop Stock',
    operation: 'get',
    path: '/users/ownerA/items/item_amul_dahi',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Cross-Tenant Profile Read (PII Leak)',
    operation: 'get',
    path: '/users/ownerA',
    auth: { uid: 'attackerB', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Blanket Users Collection List Scrape',
    operation: 'list',
    path: '/users',
    auth: { uid: 'ownerA', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Cross-Tenant Inventory List Query',
    operation: 'list',
    path: '/users/ownerA/items',
    auth: { uid: 'attackerB', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Unverified Email Account Write',
    operation: 'create',
    path: '/users/ownerA',
    auth: { uid: 'ownerA', email_verified: false },
    payload: {
      uid: 'ownerA',
      shopName: 'Fake Shop',
      ownerName: 'Fake',
      preferredLanguage: 'en',
      hasSeededDemo: false,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Identity Spoofing (ownerId mismatch)',
    operation: 'create',
    path: '/users/ownerA/items/item_spoof',
    auth: { uid: 'ownerA', email_verified: true },
    payload: {
      ownerId: 'victimB',
      name: 'Amul Dahi',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Shadow Ghost Field Injection (isAdmin)',
    operation: 'create',
    path: '/users/ownerA',
    auth: { uid: 'ownerA', email_verified: true },
    payload: {
      uid: 'ownerA',
      shopName: 'Kirana',
      ownerName: 'Ravi',
      preferredLanguage: 'en',
      hasSeededDemo: false,
      isAdmin: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Client-Forged Timestamp on Create',
    operation: 'create',
    path: '/users/ownerA/items/item_forged_time',
    auth: { uid: 'ownerA', email_verified: true },
    payload: {
      ownerId: 'ownerA',
      name: 'Milk',
      createdAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'ID Poisoning with Invalid Characters / 150-char ID',
    operation: 'create',
    path: `/users/ownerA/items/${'x'.repeat(150)}`,
    auth: { uid: 'ownerA', email_verified: true },
    payload: { ownerId: 'ownerA', name: 'Poison' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Value Poisoning (discountPercent out of bounds)',
    operation: 'update',
    path: '/users/ownerA/items/item_amul_dahi',
    auth: { uid: 'ownerA', email_verified: true },
    payload: { discountPercent: 500 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Immutable Owner / CreatedAt Mutation on Update',
    operation: 'update',
    path: '/users/ownerA/items/item_amul_dahi',
    auth: { uid: 'ownerA', email_verified: true },
    payload: { ownerId: 'attackerB', quantity: 5 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Append-Only Transaction Tampering',
    operation: 'update',
    path: '/users/ownerA/transactions/tx_1',
    auth: { uid: 'ownerA', email_verified: true },
    payload: { totalAmount: 0 },
    expected: 'PERMISSION_DENIED',
  },
];
