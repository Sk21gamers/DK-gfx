import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  GoogleAuthProvider,
  reauthenticateWithCredential,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  ADMIN_AUTH_KEY,
  ADMIN_OWNER_EMAIL,
  auth,
  db,
  handleFirestoreError,
  OperationType,
  testConnection,
} from './firebase';
import {
  DEFAULT_FAQS,
  DEFAULT_PORTFOLIO_ITEMS,
  DEFAULT_SERVICES,
  DEFAULT_SITE_CONFIG,
  DEFAULT_TESTIMONIALS,
  generateOrderCode,
  mergeSiteConfig,
  sanitizeSiteConfigForWrite,
} from './defaults';
import { deleteMediaAssetIfManaged } from './media';
import type { FaqItem, OrderItem, PortfolioItem, ServiceItem, SiteConfig, TestimonialItem } from '../types';

export interface PublicPortfolioSnapshot {
  siteConfig: SiteConfig;
  portfolio: PortfolioItem[];
  testimonials: TestimonialItem[];
  services: ServiceItem[];
  faqs: FaqItem[];
}

export interface AdminDashboardSnapshot extends PublicPortfolioSnapshot {
  orders: OrderItem[];
}

function mapPortfolioDoc(id: string, raw: Record<string, unknown>): PortfolioItem {
  return {
    id,
    title: String(raw.title ?? ''),
    category: String(raw.category ?? 'Selected'),
    row_group: [1, 2, 3].includes(Number(raw.row_group)) ? Number(raw.row_group) : 1,
    image_url: String(raw.image_url ?? ''),
    sort_order: Number.isFinite(Number(raw.sort_order)) ? Number(raw.sort_order) : 0,
  };
}

function mapTestimonialDoc(id: string, raw: Record<string, unknown>): TestimonialItem {
  return {
    id,
    client_name: String(raw.client_name ?? ''),
    client_role: String(raw.client_role ?? ''),
    rating: Math.min(5, Math.max(1, Number(raw.rating || 5))),
    review_text: String(raw.review_text ?? ''),
    avatar_url: String(raw.avatar_url ?? ''),
    is_sample: Number(raw.is_sample || 0) === 1 ? 1 : 0,
    sort_order: Number.isFinite(Number(raw.sort_order)) ? Number(raw.sort_order) : 0,
  };
}

function mapServiceDoc(id: string, raw: Record<string, unknown>): ServiceItem {
  const icon = String(raw.icon ?? 'sparkles');
  return {
    id,
    title: String(raw.title ?? ''),
    description: String(raw.description ?? ''),
    icon: ['gamepad', 'cube', 'layers', 'sparkles'].includes(icon)
      ? (icon as ServiceItem['icon'])
      : 'sparkles',
    service_option: String(raw.service_option || raw.title || ''),
    sort_order: Number.isFinite(Number(raw.sort_order)) ? Number(raw.sort_order) : 0,
  };
}

function mapFaqDoc(id: string, raw: Record<string, unknown>): FaqItem {
  return {
    id,
    question: String(raw.question ?? ''),
    answer: String(raw.answer ?? ''),
    sort_order: Number.isFinite(Number(raw.sort_order)) ? Number(raw.sort_order) : 0,
  };
}

function mapOrderDoc(id: string, raw: Record<string, unknown>): OrderItem {
  const status = String(raw.status ?? 'new');
  return {
    id,
    order_code: String(raw.order_code ?? ''),
    full_name: String(raw.full_name ?? ''),
    contact: String(raw.contact ?? ''),
    service: String(raw.service ?? ''),
    status: (['new', 'in_progress', 'completed', 'archived'].includes(status)
      ? status
      : 'new') as OrderItem['status'],
    createdAt: (raw.createdAt as OrderItem['createdAt']) ?? null,
    updatedAt: (raw.updatedAt as OrderItem['updatedAt']) ?? null,
  };
}

export function getFirebaseAuthErrorCode(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err && typeof (err as { code: unknown }).code === 'string') {
    return (err as { code: string }).code;
  }
  const msg = err instanceof Error ? err.message : String(err || '');
  const match = /(auth\/[a-z0-9\-]+)/i.exec(msg);
  return match ? match[1].toLowerCase() : '';
}

/**
 * Checks Firestore directly from server (never cached) whether the permanent
 * owner password lock has already been created. Throws on network failure so
 * the UI NEVER falsely falls back to "Set Admin Password".
 */
