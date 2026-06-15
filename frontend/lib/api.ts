export interface DashboardKpis {
  totalSkus: number;
  totalUnits: number;
  totalInventoryValue: number;
  lowStockAlerts: number;
}

export interface TrendBucket {
  bucket: string;
  inbound: number;
  outbound: number;
}

export interface CategoryDistribution {
  category: string;
  units: number;
  value: number;
}

export interface LowStockItem {
  id: string;
  sku: string;
  name: string;
  currentStock: number;
  safetyStock: number;
  category: string;
}

export interface DashboardPayload {
  kpis: DashboardKpis;
  trends: TrendBucket[];
  categoryDistribution: CategoryDistribution[];
  lowStock: LowStockItem[];
}

export interface Category {
  id: string;
  name: string;
  description?: string | null;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  description?: string | null;
  categoryId: string;
  category?: Category;
  currentStock: number;
  safetyStock: number;
  purchasePrice: string | number;
  retailPrice: string | number;
  createdAt?: string;
  updatedAt?: string;
}

export type TransactionType = 'INBOUND' | 'OUTBOUND';

export interface Transaction {
  id: string;
  productId: string;
  product?: Product;
  type: TransactionType;
  quantity: number;
  unitPrice: string | number;
  reference?: string | null;
  note?: string | null;
  occurredAt: string;
}

export interface CreateProductInput {
  sku: string;
  name: string;
  description?: string;
  categoryId: string;
  currentStock?: number;
  safetyStock: number;
  purchasePrice: number;
  retailPrice: number;
}

export type UpdateProductInput = Partial<CreateProductInput>;

export interface CreateTransactionInput {
  productId: string;
  type: TransactionType;
  quantity: number;
  unitPrice?: number;
  reference?: string;
  note?: string;
}

export interface CreateCategoryInput {
  name: string;
  description?: string;
}

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

const TOKEN_KEY = 'wms.token';
const USER_KEY = 'wms.user';

export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

function setToken(token: string): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(TOKEN_KEY, token);
}

export function clearAuth(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
}

export function getStoredUser(): AuthUser | null {
  if (typeof window === 'undefined') return null;
  const raw = window.localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

function setStoredUser(user: AuthUser): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(USER_KEY, JSON.stringify(user));
}

/** Thrown when the API responds 401 — token missing, invalid, or expired. */
export class UnauthorizedError extends Error {
  constructor(message = 'Unauthorized') {
    super(message);
    this.name = 'UnauthorizedError';
  }
}

// Lets the auth layer react (sign out + redirect) when an authenticated
// request is rejected with 401 — e.g. the token expired mid-session.
let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

