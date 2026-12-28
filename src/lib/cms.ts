import {
  DEFAULT_FAQS,
  DEFAULT_PORTFOLIO_ITEMS,
  DEFAULT_SERVICES,
  DEFAULT_SITE_CONFIG,
  DEFAULT_TESTIMONIALS,
  mergeSiteConfig,
  sanitizeSiteConfigForWrite,
} from './defaults';
import type { FaqItem, OrderItem, PortfolioItem, ServiceItem, SiteConfig, TestimonialItem } from '../types';

const ADMIN_TOKEN_KEY = 'dkgfx_admin_token';

export interface GitHubSyncStatus {
  enabled: boolean;
  repo: string;
  branch: string;
  path: string;
  lastSyncedAt: string | null;
  lastError: string | null;
}

export interface AdminSessionStatus {
  authenticated: boolean;
  setupRequired: boolean;
  envManaged: boolean;
  githubSync?: GitHubSyncStatus;
}

export interface PublicPortfolioSnapshot {
  siteConfig: SiteConfig;
  portfolio: PortfolioItem[];
  testimonials: TestimonialItem[];
  services: ServiceItem[];
  faqs: FaqItem[];
}

export interface AdminDashboardSnapshot extends PublicPortfolioSnapshot {
  orders: OrderItem[];
  githubSync?: GitHubSyncStatus;
}