export async function checkAdminLockStatus(): Promise<{ exists: boolean; ownerUid: string | null }> {
  await testConnection();
  const snap = await getDocFromServer(doc(db, 'adminLock', 'owner'));
  if (!snap.exists()) {
    return { exists: false, ownerUid: null };
  }
  const ownerUid = String(snap.data()?.ownerUid || '') || null;
  return { exists: true, ownerUid };
}

export async function isUidAuthorizedAdmin(
  uid: string,
  email?: string | null,
  emailVerified?: boolean
): Promise<boolean> {
  if (email && emailVerified && email.toLowerCase() === ADMIN_OWNER_EMAIL.toLowerCase()) {
    return true;
  }
  try {
    const lockSnap = await getDocFromServer(doc(db, 'adminLock', 'owner'));
    if (lockSnap.exists() && String(lockSnap.data()?.ownerUid || '') === uid) {
      return true;
    }
    const adminSnap = await getDoc(doc(db, 'admins', uid));
    return adminSnap.exists();
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'adminLock/owner');
  }
}

async function seedFirestoreOnceIfEmpty(): Promise<void> {
  const configRef = doc(db, 'siteConfig', 'main');
  const existingConfig = await getDocFromServer(configRef);
  if (existingConfig.exists()) return;

  const batch = writeBatch(db);
  batch.set(configRef, {
    ...sanitizeSiteConfigForWrite(DEFAULT_SITE_CONFIG),
    updatedAt: serverTimestamp(),
  });

  // Check if portfolio is already seeded before inserting defaults
  const existingPortfolio = await getDocs(
    query(collection(db, 'portfolio'), where('sort_order', '>=', -1000), limit(1))
  );
  if (existingPortfolio.empty) {
    for (const item of DEFAULT_PORTFOLIO_ITEMS) {
      batch.set(doc(db, 'portfolio', item.id), {
        title: item.title.slice(0, 120),
        category: item.category.slice(0, 40),
        row_group: item.row_group,
        image_url: item.image_url,
        sort_order: item.sort_order,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  }

  const existingTestimonials = await getDocs(
    query(collection(db, 'testimonials'), where('sort_order', '>=', -1000), limit(1))
  );
  if (existingTestimonials.empty) {
    for (const item of DEFAULT_TESTIMONIALS) {
      batch.set(doc(db, 'testimonials', item.id), {
        client_name: item.client_name.slice(0, 100),
        client_role: item.client_role.slice(0, 100),
        rating: item.rating,
        review_text: item.review_text.slice(0, 800),
        avatar_url: item.avatar_url || '',
        is_sample: item.is_sample === 1 ? 1 : 0,
        sort_order: item.sort_order,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  }

  const existingServices = await getDocs(
    query(collection(db, 'services'), where('sort_order', '>=', -1000), limit(1))
  );
  if (existingServices.empty) {
    for (const svc of DEFAULT_SERVICES) {
      batch.set(doc(db, 'services', svc.id), {
        title: svc.title.slice(0, 120),
        description: svc.description.slice(0, 500),
        icon: svc.icon,
        service_option: svc.service_option.slice(0, 80),
        sort_order: svc.sort_order,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  }

  const existingFaqs = await getDocs(
    query(collection(db, 'faqs'), where('sort_order', '>=', -1000), limit(1))
  );
  if (existingFaqs.empty) {
    for (const faq of DEFAULT_FAQS) {
      batch.set(doc(db, 'faqs', faq.id), {
        question: faq.question.slice(0, 240),
        answer: faq.answer.slice(0, 1000),
        sort_order: faq.sort_order,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'siteConfig/main');
  }
}

/**
 * One-time permanent admin setup. Creates the Firebase Auth user with the
 * opaque internal key + owner password, atomically locks adminLock/owner
 * (immutable), and seeds Firestore once.
 */
export async function claimAdminOwnerOnce(password: string): Promise<void> {
  await setPersistence(auth, browserLocalPersistence);
  let uid = '';

  try {
    const cred = await createUserWithEmailAndPassword(auth, ADMIN_AUTH_KEY, password);
    uid = cred.user.uid;
  } catch (err) {
    if (getFirebaseAuthErrorCode(err) === 'auth/email-already-in-use') {
      // Recover cleanly if account was created earlier before lock doc committed
      const cred = await signInWithEmailAndPassword(auth, ADMIN_AUTH_KEY, password);
      uid = cred.user.uid;
    } else {
      throw err;
    }
  }

  const lockRef = doc(db, 'adminLock', 'owner');
  const lockSnap = await getDocFromServer(lockRef);
  if (!lockSnap.exists()) {
    try {
      await setDoc(lockRef, {
        ownerUid: uid,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'adminLock/owner');
    }
  } else if (String(lockSnap.data()?.ownerUid || '') !== uid) {
    await signOut(auth);
    throw new Error('Admin password is already locked by another session.');
  }

  await seedFirestoreOnceIfEmpty();
}

export async function signInWithGoogleAdmin(): Promise<void> {
  await testConnection();
  await setPersistence(auth, browserLocalPersistence);
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  const allowed = await isUidAuthorizedAdmin(
    cred.user.uid,
    cred.user.email,
    cred.user.emailVerified
  );
  if (!allowed) {
    await signOut(auth);
    throw new Error(
      `Access denied for ${cred.user.email || 'this account'}. Please sign in with ${ADMIN_OWNER_EMAIL}.`
    );
  }
  await seedFirestoreOnceIfEmpty();
}

export async function signInAdmin(password: string): Promise<void> {
  await setPersistence(auth, browserLocalPersistence);
  const cred = await signInWithEmailAndPassword(auth, ADMIN_AUTH_KEY, password);
  const allowed = await isUidAuthorizedAdmin(
    cred.user.uid,
    cred.user.email,
    cred.user.emailVerified
  );
  if (!allowed) {
    await signOut(auth);
    throw new Error('This account does not have admin access.');
  }
  await seedFirestoreOnceIfEmpty();
}

export async function signOutAdmin(): Promise<void> {
  await signOut(auth);
}

export async function changeAdminPassword(currentPassword: string, newPassword: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Not signed in.');
  const credential = EmailAuthProvider.credential(ADMIN_AUTH_KEY, currentPassword);
  await reauthenticateWithCredential(user, credential);
  await updatePassword(user, newPassword);
}

/**
 * Live public subscription for PortfolioClient.
 * Falls back smoothly to DEFAULT_* only before first-time admin setup/seed.
 * Once siteConfig/main exists in Firestore, public site mirrors exact cloud lists (even if emptied).
 */
export function subscribePublicPortfolio(callbacks: {
  onConfig: (config: SiteConfig) => void;
  onPortfolio: (items: PortfolioItem[]) => void;
  onTestimonials: (items: TestimonialItem[]) => void;
  onServices: (items: ServiceItem[]) => void;
  onFaqs: (items: FaqItem[]) => void;
  onReady: () => void;
}): () => void {
  void testConnection();
  const unsubs: Unsubscribe[] = [];
  let seenConfig = false;
  let seenPortfolio = false;
  let seenTestimonials = false;
  let seenServices = false;
  let seenFaqs = false;
  let readyFired = false;

  let hasCloudConfig = false;
  let latestPortfolio: PortfolioItem[] | null = null;
  let latestTestimonials: TestimonialItem[] | null = null;
  let latestServices: ServiceItem[] | null = null;
  let latestFaqs: FaqItem[] | null = null;

  const checkReady = () => {
    if (!readyFired && seenConfig && seenPortfolio && seenTestimonials && seenServices && seenFaqs) {
      readyFired = true;
      callbacks.onReady();
    }
  };

  const emitCollections = () => {
    if (latestPortfolio !== null) {
      callbacks.onPortfolio(
        latestPortfolio.length > 0 || hasCloudConfig ? latestPortfolio : DEFAULT_PORTFOLIO_ITEMS
      );
    }
    if (latestTestimonials !== null) {
      callbacks.onTestimonials(
        latestTestimonials.length > 0 || hasCloudConfig ? latestTestimonials : DEFAULT_TESTIMONIALS
      );
    }
    if (latestServices !== null) {
      callbacks.onServices(
        latestServices.length > 0 || hasCloudConfig ? latestServices : DEFAULT_SERVICES
      );
    }
    if (latestFaqs !== null) {
      callbacks.onFaqs(latestFaqs.length > 0 || hasCloudConfig ? latestFaqs : DEFAULT_FAQS);
    }
  };

  unsubs.push(
    onSnapshot(
      doc(db, 'siteConfig', 'main'),
      (snap) => {
        hasCloudConfig = snap.exists();
        if (snap.exists()) {
          callbacks.onConfig(mergeSiteConfig(snap.data() as Partial<SiteConfig>));
        } else {
          callbacks.onConfig(DEFAULT_SITE_CONFIG);
        }
        emitCollections();
        if (!seenConfig) {
          seenConfig = true;
          checkReady();
        }
      },
      (err) => {
        console.error('siteConfig listener error:', err);
        if (!seenConfig) {
          seenConfig = true;
          checkReady();
        }
      }
    )
  );

  unsubs.push(
    onSnapshot(
      query(
        collection(db, 'portfolio'),
        where('sort_order', '>=', -1000),
        orderBy('sort_order', 'asc'),
        limit(120)
      ),
      (snap) => {
        latestPortfolio = snap.docs.map((d) =>
          mapPortfolioDoc(d.id, d.data() as Record<string, unknown>)
        );
        callbacks.onPortfolio(
          latestPortfolio.length > 0 || hasCloudConfig ? latestPortfolio : DEFAULT_PORTFOLIO_ITEMS
        );
        if (!seenPortfolio) {
          seenPortfolio = true;
          checkReady();
        }
      },
      (err) => {
        console.error('portfolio listener error:', err);
        if (!seenPortfolio) {
          seenPortfolio = true;
          checkReady();
        }
      }
    )
  );

  unsubs.push(
    onSnapshot(
      query(
        collection(db, 'testimonials'),
        where('sort_order', '>=', -1000),
        orderBy('sort_order', 'asc'),
        limit(60)
      ),
      (snap) => {
        latestTestimonials = snap.docs.map((d) =>
          mapTestimonialDoc(d.id, d.data() as Record<string, unknown>)
        );
        callbacks.onTestimonials(
          latestTestimonials.length > 0 || hasCloudConfig
            ? latestTestimonials
            : DEFAULT_TESTIMONIALS
        );
        if (!seenTestimonials) {
          seenTestimonials = true;
          checkReady();
        }
      },
      (err) => {
        console.error('testimonials listener error:', err);
        if (!seenTestimonials) {
          seenTestimonials = true;
          checkReady();
        }
      }
    )
  );

  unsubs.push(
    onSnapshot(
      query(
        collection(db, 'services'),
        where('sort_order', '>=', -1000),
        orderBy('sort_order', 'asc'),
        limit(50)
      ),
      (snap) => {
        latestServices = snap.docs.map((d) =>
          mapServiceDoc(d.id, d.data() as Record<string, unknown>)
        );
        callbacks.onServices(
          latestServices.length > 0 || hasCloudConfig ? latestServices : DEFAULT_SERVICES
        );
        if (!seenServices) {
          seenServices = true;
          checkReady();
        }
      },
      (err) => {
        console.error('services listener error:', err);
        if (!seenServices) {
          seenServices = true;
          checkReady();
        }
      }
    )
  );

  unsubs.push(
    onSnapshot(
      query(
        collection(db, 'faqs'),
        where('sort_order', '>=', -1000),
        orderBy('sort_order', 'asc'),
        limit(100)
      ),
      (snap) => {
        latestFaqs = snap.docs.map((d) => mapFaqDoc(d.id, d.data() as Record<string, unknown>));
        callbacks.onFaqs(latestFaqs.length > 0 || hasCloudConfig ? latestFaqs : DEFAULT_FAQS);
        if (!seenFaqs) {
          seenFaqs = true;
          checkReady();
        }
      },
      (err) => {
        console.error('faqs listener error:', err);
        if (!seenFaqs) {
          seenFaqs = true;
          checkReady();
        }
      }
    )
  );

  return () => {
    for (const u of unsubs) u();
  };
}

export async function loadAdminDashboardData(): Promise<AdminDashboardSnapshot> {
  try {
    const [configSnap, portfolioSnap, testimonialsSnap, servicesSnap, faqsSnap, ordersSnap] =
      await Promise.all([
        getDoc(doc(db, 'siteConfig', 'main')),
        getDocs(
          query(
            collection(db, 'portfolio'),
            where('sort_order', '>=', -1000),
            orderBy('sort_order', 'asc'),
            limit(200)
          )
        ),
        getDocs(
          query(
            collection(db, 'testimonials'),
            where('sort_order', '>=', -1000),
            orderBy('sort_order', 'asc'),
            limit(100)
          )
        ),
        getDocs(
          query(
            collection(db, 'services'),
            where('sort_order', '>=', -1000),
            orderBy('sort_order', 'asc'),
            limit(50)
          )
        ),
        getDocs(
          query(
            collection(db, 'faqs'),
            where('sort_order', '>=', -1000),
            orderBy('sort_order', 'asc'),
            limit(100)
          )
        ),
        getDocs(query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(200))),
      ]);

    return {
      siteConfig: configSnap.exists()
        ? mergeSiteConfig(configSnap.data() as Partial<SiteConfig>)
        : DEFAULT_SITE_CONFIG,
      portfolio: portfolioSnap.docs.map((d) => mapPortfolioDoc(d.id, d.data() as Record<string, unknown>)),
      testimonials: testimonialsSnap.docs.map((d) =>
        mapTestimonialDoc(d.id, d.data() as Record<string, unknown>)
      ),
      services: servicesSnap.docs.map((d) => mapServiceDoc(d.id, d.data() as Record<string, unknown>)),
      faqs: faqsSnap.docs.map((d) => mapFaqDoc(d.id, d.data() as Record<string, unknown>)),
      orders: ordersSnap.docs.map((d) => mapOrderDoc(d.id, d.data() as Record<string, unknown>)),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'admin-dashboard');
  }
}

export async function saveSiteConfigCloud(nextConfig: SiteConfig): Promise<SiteConfig> {
  const payload = sanitizeSiteConfigForWrite(nextConfig);
  try {
    await setDoc(doc(db, 'siteConfig', 'main'), {
      ...payload,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'siteConfig/main');
  }
  return mergeSiteConfig(payload);
}

export async function saveCategoriesCloud(current: SiteConfig, categories: string[]): Promise<SiteConfig> {
  return saveSiteConfigCloud({ ...current, categories });
}

export async function addPortfolioCloud(input: Omit<PortfolioItem, 'id'>): Promise<PortfolioItem> {
  const payload = {
    title: input.title.trim().slice(0, 120),
    category: (input.category.trim() || 'Selected').slice(0, 40),
    row_group: [1, 2, 3].includes(Number(input.row_group)) ? Number(input.row_group) : 1,
    image_url: input.image_url.trim().slice(0, 1000),
    sort_order: Math.max(-1000, Math.min(10000, Number.isFinite(Number(input.sort_order)) ? Number(input.sort_order) : 0)),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    const ref = await addDoc(collection(db, 'portfolio'), payload);
    return {
      id: ref.id,
      title: payload.title,
      category: payload.category,
      row_group: payload.row_group,
      image_url: payload.image_url,
      sort_order: payload.sort_order,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'portfolio');
  }
}

export async function updatePortfolioCloud(item: PortfolioItem, previousImageUrl?: string): Promise<void> {
  const path = `portfolio/${item.id}`;
  try {
    await updateDoc(doc(db, 'portfolio', item.id), {
      title: item.title.trim().slice(0, 120),
      category: (item.category.trim() || 'Selected').slice(0, 40),
      row_group: [1, 2, 3].includes(Number(item.row_group)) ? Number(item.row_group) : 1,
      image_url: item.image_url.trim().slice(0, 1000),
      sort_order: Math.max(-1000, Math.min(10000, Number.isFinite(Number(item.sort_order)) ? Number(item.sort_order) : 0)),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
  if (previousImageUrl && previousImageUrl !== item.image_url) {
    await deleteMediaAssetIfManaged(previousImageUrl);
  }
}

export async function deletePortfolioCloud(item: PortfolioItem): Promise<void> {
  const path = `portfolio/${item.id}`;
  try {
    await deleteDoc(doc(db, 'portfolio', item.id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
  await deleteMediaAssetIfManaged(item.image_url);
}

export async function addTestimonialCloud(input: Omit<TestimonialItem, 'id'>): Promise<TestimonialItem> {
  const payload = {
    client_name: input.client_name.trim().slice(0, 100),
    client_role: input.client_role.trim().slice(0, 100),
    rating: Math.min(5, Math.max(1, Number(input.rating || 5))),
    review_text: input.review_text.trim().slice(0, 800),
    avatar_url: (input.avatar_url || '').trim().slice(0, 1000),
    is_sample: input.is_sample === 1 ? 1 : 0,
    sort_order: Math.max(-1000, Math.min(10000, Number.isFinite(Number(input.sort_order)) ? Number(input.sort_order) : 0)),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    const ref = await addDoc(collection(db, 'testimonials'), payload);
    return { id: ref.id, ...payload };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'testimonials');
  }
}

export async function updateTestimonialCloud(item: TestimonialItem): Promise<void> {
  const path = `testimonials/${item.id}`;
  try {
    await updateDoc(doc(db, 'testimonials', item.id), {
      client_name: item.client_name.trim().slice(0, 100),
      client_role: item.client_role.trim().slice(0, 100),
      rating: Math.min(5, Math.max(1, Number(item.rating || 5))),
      review_text: item.review_text.trim().slice(0, 800),
      avatar_url: (item.avatar_url || '').trim().slice(0, 1000),
      is_sample: item.is_sample === 1 ? 1 : 0,
      sort_order: Math.max(-1000, Math.min(10000, Number.isFinite(Number(item.sort_order)) ? Number(item.sort_order) : 0)),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteTestimonialCloud(id: string): Promise<void> {
  const path = `testimonials/${id}`;
  try {
    await deleteDoc(doc(db, 'testimonials', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function addServiceCloud(input: Omit<ServiceItem, 'id'>): Promise<ServiceItem> {
  const payload = {
    title: input.title.trim().slice(0, 120),
    description: input.description.trim().slice(0, 500),
    icon: input.icon,
    service_option: (input.service_option || input.title).trim().slice(0, 80),
    sort_order: Math.max(-1000, Math.min(10000, Number.isFinite(Number(input.sort_order)) ? Number(input.sort_order) : 0)),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    const ref = await addDoc(collection(db, 'services'), payload);
    return { id: ref.id, ...payload };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'services');
  }
}

export async function updateServiceCloud(svc: ServiceItem): Promise<void> {
  const path = `services/${svc.id}`;
  try {
    await updateDoc(doc(db, 'services', svc.id), {
      title: svc.title.trim().slice(0, 120),
      description: svc.description.trim().slice(0, 500),
      icon: svc.icon,
      service_option: (svc.service_option || svc.title).trim().slice(0, 80),
      sort_order: Math.max(-1000, Math.min(10000, Number.isFinite(Number(svc.sort_order)) ? Number(svc.sort_order) : 0)),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteServiceCloud(id: string): Promise<void> {
  const path = `services/${id}`;
  try {
    await deleteDoc(doc(db, 'services', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function addFaqCloud(input: Omit<FaqItem, 'id'>): Promise<FaqItem> {
  const payload = {
    question: input.question.trim().slice(0, 240),
    answer: input.answer.trim().slice(0, 1000),
    sort_order: Math.max(-1000, Math.min(10000, Number.isFinite(Number(input.sort_order)) ? Number(input.sort_order) : 0)),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    const ref = await addDoc(collection(db, 'faqs'), payload);
    return { id: ref.id, ...payload };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'faqs');
  }
}

export async function updateFaqCloud(faq: FaqItem): Promise<void> {
  const path = `faqs/${faq.id}`;
  try {
    await updateDoc(doc(db, 'faqs', faq.id), {
      question: faq.question.trim().slice(0, 240),
      answer: faq.answer.trim().slice(0, 1000),
      sort_order: Math.max(-1000, Math.min(10000, Number.isFinite(Number(faq.sort_order)) ? Number(faq.sort_order) : 0)),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteFaqCloud(id: string): Promise<void> {
  const path = `faqs/${id}`;
  try {
    await deleteDoc(doc(db, 'faqs', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function updateOrderStatusCloud(id: string, status: OrderItem['status']): Promise<void> {
  const path = `orders/${id}`;
  try {
    await updateDoc(doc(db, 'orders', id), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteOrderCloud(id: string): Promise<void> {
  const path = `orders/${id}`;
  try {
    await deleteDoc(doc(db, 'orders', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function submitOrderCloud(input: {
  fullName: string;
  contact: string;
  service: string;
}): Promise<{ orderCode: string }> {
  const full_name = input.fullName.trim().slice(0, 100);
  const contact = input.contact.trim().slice(0, 100);
  const service = input.service.trim().slice(0, 80);

  if (full_name.length < 2) {
    throw new Error('Please enter your full name (at least 2 characters).');
  }
  if (contact.length < 3) {
    throw new Error('Please enter a valid Instagram ID or WhatsApp number.');
  }
  if (!service) {
    throw new Error('Please select a project or service type.');
  }

  const order_code = generateOrderCode();
  try {
    await addDoc(collection(db, 'orders'), {
      order_code,
      full_name,
      contact,
      service,
      status: 'new',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { orderCode: order_code };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'orders');
  }
}