async function request<T>(path: string, init?: RequestInit & { revalidate?: number }): Promise<T> {
  const { revalidate, ...rest } = init ?? {};
  const token = getToken();
  const res = await fetch(`${BASE_URL}${path}`, {
    ...rest,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(rest.headers ?? {}),
    },
    ...(revalidate !== undefined
      ? { next: { revalidate } }
      : { cache: 'no-store' as RequestCache }),
  });
  if (!res.ok) {
    let detail = '';
    try {
      const raw = await res.text();
      try {
        const parsed = JSON.parse(raw);
        const msg = parsed?.message;
        detail = Array.isArray(msg) ? msg.join('; ') : msg ?? raw;
      } catch {
        detail = raw;
      }
    } catch {}
    if (res.status === 401) {
      // Only treat as a session expiry if we actually sent a token — a 401 on
      // login means bad credentials, not an expired session.
      if (token) {
        clearAuth();
        unauthorizedHandler?.();
      }
      throw new UnauthorizedError(detail || 'Session expired — please sign in again');
    }
    throw new Error(detail || `API ${res.status}: ${res.statusText}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export function fetchDashboard(months = 6): Promise<DashboardPayload> {
  return request<DashboardPayload>(`/api/analytics/dashboard?months=${months}`, { revalidate: 30 });
}

export function fetchProducts(): Promise<Product[]> {
  return request<Product[]>('/api/products');
}

export function createProduct(input: CreateProductInput): Promise<Product> {
  return request<Product>('/api/products', { method: 'POST', body: JSON.stringify(input) });
}

export function updateProduct(id: string, input: UpdateProductInput): Promise<Product> {
  return request<Product>(`/api/products/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export function deleteProduct(id: string): Promise<{ id: string }> {
  return request<{ id: string }>(`/api/products/${id}`, { method: 'DELETE' });
}

export function fetchCategories(): Promise<Category[]> {
  return request<Category[]>('/api/categories');
}

export function createCategory(input: CreateCategoryInput): Promise<Category> {
  return request<Category>('/api/categories', { method: 'POST', body: JSON.stringify(input) });
}

export function deleteCategory(id: string): Promise<{ id: string }> {
  return request<{ id: string }>(`/api/categories/${id}`, { method: 'DELETE' });
}

export function fetchTransactions(limit = 100): Promise<Transaction[]> {
  return request<Transaction[]>(`/api/transactions?limit=${limit}`);
}

export function createTransaction(input: CreateTransactionInput): Promise<Transaction> {
  return request<Transaction>('/api/transactions', { method: 'POST', body: JSON.stringify(input) });
}

export type NotificationType =
  | 'LOW_STOCK'
  | 'OUT_OF_STOCK'
  | 'RESTOCKED'
  | 'INBOUND'
  | 'OUTBOUND'
  | 'PRODUCT_CREATED'
  | 'PRODUCT_UPDATED'
  | 'PRODUCT_DELETED'
  | 'CATEGORY_CREATED'
  | 'CATEGORY_DELETED'
  | 'SYSTEM';

export type NotificationSeverity = 'INFO' | 'WARNING' | 'CRITICAL';

export interface Notification {
  id: string;
  type: NotificationType;
  severity: NotificationSeverity;
  title: string;
  message: string;
  productId?: string | null;
  userId?: string | null;
  product?: Product | null;
  isRead: boolean;
  readAt?: string | null;
  createdAt: string;
}

export function fetchNotifications(opts: { unread?: boolean; limit?: number } = {}): Promise<Notification[]> {
  const params = new URLSearchParams();
  if (opts.unread) params.set('unread', 'true');
  if (opts.limit) params.set('limit', String(opts.limit));
  const qs = params.toString();
  return request<Notification[]>(`/api/notifications${qs ? `?${qs}` : ''}`);
}

export function fetchUnreadCount(): Promise<{ unread: number }> {
  return request<{ unread: number }>(`/api/notifications/unread-count`);
}

export function markNotificationRead(id: string): Promise<Notification> {
  return request<Notification>(`/api/notifications/${id}/read`, { method: 'PATCH' });
}

export function markAllNotificationsRead(): Promise<{ updated: number }> {
  return request<{ updated: number }>(`/api/notifications/read-all`, { method: 'PATCH' });
}

export function deleteNotification(id: string): Promise<{ id: string }> {
  return request<{ id: string }>(`/api/notifications/${id}`, { method: 'DELETE' });
}

export function clearReadNotifications(): Promise<{ removed: number }> {
  return request<{ removed: number }>(`/api/notifications/read`, { method: 'DELETE' });
}

// ── Auth ────────────────────────────────────────────────────────────────────

export type UserRole = 'ADMIN' | 'MANAGER' | 'STAFF';

export interface AuthUser {
  id: string;
  email: string;
  fullName?: string | null;
  role: UserRole;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput {
  email: string;
  password: string;
  fullName?: string;
}

interface AuthResult {
  accessToken: string;
  user: AuthUser;
}

/** Authenticate, persist the token + user, and return the signed-in user. */
export async function login(input: LoginInput): Promise<AuthUser> {
  const res = await request<AuthResult>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  setToken(res.accessToken);
  setStoredUser(res.user);
  return res.user;
}

/** Register a new account, persist the token + user, and return the new user. */
export async function register(input: RegisterInput): Promise<AuthUser> {
  const res = await request<AuthResult>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  setToken(res.accessToken);
  setStoredUser(res.user);
  return res.user;
}

/** Resolve the current user from a stored token (validates it against the API). */
export function fetchMe(): Promise<AuthUser> {
  return request<AuthUser>('/api/auth/me');
}

/** Clear the stored token + user. The caller handles any redirect. */
export function logout(): void {
  clearAuth();
}