function getStoredToken(): string {
  try {
    return window.localStorage.getItem(ADMIN_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

function saveStoredToken(token: string | undefined): void {
  if (!token) return;
  try {
    window.localStorage.setItem(ADMIN_TOKEN_KEY, token);
  } catch {
    // Ignore storage quota errors
  }
}

function clearStoredToken(): void {
  try {
    window.localStorage.removeItem(ADMIN_TOKEN_KEY);
  } catch {
    // Ignore
  }
}

async function apiJson<T>(url: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'X-Requested-With': 'fetch',
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token && !headers.Authorization) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(url, {
    credentials: 'include',
    cache: 'no-store',
    ...options,
    headers,
  });

  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    if (res.status === 401 && url.startsWith('/api/admin/') && !url.endsWith('/login') && !url.endsWith('/session')) {
      clearStoredToken();
    }
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data;
}

function mapPortfolioItem(raw: Record<string, unknown>): PortfolioItem {
  return {
    id: String(raw.id ?? ''),
    title: String(raw.title ?? ''),
    category: String(raw.category ?? 'Selected'),
    row_group: [1, 2, 3].includes(Number(raw.row_group)) ? Number(raw.row_group) : 1,
    image_url: String(raw.image_url ?? ''),
    sort_order: Number.isFinite(Number(raw.sort_order)) ? Number(raw.sort_order) : 0,
  };
}

function mapTestimonialItem(raw: Record<string, unknown>): TestimonialItem {
  return {
    id: String(raw.id ?? ''),
    client_name: String(raw.client_name ?? ''),
    client_role: String(raw.client_role ?? ''),
    rating: Math.min(5, Math.max(1, Number(raw.rating || 5))),
    review_text: String(raw.review_text ?? ''),
    avatar_url: String(raw.avatar_url ?? ''),
    is_sample: Number(raw.is_sample || 0) === 1 ? 1 : 0,
    sort_order: Number.isFinite(Number(raw.sort_order)) ? Number(raw.sort_order) : 0,
  };
}

function mapServiceItem(raw: Record<string, unknown>): ServiceItem {
  const icon = String(raw.icon ?? 'sparkles');
  return {
    id: String(raw.id ?? ''),
    title: String(raw.title ?? ''),
    description: String(raw.description ?? ''),
    icon: ['gamepad', 'cube', 'layers', 'sparkles'].includes(icon)
      ? (icon as ServiceItem['icon'])
      : 'sparkles',
    service_option: String(raw.service_option || raw.title || ''),
    sort_order: Number.isFinite(Number(raw.sort_order)) ? Number(raw.sort_order) : 0,
  };
}

function mapFaqItem(raw: Record<string, unknown>): FaqItem {
  return {
    id: String(raw.id ?? ''),
    question: String(raw.question ?? ''),
    answer: String(raw.answer ?? ''),
    sort_order: Number.isFinite(Number(raw.sort_order)) ? Number(raw.sort_order) : 0,
  };
}

function mapOrderItem(raw: Record<string, unknown>): OrderItem {
  const status = String(raw.status ?? 'new');
  return {
    id: String(raw.id ?? ''),
    order_code: String(raw.order_code ?? ''),
    full_name: String(raw.full_name ?? ''),
    contact: String(raw.contact ?? ''),
    service: String(raw.service ?? ''),
    status: (['new', 'in_progress', 'completed', 'archived'].includes(status)
      ? status
      : 'new') as OrderItem['status'],
    createdAt: (raw.createdAt ?? raw.created_at ?? null) as OrderItem['createdAt'],
    updatedAt: (raw.updatedAt ?? null) as OrderItem['updatedAt'],
  };
}

// ---------- Admin Authentication ----------

export async function getAdminSessionStatus(): Promise<AdminSessionStatus> {
  return apiJson<AdminSessionStatus>('/api/admin/session');
}

export async function setupAdminPasswordOnce(password: string): Promise<void> {
  const res = await apiJson<{ ok: boolean; token?: string }>('/api/admin/setup', {
    method: 'POST',
    body: JSON.stringify({ password }),
  });
  saveStoredToken(res.token);
}

export async function signInAdmin(password: string): Promise<void> {
  const res = await apiJson<{ ok: boolean; token?: string }>('/api/admin/login', {
    method: 'POST',
    body: JSON.stringify({ password }),
  });
  saveStoredToken(res.token);
}

export async function signOutAdmin(): Promise<void> {
  try {
    await apiJson<{ ok: boolean }>('/api/admin/logout', { method: 'POST' });
  } finally {
    clearStoredToken();
  }
}

export async function changeAdminPassword(currentPassword: string, newPassword: string): Promise<void> {
  await apiJson<{ ok: boolean }>('/api/admin/password', {
    method: 'PUT',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}

// ---------- Live Public Subscription ----------

interface ApiPortfolioPayload {
  siteConfig?: Partial<SiteConfig>;
  categories?: string[];
  portfolio?: Record<string, unknown>[];
  testimonials?: Record<string, unknown>[];
  services?: Record<string, unknown>[];
  faqs?: Record<string, unknown>[];
}

export function subscribePublicPortfolio(callbacks: {
  onConfig: (config: SiteConfig) => void;
  onPortfolio: (items: PortfolioItem[]) => void;
  onTestimonials: (items: TestimonialItem[]) => void;
  onServices: (items: ServiceItem[]) => void;
  onFaqs: (items: FaqItem[]) => void;
  onReady: () => void;
}): () => void {
  let active = true;
  let readyFired = false;

  const fetchLatest = async () => {
    try {
      const payload = await apiJson<ApiPortfolioPayload>('/api/portfolio-data');
      if (!active) return;
      const merged = mergeSiteConfig({
        ...(payload.siteConfig || DEFAULT_SITE_CONFIG),
        categories: payload.categories?.length
          ? payload.categories
          : payload.siteConfig?.categories || DEFAULT_SITE_CONFIG.categories,
      });
      callbacks.onConfig(merged);
      callbacks.onPortfolio(
        Array.isArray(payload.portfolio) ? payload.portfolio.map(mapPortfolioItem) : DEFAULT_PORTFOLIO_ITEMS
      );
      callbacks.onTestimonials(
        Array.isArray(payload.testimonials)
          ? payload.testimonials.map(mapTestimonialItem)
          : DEFAULT_TESTIMONIALS
      );
      callbacks.onServices(
        Array.isArray(payload.services) ? payload.services.map(mapServiceItem) : DEFAULT_SERVICES
      );
      callbacks.onFaqs(
        Array.isArray(payload.faqs) ? payload.faqs.map(mapFaqItem) : DEFAULT_FAQS
      );
    } catch (err) {
      console.error('Failed to load portfolio data:', err);
    } finally {
      if (active && !readyFired) {
        readyFired = true;
        callbacks.onReady();
      }
    }
  };

  void fetchLatest();

  let eventSource: EventSource | null = null;
  if (typeof EventSource !== 'undefined') {
    try {
      eventSource = new EventSource('/api/portfolio-events');
      eventSource.addEventListener('update', () => {
        void fetchLatest();
      });
    } catch {
      // Fall back smoothly to focus + periodic polling
    }
  }

  let broadcast: BroadcastChannel | null = null;
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      broadcast = new BroadcastChannel('dkgfx-portfolio-sync');
      broadcast.onmessage = () => {
        void fetchLatest();
      };
    } catch {
      // Ignore BroadcastChannel errors
    }
  }

  const onFocus = () => {
    if (document.visibilityState === 'visible') {
      void fetchLatest();
    }
  };
  window.addEventListener('focus', onFocus);
  document.addEventListener('visibilitychange', onFocus);

  const backupPoll = window.setInterval(() => {
    if (document.visibilityState === 'visible') {
      void fetchLatest();
    }
  }, 20000);

  return () => {
    active = false;
    eventSource?.close();
    broadcast?.close();
    window.removeEventListener('focus', onFocus);
    document.removeEventListener('visibilitychange', onFocus);
    window.clearInterval(backupPoll);
  };
}

// ---------- Admin CMS Operations ----------

export async function loadAdminDashboardData(): Promise<AdminDashboardSnapshot> {
  const payload = await apiJson<{
    siteConfig?: Partial<SiteConfig>;
    categories?: string[];
    portfolio?: Record<string, unknown>[];
    testimonials?: Record<string, unknown>[];
    services?: Record<string, unknown>[];
    faqs?: Record<string, unknown>[];
    orders?: Record<string, unknown>[];
    githubSync?: GitHubSyncStatus;
  }>('/api/admin/dashboard');

  return {
    siteConfig: mergeSiteConfig({
      ...(payload.siteConfig || DEFAULT_SITE_CONFIG),
      categories: payload.categories?.length
        ? payload.categories
        : payload.siteConfig?.categories || DEFAULT_SITE_CONFIG.categories,
    }),
    portfolio: (payload.portfolio || []).map(mapPortfolioItem),
    testimonials: (payload.testimonials || []).map(mapTestimonialItem),
    services: (payload.services || []).map(mapServiceItem),
    faqs: (payload.faqs || []).map(mapFaqItem),
    orders: (payload.orders || []).map(mapOrderItem),
    githubSync: payload.githubSync,
  };
}

export async function saveSiteConfigCloud(nextConfig: SiteConfig): Promise<SiteConfig> {
  const payload = sanitizeSiteConfigForWrite(nextConfig);
  const res = await apiJson<{ ok: boolean; siteConfig: Partial<SiteConfig> }>('/api/admin/site-config', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  return mergeSiteConfig(res.siteConfig || payload);
}

export async function saveCategoriesCloud(current: SiteConfig, categories: string[]): Promise<SiteConfig> {
  const res = await apiJson<{ ok: boolean; categories: string[] }>('/api/admin/categories', {
    method: 'PUT',
    body: JSON.stringify({ categories }),
  });
  return mergeSiteConfig({ ...current, categories: res.categories || categories });
}

export async function addPortfolioCloud(input: Omit<PortfolioItem, 'id'>): Promise<PortfolioItem> {
  const res = await apiJson<{ ok: boolean; item: Record<string, unknown> }>('/api/admin/portfolio', {
    method: 'POST',
    body: JSON.stringify({
      title: input.title.trim().slice(0, 120),
      category: (input.category.trim() || 'Selected').slice(0, 40),
      row_group: [1, 2, 3].includes(Number(input.row_group)) ? Number(input.row_group) : 1,
      image_url: input.image_url.trim().slice(0, 1000),
      sort_order: Number.isFinite(Number(input.sort_order)) ? Number(input.sort_order) : 0,
    }),
  });
  return mapPortfolioItem(res.item);
}

export async function updatePortfolioCloud(item: PortfolioItem): Promise<PortfolioItem> {
  const res = await apiJson<{ ok: boolean; item: Record<string, unknown> }>(
    `/api/admin/portfolio/${encodeURIComponent(item.id)}`,
    {
      method: 'PUT',
      body: JSON.stringify({
        title: item.title.trim().slice(0, 120),
        category: (item.category.trim() || 'Selected').slice(0, 40),
        row_group: [1, 2, 3].includes(Number(item.row_group)) ? Number(item.row_group) : 1,
        image_url: item.image_url.trim().slice(0, 1000),
        sort_order: Number.isFinite(Number(item.sort_order)) ? Number(item.sort_order) : 0,
      }),
    }
  );
  return mapPortfolioItem(res.item);
}

export async function deletePortfolioCloud(item: PortfolioItem): Promise<void> {
  await apiJson<{ ok: boolean }>(`/api/admin/portfolio/${encodeURIComponent(item.id)}`, {
    method: 'DELETE',
  });
}

export async function addTestimonialCloud(input: Omit<TestimonialItem, 'id'>): Promise<TestimonialItem> {
  const res = await apiJson<{ ok: boolean; testimonial: Record<string, unknown> }>('/api/admin/testimonials', {
    method: 'POST',
    body: JSON.stringify({
      client_name: input.client_name.trim().slice(0, 100),
      client_role: input.client_role.trim().slice(0, 100),
      rating: Math.min(5, Math.max(1, Number(input.rating || 5))),
      review_text: input.review_text.trim().slice(0, 800),
      avatar_url: (input.avatar_url || '').trim().slice(0, 1000),
      is_sample: input.is_sample === 1 ? 1 : 0,
      sort_order: Number.isFinite(Number(input.sort_order)) ? Number(input.sort_order) : 0,
    }),
  });
  return mapTestimonialItem(res.testimonial);
}

export async function updateTestimonialCloud(item: TestimonialItem): Promise<TestimonialItem> {
  const res = await apiJson<{ ok: boolean; testimonial: Record<string, unknown> }>(
    `/api/admin/testimonials/${encodeURIComponent(item.id)}`,
    {
      method: 'PUT',
      body: JSON.stringify({
        client_name: item.client_name.trim().slice(0, 100),
        client_role: item.client_role.trim().slice(0, 100),
        rating: Math.min(5, Math.max(1, Number(item.rating || 5))),
        review_text: item.review_text.trim().slice(0, 800),
        avatar_url: (item.avatar_url || '').trim().slice(0, 1000),
        is_sample: item.is_sample === 1 ? 1 : 0,
        sort_order: Number.isFinite(Number(item.sort_order)) ? Number(item.sort_order) : 0,
      }),
    }
  );
  return mapTestimonialItem(res.testimonial);
}

export async function deleteTestimonialCloud(id: string): Promise<void> {
  await apiJson<{ ok: boolean }>(`/api/admin/testimonials/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function addServiceCloud(input: Omit<ServiceItem, 'id'>): Promise<ServiceItem> {
  const res = await apiJson<{ ok: boolean; service: Record<string, unknown> }>('/api/admin/services', {
    method: 'POST',
    body: JSON.stringify({
      title: input.title.trim().slice(0, 120),
      description: input.description.trim().slice(0, 500),
      icon: input.icon,
      service_option: (input.service_option || input.title).trim().slice(0, 80),
      sort_order: Number.isFinite(Number(input.sort_order)) ? Number(input.sort_order) : 0,
    }),
  });
  return mapServiceItem(res.service);
}

export async function updateServiceCloud(svc: ServiceItem): Promise<ServiceItem> {
  const res = await apiJson<{ ok: boolean; service: Record<string, unknown> }>(
    `/api/admin/services/${encodeURIComponent(svc.id)}`,
    {
      method: 'PUT',
      body: JSON.stringify({
        title: svc.title.trim().slice(0, 120),
        description: svc.description.trim().slice(0, 500),
        icon: svc.icon,
        service_option: (svc.service_option || svc.title).trim().slice(0, 80),
        sort_order: Number.isFinite(Number(svc.sort_order)) ? Number(svc.sort_order) : 0,
      }),
    }
  );
  return mapServiceItem(res.service);
}

export async function deleteServiceCloud(id: string): Promise<void> {
  await apiJson<{ ok: boolean }>(`/api/admin/services/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function addFaqCloud(input: Omit<FaqItem, 'id'>): Promise<FaqItem> {
  const res = await apiJson<{ ok: boolean; faq: Record<string, unknown> }>('/api/admin/faqs', {
    method: 'POST',
    body: JSON.stringify({
      question: input.question.trim().slice(0, 240),
      answer: input.answer.trim().slice(0, 1000),
      sort_order: Number.isFinite(Number(input.sort_order)) ? Number(input.sort_order) : 0,
    }),
  });
  return mapFaqItem(res.faq);
}

export async function updateFaqCloud(faq: FaqItem): Promise<FaqItem> {
  const res = await apiJson<{ ok: boolean; faq: Record<string, unknown> }>(
    `/api/admin/faqs/${encodeURIComponent(faq.id)}`,
    {
      method: 'PUT',
      body: JSON.stringify({
        question: faq.question.trim().slice(0, 240),
        answer: faq.answer.trim().slice(0, 1000),
        sort_order: Number.isFinite(Number(faq.sort_order)) ? Number(faq.sort_order) : 0,
      }),
    }
  );
  return mapFaqItem(res.faq);
}

export async function deleteFaqCloud(id: string): Promise<void> {
  await apiJson<{ ok: boolean }>(`/api/admin/faqs/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function updateOrderStatusCloud(id: string, status: OrderItem['status']): Promise<void> {
  await apiJson<{ ok: boolean }>(`/api/admin/orders/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify({ status }),
  });
}

export async function deleteOrderCloud(id: string): Promise<void> {
  await apiJson<{ ok: boolean }>(`/api/admin/orders/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function submitOrderCloud(input: {
  fullName: string;
  contact: string;
  service: string;
}): Promise<{ orderCode: string }> {
  const res = await apiJson<{ ok: boolean; orderCode: string }>('/api/orders', {
    method: 'POST',
    body: JSON.stringify({
      fullName: input.fullName.trim().slice(0, 100),
      contact: input.contact.trim().slice(0, 100),
      service: input.service.trim().slice(0, 80),
    }),
  });
  return { orderCode: res.orderCode };
}
