import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Download,
  FileText,
  HelpCircle,
  Image as ImageIcon,
  Inbox,
  Layers,
  Lock,
  LogOut,
  MessageSquareQuote,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Shield,
  Tag,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import CloudImage from './CloudImage';
import {
  addFaqCloud,
  addPortfolioCloud,
  addServiceCloud,
  addTestimonialCloud,
  changeAdminPassword,
  deleteFaqCloud,
  deleteOrderCloud,
  deletePortfolioCloud,
  deleteServiceCloud,
  deleteTestimonialCloud,
  getAdminSessionStatus,
  loadAdminDashboardData,
  saveCategoriesCloud,
  saveSiteConfigCloud,
  setupAdminPasswordOnce,
  signInAdmin,
  signOutAdmin,
  updateFaqCloud,
  updateOrderStatusCloud,
  updatePortfolioCloud,
  updateServiceCloud,
  updateTestimonialCloud,
  type GitHubSyncStatus,
} from '../lib/cms';
import { uploadMediaAsset } from '../lib/media';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_SECTION_ORDER,
  DEFAULT_SITE_CONFIG,
  DK_LOGO_URL,
  mergeSiteConfig,
  normalizeImageUrl,
} from '../lib/defaults';
import {
  applySiteFonts,
  BODY_FONT_OPTIONS,
  BRAND_FONT_OPTIONS,
  ensureAllFontOptionsLoaded,
  FONT_PRESETS,
  getFontPreviewFamily,
  HEADING_FONT_OPTIONS,
} from '../lib/fonts';
import type {
  FaqItem,
  FooterStyle,
  OrderItem,
  PortfolioItem,
  RowDirection,
  SectionId,
  ServiceItem,
  SiteConfig,
  TestimonialItem,
} from '../types';

type AdminTab =
  | 'orders'
  | 'content'
  | 'fonts'
  | 'portfolio'
  | 'testimonials'
  | 'categories'
  | 'services'
  | 'faqs'
  | 'security';

function csvEscape(value: string) {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatDate(ts: OrderItem['createdAt']): string {
  if (!ts) return 'Just now';
  if (typeof ts === 'string') return ts;
  if (typeof ts === 'object' && typeof ts.seconds === 'number') {
    return new Date(ts.seconds * 1000).toLocaleString();
  }
  return 'Just now';
}

function broadcastSync(reason: string) {
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      const ch = new BroadcastChannel('dkgfx-portfolio-sync');
      ch.postMessage({ reason, at: Date.now() });
      ch.close();
    } catch {
      // Ignore BroadcastChannel errors
    }
  }
}

function formatErrorMessage(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  if (!raw) return fallback;
  return raw.length > 180 ? `${raw.slice(0, 177)}...` : raw;
}

export default function AdminClient({ onBackToSite }: { onBackToSite: () => void }) {
  const [authReady, setAuthReady] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [setupRequired, setSetupRequired] = useState(false);
  const [envManaged, setEnvManaged] = useState(false);
  const [githubSync, setGithubSync] = useState<GitHubSyncStatus | null>(null);
  const [lockCheckError, setLockCheckError] = useState('');

  // Simple direct password auth state
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Change password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [activeTab, setActiveTab] = useState<AdminTab>('orders');
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);

  // Server state
  const [siteDraft, setSiteDraft] = useState<SiteConfig>(DEFAULT_SITE_CONFIG);
  const [savedSiteSnapshot, setSavedSiteSnapshot] = useState<string>(() =>
    JSON.stringify(DEFAULT_SITE_CONFIG)
  );
  const [savingSite, setSavingSite] = useState(false);

  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [portfolio, setPortfolio] = useState<PortfolioItem[]>([]);
  const [testimonials, setTestimonials] = useState<TestimonialItem[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [faqs, setFaqs] = useState<FaqItem[]>([]);

  // Orders filter
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | OrderItem['status']>('all');

  // Portfolio add form
  const [newWorkTitle, setNewWorkTitle] = useState('');
  const [newWorkCategory, setNewWorkCategory] = useState(DEFAULT_CATEGORIES[0]);
  const [newWorkRow, setNewWorkRow] = useState(1);
  const [newWorkSort, setNewWorkSort] = useState(23);
  const [newWorkUrl, setNewWorkUrl] = useState('');
  const [newWorkFile, setNewWorkFile] = useState<File | null>(null);
  const [newWorkFileName, setNewWorkFileName] = useState('');
  const [addingPortfolio, setAddingPortfolio] = useState(false);
  const [replacingId, setReplacingId] = useState<string | null>(null);
  const [portfolioFilter, setPortfolioFilter] = useState('All');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const logoFileRef = useRef<HTMLInputElement | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  // Categories manager
  const [newCategoryName, setNewCategoryName] = useState('');

  // Services add form
  const [newService, setNewService] = useState<{
    title: string;
    description: string;
    icon: ServiceItem['icon'];
    service_option: string;
    sort_order: number;
  }>({
    title: '',
    description: '',
    icon: 'sparkles',
    service_option: '',
    sort_order: 5,
  });

  // FAQ add form
  const [newFaq, setNewFaq] = useState({ question: '', answer: '', sort_order: 5 });

  // Review add form
  const [newTestimonial, setNewTestimonial] = useState({
    client_name: '',
    client_role: '',
    rating: 5,
    review_text: '',
    sort_order: 8,
  });

  const flash = useCallback((kind: 'ok' | 'err', text: string) => {
    setNotice({ kind, text });
    window.setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev));
    }, kind === 'err' ? 6500 : 3800);
  }, []);

  const loadDashboard = useCallback(async () => {
    try {
      const data = await loadAdminDashboardData();
      const merged = mergeSiteConfig(data.siteConfig);
      setSiteDraft(merged);
      setSavedSiteSnapshot(JSON.stringify(merged));
      setPortfolio(data.portfolio);
      setNewWorkSort(data.portfolio.length + 1);
      setServices(data.services);
      setFaqs(data.faqs);
      setTestimonials(data.testimonials);
      setNewTestimonial((prev) => ({ ...prev, sort_order: data.testimonials.length + 1 }));
      setOrders(data.orders);
      if (data.githubSync) {
        setGithubSync(data.githubSync);
      }
    } catch (err) {
      console.error('Failed to load admin dashboard:', err);
      flash('err', formatErrorMessage(err, 'Could not load dashboard data. Please refresh and retry.'));
    }
  }, [flash]);

  const checkSession = useCallback(async () => {
    setLockCheckError('');
    try {
      const status = await getAdminSessionStatus();
      setSetupRequired(Boolean(status.setupRequired));
      setEnvManaged(Boolean(status.envManaged));
      setAuthenticated(Boolean(status.authenticated));
      if (status.githubSync) {
        setGithubSync(status.githubSync);
      }
    } catch (err) {
      console.error('Admin session check failed:', err);
      setLockCheckError('Could not connect to server. Please check your connection and retry.');
      setAuthenticated(false);
    } finally {
      setAuthReady(true);
    }
  }, []);

  useEffect(() => {
    void checkSession();
  }, [checkSession]);

  useEffect(() => {
    if (!authReady || !authenticated) return;
    void loadDashboard();
  }, [authReady, authenticated, loadDashboard]);

  // Apply chosen typography live inside the Admin panel immediately as fonts are changed
  useEffect(() => {
    applySiteFonts(siteDraft);
  }, [siteDraft.bodyFont, siteDraft.headingFont, siteDraft.brandFont]);

  // Preload all Google Font options when opening Text & Fonts controls so font swatches render in their own typeface
  useEffect(() => {
    if (activeTab === 'fonts' || activeTab === 'content') {
      ensureAllFontOptionsLoaded();
    }
  }, [activeTab]);

  const handlePasswordAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');

    if (setupRequired && passwordInput.length < 6) {
      setAuthError('Password must be at least 6 characters.');
      return;
    }
    if (setupRequired && passwordInput !== confirmPassword) {
      setAuthError('Passwords do not match.');
      return;
    }

    setAuthSubmitting(true);
    try {
      if (setupRequired) {
        await setupAdminPasswordOnce(passwordInput);
      } else {
        await signInAdmin(passwordInput);
      }
      setPasswordInput('');
      setConfirmPassword('');
      setSetupRequired(false);
      setAuthenticated(true);
      setAuthReady(true);
      await loadDashboard();
      broadcastSync('admin-login');
    } catch (err) {
      setAuthError(formatErrorMessage(err, 'Sign-in failed. Please try again.'));
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      flash('err', 'New password must be at least 6 characters.');
      return;
    }
    try {
      await changeAdminPassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      flash('ok', 'Admin password updated & saved permanently.');
    } catch (err) {
      flash('err', formatErrorMessage(err, 'Could not change password.'));
    }
  };

  const handleLogout = async () => {
    try {
      await signOutAdmin();
    } catch {
      // Ignore logout error
    }
    setAuthenticated(false);
  };

  const handleSaveSiteConfig = async (e?: React.FormEvent, overrideConfig?: SiteConfig) => {
    if (e) e.preventDefault();
    setSavingSite(true);
    try {
      const saved = await saveSiteConfigCloud(overrideConfig || siteDraft);
      setSiteDraft(saved);
      setSavedSiteSnapshot(JSON.stringify(saved));
      broadcastSync('site-config');
      flash('ok', 'All site changes saved live across all devices.');
    } catch (err) {
      console.error('Save site config failed:', err);
      flash('err', formatErrorMessage(err, 'Could not save site settings.'));
    } finally {
      setSavingSite(false);
    }
  };

  const handleSaveCategories = async (nextList: string[]) => {
    const cleaned = [
      ...new Set(
        nextList
          .map((c) => c.trim().slice(0, 40))
          .filter((c) => c && c.toLowerCase() !== 'all')
      ),
    ];
    if (cleaned.length === 0) {
      flash('err', 'Keep at least one category.');
      return;
    }
    if (cleaned.length > 20) {
      flash('err', 'Maximum 20 categories allowed.');
      return;
    }
    try {
      const saved = await saveCategoriesCloud(siteDraft, cleaned);
      setSiteDraft(saved);
      setSavedSiteSnapshot(JSON.stringify(saved));
      broadcastSync('categories');
      flash('ok', 'Categories updated live.');
    } catch (err) {
      flash('err', formatErrorMessage(err, 'Could not save categories.'));
    }
  };

  const handleNewImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      flash('err', 'Image size must be under 15 MB.');
      return;
    }
    setNewWorkFile(file);
    setNewWorkFileName(file.name);
    setNewWorkUrl('');
  };

  const handleUploadAboutLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      flash('err', 'Logo image must be under 15 MB.');
      return;
    }
    setUploadingLogo(true);
    try {
      const mediaUrl = await uploadMediaAsset(file, 'logo');
      const nextDraft = { ...siteDraft, aboutLogoUrl: mediaUrl };
      const saved = await saveSiteConfigCloud(nextDraft);
      setSiteDraft(saved);
      setSavedSiteSnapshot(JSON.stringify(saved));
      broadcastSync('logo-update');
      flash('ok', 'Logo uploaded & saved live on all devices.');
    } catch (err) {
      flash('err', formatErrorMessage(err, 'Could not upload logo.'));
    } finally {
      setUploadingLogo(false);
      if (logoFileRef.current) logoFileRef.current.value = '';
    }
  };

  const handleReplacePortfolioImage = async (item: PortfolioItem, file: File) => {
    if (file.size > 15 * 1024 * 1024) {
      flash('err', 'Image size must be under 15 MB.');
      return;
    }
    setReplacingId(item.id);
    try {
      const mediaUrl = await uploadMediaAsset(file, 'thumbnail');
      const savedItem = await updatePortfolioCloud({ ...item, image_url: mediaUrl });
      setPortfolio((prev) => prev.map((p) => (p.id === item.id ? savedItem : p)));
      broadcastSync('portfolio-update');
      flash('ok', 'Thumbnail replaced & saved live on all devices.');
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Could not replace thumbnail.');
    } finally {
      setReplacingId(null);
    }
  };

  const moveSection = (id: SectionId, direction: -1 | 1) => {
    setSiteDraft((prev) => {
      const current =
        Array.isArray(prev.sectionOrder) && prev.sectionOrder.length > 0
          ? [...prev.sectionOrder]
          : [...DEFAULT_SECTION_ORDER];
      const idx = current.indexOf(id);
      if (idx === -1) return prev;
      const target = idx + direction;
      if (target < 0 || target >= current.length) return prev;
      const next = [...current];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return { ...prev, sectionOrder: next };
    });
  };

  const handleAddPortfolio = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = newWorkFile ? '' : normalizeImageUrl(newWorkUrl);
    if (!newWorkFile && !url) {
      flash('err', 'Upload an image or paste a valid URL / Google Drive link.');
      return;
    }
    setAddingPortfolio(true);
    try {
      const finalUrl = newWorkFile ? await uploadMediaAsset(newWorkFile, 'thumbnail') : url;
      const created = await addPortfolioCloud({
        title: newWorkTitle.trim().slice(0, 120),
        category: (newWorkCategory || availableCategories[0] || 'Selected').slice(0, 40),
        row_group: [1, 2, 3].includes(newWorkRow) ? newWorkRow : 1,
        sort_order: Number.isFinite(newWorkSort) ? newWorkSort : portfolio.length + 1,
        image_url: finalUrl,
      });
      setPortfolio((prev) => [...prev, created].sort((a, b) => a.sort_order - b.sort_order));
      setNewWorkTitle('');
      setNewWorkUrl('');
      setNewWorkFile(null);
      setNewWorkFileName('');
      if (fileInputRef.current) fileInputRef.current.value = '';
      setNewWorkSort(portfolio.length + 2);
      broadcastSync('portfolio-add');
      flash('ok', 'Thumbnail uploaded & live across all devices.');
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Could not add thumbnail.');
    } finally {
      setAddingPortfolio(false);
    }
  };

  const handleUpdatePortfolio = async (item: PortfolioItem) => {
    const safeUrl = normalizeImageUrl(item.image_url);
    if (!safeUrl) {
      flash('err', 'Enter a valid image URL or Google Drive share link.');
      return;
    }
    try {
      const updated = { ...item, image_url: safeUrl };
      await updatePortfolioCloud(updated);
      setPortfolio((prev) =>
        prev.map((p) => (p.id === item.id ? updated : p)).sort((a, b) => a.sort_order - b.sort_order)
      );
      broadcastSync('portfolio-update');
      flash('ok', 'Thumbnail saved live across all devices.');
    } catch (err) {
      flash('err', formatErrorMessage(err, 'Could not update thumbnail.'));
    }
  };

  const handleDeletePortfolio = async (id: string) => {
    const key = `portfolio-${id}`;
    if (pendingDelete !== key) {
      setPendingDelete(key);
      return;
    }
    setPendingDelete(null);
    const target = portfolio.find((p) => p.id === id);
    if (!target) return;
    try {
      await deletePortfolioCloud(target);
      setPortfolio((prev) => prev.filter((p) => p.id !== id));
      broadcastSync('portfolio-delete');
      flash('ok', 'Thumbnail deleted live.');
    } catch (err) {
      flash('err', formatErrorMessage(err, 'Could not delete thumbnail.'));
    }
  };

  const handleAddService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newService.title.trim() || !newService.description.trim()) {
      flash('err', 'Service title and description are required.');
      return;
    }
    try {
      const created = await addServiceCloud({
        title: newService.title.trim().slice(0, 120),
        description: newService.description.trim().slice(0, 500),
        icon: newService.icon,
        service_option: (newService.service_option || newService.title).trim().slice(0, 80),
        sort_order: Number.isFinite(newService.sort_order)
          ? newService.sort_order
          : services.length + 1,
      });
      setServices((prev) => [...prev, created].sort((a, b) => a.sort_order - b.sort_order));
      setNewService({
        title: '',
        description: '',
        icon: 'sparkles',
        service_option: '',
        sort_order: services.length + 2,
      });
      broadcastSync('service-add');
      flash('ok', 'Service added live.');
    } catch (err) {
      flash('err', formatErrorMessage(err, 'Could not add service.'));
    }
  };

  const handleSaveService = async (svc: ServiceItem) => {
    if (!svc.title.trim() || !svc.description.trim()) {
      flash('err', 'Title and description are required.');
      return;
    }
    try {
      await updateServiceCloud(svc);
      broadcastSync('service-update');
      flash('ok', 'Service saved live.');
    } catch (err) {
      flash('err', formatErrorMessage(err, 'Could not update service.'));
    }
  };

  const handleDeleteService = async (id: string) => {
    const key = `service-${id}`;
    if (pendingDelete !== key) {
      setPendingDelete(key);
      return;
    }
    setPendingDelete(null);
    try {
      await deleteServiceCloud(id);
      setServices((prev) => prev.filter((s) => s.id !== id));
      broadcastSync('service-delete');
      flash('ok', 'Service deleted.');
    } catch (err) {
      flash('err', formatErrorMessage(err, 'Could not delete service.'));
    }
  };

  const handleAddFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFaq.question.trim() || !newFaq.answer.trim()) {
      flash('err', 'Question and answer are required.');
      return;
    }
    try {
      const created = await addFaqCloud({
        question: newFaq.question.trim().slice(0, 240),
        answer: newFaq.answer.trim().slice(0, 1000),
        sort_order: Number.isFinite(newFaq.sort_order) ? newFaq.sort_order : faqs.length + 1,
      });
      setFaqs((prev) => [...prev, created].sort((a, b) => a.sort_order - b.sort_order));
      setNewFaq({ question: '', answer: '', sort_order: faqs.length + 2 });
      broadcastSync('faq-add');
      flash('ok', 'FAQ added live.');
    } catch (err) {
      flash('err', formatErrorMessage(err, 'Could not add FAQ.'));
    }
  };

  const handleSaveFaq = async (faq: FaqItem) => {
    if (!faq.question.trim() || !faq.answer.trim()) {
      flash('err', 'Question and answer are required.');
      return;
    }
    try {
      await updateFaqCloud(faq);
      broadcastSync('faq-update');
      flash('ok', 'FAQ saved live.');
    } catch (err) {
      flash('err', formatErrorMessage(err, 'Could not save FAQ.'));
    }
  };

  const handleDeleteFaq = async (id: string) => {
    const key = `faq-${id}`;
    if (pendingDelete !== key) {
      setPendingDelete(key);
      return;
    }
    setPendingDelete(null);
    try {
      await deleteFaqCloud(id);
      setFaqs((prev) => prev.filter((f) => f.id !== id));
      broadcastSync('faq-delete');
      flash('ok', 'FAQ deleted.');
    } catch (err) {
      flash('err', formatErrorMessage(err, 'Could not delete FAQ.'));
    }
  };

  const handleAddTestimonial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTestimonial.review_text.trim()) {
      flash('err', 'Review text is required.');
      return;
    }
    try {
      const created = await addTestimonialCloud({
        client_name: newTestimonial.client_name.trim(),
        client_role: newTestimonial.client_role.trim(),
        rating: newTestimonial.rating,
        review_text: newTestimonial.review_text.trim(),
        avatar_url: '',
        is_sample: 0,
        sort_order: newTestimonial.sort_order,
      });
      setTestimonials((prev) => [...prev, created].sort((a, b) => a.sort_order - b.sort_order));
      setNewTestimonial({
        client_name: '',
        client_role: '',
        rating: 5,
        review_text: '',
        sort_order: testimonials.length + 2,
      });
      broadcastSync('testimonial-add');
      flash('ok', 'Review added live.');
    } catch (err) {
      flash('err', formatErrorMessage(err, 'Could not add review.'));
    }
  };

  const handleSaveTestimonial = async (item: TestimonialItem) => {
    if (!item.review_text.trim()) {
      flash('err', 'Review text is required.');
      return;
    }
    try {
      await updateTestimonialCloud({ ...item, is_sample: 0 });
      broadcastSync('testimonial-update');
      flash('ok', 'Review saved live.');
    } catch (err) {
      flash('err', formatErrorMessage(err, 'Could not update review.'));
    }
  };

  const handleDeleteTestimonial = async (id: string) => {
    const key = `test-${id}`;
    if (pendingDelete !== key) {
      setPendingDelete(key);
      return;
    }
    setPendingDelete(null);
    try {
      await deleteTestimonialCloud(id);
      setTestimonials((prev) => prev.filter((t) => t.id !== id));
      broadcastSync('testimonial-delete');
      flash('ok', 'Testimonial deleted live.');
    } catch (err) {
      flash('err', formatErrorMessage(err, 'Could not delete testimonial.'));
    }
  };

  const handleOrderStatus = async (order: OrderItem, status: OrderItem['status']) => {
    try {
      await updateOrderStatusCloud(order.id, status);
      setOrders((prev) => prev.map((o) => (o.id === order.id ? { ...o, status } : o)));
      flash('ok', `Order ${order.order_code} updated.`);
    } catch (err) {
      flash('err', formatErrorMessage(err, 'Could not update order.'));
    }
  };

  const handleDeleteOrder = async (id: string) => {
    const key = `order-${id}`;
    if (pendingDelete !== key) {
      setPendingDelete(key);
      return;
    }
    setPendingDelete(null);
    try {
      await deleteOrderCloud(id);
      setOrders((prev) => prev.filter((o) => o.id !== id));
      flash('ok', 'Order deleted.');
    } catch (err) {
      flash('err', formatErrorMessage(err, 'Could not delete order.'));
    }
  };

  const handleExportOrdersCsv = () => {
    if (!orders.length) return;
    const header = ['Order Code', 'Full Name', 'Contact', 'Service', 'Status', 'Created At'];
    const rows = orders.map((o) => [
      csvEscape(o.order_code),
      csvEscape(o.full_name),
      csvEscape(o.contact),
      csvEscape(o.service),
      csvEscape(o.status),
      csvEscape(formatDate(o.createdAt)),
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dkgfx-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (orderStatusFilter !== 'all' && o.status !== orderStatusFilter) return false;
      if (orderSearch.trim()) {
        const q = orderSearch.toLowerCase();
        return (
          o.full_name.toLowerCase().includes(q) ||
          o.contact.toLowerCase().includes(q) ||
          o.service.toLowerCase().includes(q) ||
          o.order_code.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [orders, orderSearch, orderStatusFilter]);

  const filteredPortfolio = useMemo(() => {
    if (portfolioFilter === 'All') return portfolio;
    return portfolio.filter((p) => p.category.toLowerCase() === portfolioFilter.toLowerCase());
  }, [portfolio, portfolioFilter]);

  const availableCategories = siteDraft.categories?.length ? siteDraft.categories : DEFAULT_CATEGORIES;
  const hasUnsavedSiteChanges = useMemo(
    () => JSON.stringify(siteDraft) !== savedSiteSnapshot,
    [siteDraft, savedSiteSnapshot]
  );

  if (!authReady) {
    return (
      <div className="dk-edge-gradient flex min-h-screen items-center justify-center p-6 text-sm text-neutral-500">
        Checking access...
      </div>
    );
  }

  if (lockCheckError && !authenticated) {
    return (
      <div className="dk-edge-gradient flex min-h-screen flex-col items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm rounded-2xl border border-neutral-200 bg-white p-7 text-center sm:p-8">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl border border-neutral-200 bg-neutral-50">
            <Lock className="h-4 w-4 text-neutral-900" />
          </div>
          <h1 className="mt-5 text-lg font-semibold tracking-tight text-neutral-950">
            Connection Issue
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-neutral-500">{lockCheckError}</p>
          <button
            type="button"
            onClick={() => void checkSession()}
            className="mt-5 h-10 w-full rounded-lg bg-neutral-950 text-xs font-medium text-white hover:bg-neutral-800"
          >
            Retry Connection
          </button>
          <button
            type="button"
            onClick={onBackToSite}
            className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500 hover:text-neutral-950"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Return to portfolio
          </button>
        </div>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="dk-edge-gradient flex min-h-screen flex-col items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm rounded-2xl border border-neutral-200 bg-white p-7 sm:p-8">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-neutral-200 bg-neutral-50">
            <Lock className="h-4 w-4 text-neutral-900" />
          </div>
          <h1 className="mt-5 text-xl font-semibold tracking-tight text-neutral-950">
            {setupRequired ? 'Set Admin Password' : 'DK GFX Admin'}
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-neutral-600">
            {setupRequired
              ? 'Create your admin password once to lock and manage your portfolio.'
              : 'Enter your admin password to login and manage your portfolio.'}
          </p>

          <form onSubmit={handlePasswordAuth} className="mt-6 space-y-4">
            <div>
              <label htmlFor="admin-pw" className="block text-xs font-medium text-neutral-700">
                {setupRequired ? 'New Password' : 'Password'}
              </label>
              <input
                id="admin-pw"
                type="password"
                required
                autoFocus
                autoComplete={setupRequired ? 'new-password' : 'current-password'}
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder={setupRequired ? 'At least 6 characters' : 'Enter password'}
                className="mt-1.5 h-11 w-full rounded-lg border border-neutral-200 bg-white px-3 text-sm text-neutral-950 focus:border-neutral-950 focus:outline-none focus:ring-2 focus:ring-neutral-950/10"
              />
            </div>

            {setupRequired && (
              <div>
                <label htmlFor="admin-pw-confirm" className="block text-xs font-medium text-neutral-700">
                  Confirm Password
                </label>
                <input
                  id="admin-pw-confirm"
                  type="password"
                  required
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="mt-1.5 h-11 w-full rounded-lg border border-neutral-200 bg-white px-3 text-sm text-neutral-950 focus:border-neutral-950 focus:outline-none focus:ring-2 focus:ring-neutral-950/10"
                />
              </div>
            )}

            {authError && (
              <div
                role="alert"
                className="rounded-lg border border-neutral-300 bg-neutral-100 px-3 py-2.5 text-xs font-medium text-neutral-900"
              >
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="flex h-11 w-full items-center justify-center rounded-lg bg-neutral-950 px-4 text-sm font-medium text-white transition-colors hover:bg-neutral-800 disabled:opacity-60"
            >
              {authSubmitting
                ? 'Please wait...'
                : setupRequired
                ? 'Save Password & Login'
                : 'Sign In'}
            </button>
          </form>

          <button
            type="button"
            onClick={onBackToSite}
            className="mt-5 inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500 hover:text-neutral-950"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Return to portfolio
          </button>
        </div>
      </div>
    );
  }

  const tabs: { id: AdminTab; label: string; icon: React.ReactNode; count?: number }[] = [
    { id: 'orders', label: 'Orders', icon: <Inbox className="h-4 w-4" />, count: orders.length },
    { id: 'content', label: 'Edit Everything', icon: <FileText className="h-4 w-4" /> },
    { id: 'fonts', label: 'Text & Fonts', icon: <Type className="h-4 w-4" /> },
    { id: 'portfolio', label: 'Portfolio', icon: <ImageIcon className="h-4 w-4" />, count: portfolio.length },
    { id: 'testimonials', label: 'Reviews', icon: <MessageSquareQuote className="h-4 w-4" />, count: testimonials.length },
    { id: 'categories', label: 'Categories', icon: <Tag className="h-4 w-4" />, count: availableCategories.length },
    { id: 'services', label: 'Services', icon: <Layers className="h-4 w-4" />, count: services.length },
    { id: 'faqs', label: 'FAQ', icon: <HelpCircle className="h-4 w-4" />, count: faqs.length },
    { id: 'security', label: 'Security', icon: <Shield className="h-4 w-4" /> },
  ];

  const inputCls =
    'mt-1 h-10 w-full rounded-lg border border-neutral-200 bg-neutral-50/60 px-3 text-sm font-normal text-neutral-950 focus:border-neutral-950 focus:bg-white focus:outline-none focus:ring-2 focus:ring-neutral-950/10';
  const toggleCls =
    'inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-neutral-700 select-none';

  return (
    <div className="dk-edge-gradient min-h-screen text-neutral-950">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-neutral-200 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-4">
            <span className="flex items-center gap-2 whitespace-nowrap text-[15px] font-semibold tracking-tight text-neutral-950">
              <span className="font-pixel uppercase">{siteDraft.brandName || 'DK GFX'}</span>
              <span className="font-display text-neutral-500">Admin</span>
            </span>
            {notice && (
              <span
                role="status"
                className={`hidden truncate text-xs font-medium sm:inline-flex sm:items-center sm:gap-1 ${
                  notice.kind === 'ok' ? 'text-neutral-900' : 'text-neutral-700 underline'
                }`}
              >
                {notice.kind === 'ok' && <Check className="h-3.5 w-3.5" />}
                {notice.text}
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onBackToSite}
              className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-neutral-200 bg-white px-3 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              View Site
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg bg-neutral-950 px-3 text-xs font-medium text-white hover:bg-neutral-800"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      {notice && (
        <div
          role="status"
          className="border-b border-neutral-300 bg-neutral-950 px-4 py-2 text-center text-xs font-medium text-white sm:hidden"
        >
          {notice.text}
        </div>
      )}

      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[230px_1fr]">
        <aside className="flex gap-1.5 overflow-x-auto pb-2 lg:sticky lg:top-22 lg:flex-col lg:self-start lg:overflow-visible lg:pb-0">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setPendingDelete(null);
                }}
                className={`flex h-10 shrink-0 items-center justify-between gap-3 whitespace-nowrap rounded-lg px-3.5 text-left text-xs font-medium transition-colors ${
                  active
                    ? 'bg-neutral-950 text-white'
                    : 'text-neutral-600 hover:bg-neutral-200/70 hover:text-neutral-950'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  {tab.icon}
                  {tab.label}
                </span>
                {typeof tab.count === 'number' && (
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      active ? 'text-white/75' : 'text-neutral-400'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </aside>

        <main className="min-w-0">
          {/* ORDERS TAB */}
          {activeTab === 'orders' && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-semibold tracking-tight text-neutral-950">Client Orders</h2>
                  <p className="text-xs text-neutral-500">
                    Orders sync directly from your website and stay protected by your admin password.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void loadDashboard()}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 text-xs font-medium text-neutral-800 hover:bg-neutral-50"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Refresh
                  </button>
                  {orders.length > 0 && (
                    <button
                      type="button"
                      onClick={handleExportOrdersCsv}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 text-xs font-medium text-neutral-800 hover:bg-neutral-50"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Export CSV
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { label: 'Total Orders', value: orders.length },
                  { label: 'New', value: orders.filter((o) => o.status === 'new').length },
                  { label: 'In Progress', value: orders.filter((o) => o.status === 'in_progress').length },
                  { label: 'Completed', value: orders.filter((o) => o.status === 'completed').length },
                ].map((s) => (
                  <div key={s.label} className="rounded-xl border border-neutral-200 bg-white px-4 py-3">
                    <p className="font-mono text-xl font-semibold tabular-nums text-neutral-950">
                      {s.value}
                    </p>
                    <p className="text-[11px] text-neutral-500">{s.label}</p>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="search"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="Search name, contact, service, or code..."
                  className="h-9 min-w-[220px] flex-1 rounded-lg border border-neutral-200 bg-white px-3 text-xs"
                />
                <select
                  value={orderStatusFilter}
                  onChange={(e) => setOrderStatusFilter(e.target.value as 'all' | OrderItem['status'])}
                  className="h-9 rounded-lg border border-neutral-200 bg-white px-3 text-xs font-medium text-neutral-800"
                >
                  <option value="all">All statuses</option>
                  <option value="new">New</option>
                  <option value="in_progress">In progress</option>
                  <option value="completed">Completed</option>
                  <option value="archived">Archived</option>
                </select>
              </div>

              {filteredOrders.length === 0 ? (
                <div className="rounded-2xl border border-neutral-200 bg-white p-10 text-center text-sm text-neutral-500">
                  {orders.length === 0 ? 'No orders received yet.' : 'No orders match your filter.'}
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredOrders.map((order) => {
                    const delKey = `order-${order.id}`;
                    return (
                      <div key={order.id} className="rounded-2xl border border-neutral-200 bg-white p-5">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="text-sm font-semibold text-neutral-950">
                              {order.full_name}
                              <span className="ml-2 font-mono text-xs font-normal text-neutral-400">
                                {order.order_code}
                              </span>
                            </p>
                            <p className="mt-1 text-xs text-neutral-500">
                              {order.contact} · {order.service} · {formatDate(order.createdAt)}
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            <select
                              value={order.status}
                              onChange={(e) =>
                                handleOrderStatus(order, e.target.value as OrderItem['status'])
                              }
                              className="h-9 rounded-lg border border-neutral-200 bg-white px-2.5 text-xs font-medium text-neutral-800"
                            >
                              <option value="new">New</option>
                              <option value="in_progress">In progress</option>
                              <option value="completed">Completed</option>
                              <option value="archived">Archived</option>
                            </select>
                            <button
                              type="button"
                              onClick={() => handleDeleteOrder(order.id)}
                              className={`inline-flex h-9 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                                pendingDelete === delKey
                                  ? 'border-neutral-950 bg-neutral-950 text-white'
                                  : 'border-neutral-200 text-neutral-600 hover:bg-neutral-50'
                              }`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              {pendingDelete === delKey ? 'Confirm' : ''}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* EDIT EVERYTHING TAB */}
          {activeTab === 'content' && (
            <form onSubmit={(e) => handleSaveSiteConfig(e)} className="space-y-5">
              <div className="sticky top-16 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-white/95 px-5 py-4 backdrop-blur-md">
                <div>
                  <h2 className="font-display flex items-center gap-2 text-base font-semibold tracking-tight text-neutral-950">
                    <span>Edit Everything</span>
                    {hasUnsavedSiteChanges && (
                      <span className="rounded bg-neutral-950 px-2 py-0.5 text-[10px] font-medium text-white">
                        Unsaved
                      </span>
                    )}
                  </h2>
                  <p className="text-xs text-neutral-500">
                    Every update saves directly to the cloud and syncs live to the main portfolio.
                  </p>
                </div>
                <button
                  type="submit"
                  disabled={savingSite}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-neutral-950 px-5 text-xs font-medium text-white hover:bg-neutral-800 disabled:opacity-60"
                >
                  <Save className="h-3.5 w-3.5" />
                  {savingSite ? 'Saving...' : 'Save All Changes'}
                </button>
              </div>

              {/* Brand, Navigation & Contact */}
              <div className="space-y-4 rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6">
                <h3 className="text-sm font-semibold text-neutral-950">Brand, Navigation &amp; Contact</h3>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <label className="block text-xs font-medium text-neutral-700">Brand Name<input type="text" maxLength={80} value={siteDraft.brandName} onChange={(e) => setSiteDraft({ ...siteDraft, brandName: e.target.value })} className={inputCls} /></label>
                  <label className="block text-xs font-medium text-neutral-700">Designer Name<input type="text" maxLength={80} value={siteDraft.designerName} onChange={(e) => setSiteDraft({ ...siteDraft, designerName: e.target.value })} className={inputCls} /></label>
                  <label className="block text-xs font-medium text-neutral-700">Email ID<input type="email" maxLength={160} value={siteDraft.contactEmail} onChange={(e) => setSiteDraft({ ...siteDraft, contactEmail: e.target.value })} placeholder="name@example.com" className={inputCls} /></label>
                  <label className="block text-xs font-medium text-neutral-700">WhatsApp Number or wa.me Link<input type="text" maxLength={300} value={siteDraft.whatsappUrl} onChange={(e) => setSiteDraft({ ...siteDraft, whatsappUrl: e.target.value })} placeholder="e.g. 919876543210 or https://wa.me/..." className={inputCls} /><span className="mt-1 block text-[11px] font-normal text-neutral-400">Icon-only button in footer — number never shown as text.</span></label>
                  <label className="block text-xs font-medium text-neutral-700">Phone Number (optional)<input type="tel" maxLength={40} value={siteDraft.contactPhone} onChange={(e) => setSiteDraft({ ...siteDraft, contactPhone: e.target.value })} placeholder="+91 ..." className={inputCls} /><span className="mt-1 block text-[11px] font-normal text-neutral-400">Hidden unless &ldquo;Show Phone Text&rdquo; is toggled on in Footer.</span></label>
                  <label className="block text-xs font-medium text-neutral-700">Instagram Handle<input type="text" maxLength={80} value={siteDraft.instagramHandle} onChange={(e) => setSiteDraft({ ...siteDraft, instagramHandle: e.target.value })} className={inputCls} /></label>
                  <label className="block text-xs font-medium text-neutral-700 sm:col-span-2 lg:col-span-3">Instagram URL<input type="url" maxLength={300} value={siteDraft.instagramUrl} onChange={(e) => setSiteDraft({ ...siteDraft, instagramUrl: e.target.value })} className={inputCls} /></label>
                  <label className="block text-xs font-medium text-neutral-700">Nav Link (Work)<input type="text" maxLength={40} value={siteDraft.navWorkLabel} onChange={(e) => setSiteDraft({ ...siteDraft, navWorkLabel: e.target.value })} className={inputCls} /></label>
                  <label className="block text-xs font-medium text-neutral-700">Nav Link (About)<input type="text" maxLength={40} value={siteDraft.navAboutLabel} onChange={(e) => setSiteDraft({ ...siteDraft, navAboutLabel: e.target.value })} className={inputCls} /></label>
                  <label className="block text-xs font-medium text-neutral-700">Nav Link (Reviews)<input type="text" maxLength={40} value={siteDraft.navTestimonialsLabel} onChange={(e) => setSiteDraft({ ...siteDraft, navTestimonialsLabel: e.target.value })} className={inputCls} /></label>
                </div>
              </div>

              {/* Typography & Fonts */}
              <div className="space-y-4 rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="flex items-center gap-2 text-sm font-semibold text-neutral-950">
                      <Type className="h-4 w-4 text-neutral-700" />
                      <span>Typography &amp; Fonts</span>
                    </h3>
                    <p className="mt-0.5 text-xs text-neutral-500">
                      Change fonts here to preview live in Admin, then click Save All Changes to update the main website everywhere.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab('fonts')}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 text-xs font-medium text-neutral-800 hover:bg-neutral-50"
                    >
                      <Type className="h-3.5 w-3.5" />
                      Visual Font Studio
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setSiteDraft({
                          ...siteDraft,
                          bodyFont: DEFAULT_SITE_CONFIG.bodyFont,
                          headingFont: DEFAULT_SITE_CONFIG.headingFont,
                          brandFont: DEFAULT_SITE_CONFIG.brandFont,
                        })
                      }
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-neutral-200 bg-neutral-50 px-3 text-xs font-medium text-neutral-700 hover:bg-neutral-100"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reset Default Fonts
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <label className="block text-xs font-medium text-neutral-700">
                    Body Font (Paragraphs &amp; Buttons)
                    <select
                      value={siteDraft.bodyFont}
                      onChange={(e) => setSiteDraft({ ...siteDraft, bodyFont: e.target.value })}
                      className={inputCls}
                    >
                      {BODY_FONT_OPTIONS.map((font) => (
                        <option key={font.name} value={font.name}>
                          {font.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block text-xs font-medium text-neutral-700">
                    Heading Font (Hero &amp; Section Titles)
                    <select
                      value={siteDraft.headingFont}
                      onChange={(e) => setSiteDraft({ ...siteDraft, headingFont: e.target.value })}
                      className={inputCls}
                    >
                      {HEADING_FONT_OPTIONS.map((font) => (
                        <option key={font.name} value={font.name}>
                          {font.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block text-xs font-medium text-neutral-700">
                    Brand / Logo Wordmark Font
                    <select
                      value={siteDraft.brandFont}
                      onChange={(e) => setSiteDraft({ ...siteDraft, brandFont: e.target.value })}
                      className={inputCls}
                    >
                      {BRAND_FONT_OPTIONS.map((font) => (
                        <option key={font.name} value={font.name}>
                          {font.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="rounded-xl border border-neutral-200 bg-neutral-50/70 p-4">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-neutral-400">
                    Live Typography Preview
                  </p>
                  <div className="mt-2.5 flex flex-col gap-1.5">
                    <span className="font-pixel text-sm uppercase tracking-wider text-neutral-800">
                      {siteDraft.brandName || 'DK GFX'}
                    </span>
                    <p className="font-display text-xl font-bold tracking-tight text-neutral-950 sm:text-2xl">
                      {siteDraft.heroTitleBefore || 'Thumbnails With Impact'}
                    </p>
                    <p className="text-xs leading-relaxed text-neutral-600 sm:text-sm">
                      {siteDraft.aboutBody ||
                        "I'm Devansh Kapoor, the designer behind DK GFX. With 3 years of experience I understand what makes a thumbnail stand out."}
                    </p>
                  </div>
                </div>
              </div>

              {/* Speed, Scrolling & Animations */}
              <div className="space-y-4 rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6">
                <div>
                  <h3 className="text-sm font-semibold text-neutral-950">Speed, Scrolling &amp; Animations</h3>
                  <p className="mt-0.5 text-xs text-neutral-500">
                    Full control over thumbnail marquee speed, row directions, parallax glide, hover pause, and scroll behavior.
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-neutral-200 bg-neutral-50/70 p-3.5">
                    <div className="flex items-center justify-between text-xs font-medium text-neutral-700">
                      <span>Marquee Speed</span>
                      <span className="font-mono tabular-nums text-neutral-950">{siteDraft.marqueeSpeed} px/s</span>
                    </div>
                    <div className="mt-2.5 flex items-center gap-3">
                      <input
                        type="range"
                        min={10}
                        max={200}
                        value={siteDraft.marqueeSpeed}
                        onChange={(e) => setSiteDraft({ ...siteDraft, marqueeSpeed: Math.max(10, Math.min(200, Number(e.target.value) || 118)) })}
                        className="w-full accent-neutral-950"
                      />
                      <input
                        type="number"
                        min={10}
                        max={200}
                        value={siteDraft.marqueeSpeed}
                        onChange={(e) => setSiteDraft({ ...siteDraft, marqueeSpeed: Math.max(10, Math.min(200, Number(e.target.value) || 118)) })}
                        className="h-9 w-20 rounded-lg border border-neutral-200 bg-white px-2.5 font-mono text-xs tabular-nums"
                      />
                    </div>
                  </div>
                  <div className="rounded-xl border border-neutral-200 bg-neutral-50/70 p-3.5">
                    <div className="flex items-center justify-between text-xs font-medium text-neutral-700">
                      <span>Scroll Parallax Strength</span>
                      <span className="font-mono tabular-nums text-neutral-950">{Number(siteDraft.scrollParallaxStrength).toFixed(2)}</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.02}
                      value={siteDraft.scrollParallaxStrength}
                      onChange={(e) => setSiteDraft({ ...siteDraft, scrollParallaxStrength: Math.max(0, Math.min(1, Number(e.target.value))) })}
                      className="mt-3 w-full accent-neutral-950"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {([
                    { key: 'row1Direction', label: 'Row 1 Direction' },
                    { key: 'row2Direction', label: 'Row 2 Direction' },
                    { key: 'row3Direction', label: 'Row 3 Direction' },
                  ] as const).map(({ key, label }) => (
                    <label key={key} className="block text-xs font-medium text-neutral-700">
                      {label}
                      <select
                        value={siteDraft[key]}
                        onChange={(e) => setSiteDraft({ ...siteDraft, [key]: e.target.value as RowDirection })}
                        className={inputCls}
                      >
                        <option value="left">Left (&larr;)</option>
                        <option value="right">Right (&rarr;)</option>
                      </select>
                    </label>
                  ))}
                </div>
                <div className="flex flex-wrap gap-x-6 gap-y-3 pt-1">
                  <label className={toggleCls}>
                    <input type="checkbox" checked={siteDraft.pauseOnHover} onChange={(e) => setSiteDraft({ ...siteDraft, pauseOnHover: e.target.checked })} className="h-4 w-4 accent-neutral-950" />
                    Pause row on hover
                  </label>
                  <label className={toggleCls}>
                    <input type="checkbox" checked={siteDraft.scrollParallaxEnabled} onChange={(e) => setSiteDraft({ ...siteDraft, scrollParallaxEnabled: e.target.checked })} className="h-4 w-4 accent-neutral-950" />
                    Scroll-linked row glide
                  </label>
                  <label className={toggleCls}>
                    <input type="checkbox" checked={siteDraft.heroParallaxEnabled} onChange={(e) => setSiteDraft({ ...siteDraft, heroParallaxEnabled: e.target.checked })} className="h-4 w-4 accent-neutral-950" />
                    Hero depth parallax on scroll
                  </label>
                  <label className={toggleCls}>
                    <input type="checkbox" checked={siteDraft.revealAnimationsEnabled} onChange={(e) => setSiteDraft({ ...siteDraft, revealAnimationsEnabled: e.target.checked })} className="h-4 w-4 accent-neutral-950" />
                    Section fade-rise reveals
                  </label>
                  <label className={toggleCls}>
                    <input type="checkbox" checked={siteDraft.smoothScrollEnabled} onChange={(e) => setSiteDraft({ ...siteDraft, smoothScrollEnabled: e.target.checked })} className="h-4 w-4 accent-neutral-950" />
                    Smooth anchor scrolling
                  </label>
                </div>
              </div>

              {/* Section Visibility & Order */}
              <div className="space-y-4 rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-neutral-950">Section Visibility &amp; Order</h3>
                    <p className="mt-0.5 text-xs text-neutral-500">
                      Show, hide, or reorder the main portfolio sections. Navigation updates automatically.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-4">
                    <label className={toggleCls}>
                      <input type="checkbox" checked={siteDraft.showHero} onChange={(e) => setSiteDraft({ ...siteDraft, showHero: e.target.checked })} className="h-4 w-4 accent-neutral-950" />
                      Hero
                    </label>
                    <label className={toggleCls}>
                      <input type="checkbox" checked={siteDraft.showFooter} onChange={(e) => setSiteDraft({ ...siteDraft, showFooter: e.target.checked })} className="h-4 w-4 accent-neutral-950" />
                      Footer
                    </label>
                  </div>
                </div>
                <div className="space-y-2">
                  {(siteDraft.sectionOrder?.length ? siteDraft.sectionOrder : DEFAULT_SECTION_ORDER).map((id, idx, arr) => {
                    const meta: Record<SectionId, { label: string; toggleKey: 'showWork' | 'showAbout' | 'showTestimonials' }> = {
                      work: { label: 'My Recent Work', toggleKey: 'showWork' },
                      about: { label: 'About Me', toggleKey: 'showAbout' },
                      testimonials: { label: 'Reviews', toggleKey: 'showTestimonials' },
                    };
                    const item = meta[id];
                    return (
                      <div key={id} className="flex items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-neutral-50/70 px-3.5 py-2.5">
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-xs tabular-nums text-neutral-400">0{idx + 1}</span>
                          <label className={toggleCls}>
                            <input
                              type="checkbox"
                              checked={siteDraft[item.toggleKey]}
                              onChange={(e) => setSiteDraft({ ...siteDraft, [item.toggleKey]: e.target.checked })}
                              className="h-4 w-4 accent-neutral-950"
                            />
                            <span className="text-neutral-900">{item.label}</span>
                          </label>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveSection(id, -1)}
                            aria-label={`Move ${item.label} up`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100 disabled:opacity-40"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === arr.length - 1}
                            onClick={() => moveSection(id, 1)}
                            aria-label={`Move ${item.label} down`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100 disabled:opacity-40"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Hero Section */}
              <div className="space-y-4 rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-neutral-950">Hero Section</h3>
                  <label className={toggleCls}>
                    <input type="checkbox" checked={siteDraft.showHero} onChange={(e) => setSiteDraft({ ...siteDraft, showHero: e.target.checked })} className="h-4 w-4 accent-neutral-950" />
                    Show on site
                  </label>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <label className="block text-xs font-medium text-neutral-700 sm:col-span-2 lg:col-span-3">Top Badge / Kicker<input type="text" maxLength={120} value={siteDraft.heroBadge} onChange={(e) => setSiteDraft({ ...siteDraft, heroBadge: e.target.value })} className={inputCls} /></label>
                  <label className="block text-xs font-medium text-neutral-700">Headline Part 1 (Black)<input type="text" maxLength={120} value={siteDraft.heroTitleBefore} onChange={(e) => setSiteDraft({ ...siteDraft, heroTitleBefore: e.target.value })} className={inputCls} /></label>
                  <label className="block text-xs font-medium text-neutral-700">Accent Word (Grey)<input type="text" maxLength={80} value={siteDraft.heroTitleAccent} onChange={(e) => setSiteDraft({ ...siteDraft, heroTitleAccent: e.target.value })} className={inputCls} /></label>
                  <label className="block text-xs font-medium text-neutral-700">Headline Part 2 (Black)<input type="text" maxLength={120} value={siteDraft.heroTitleAfter} onChange={(e) => setSiteDraft({ ...siteDraft, heroTitleAfter: e.target.value })} className={inputCls} /></label>
                  <label className="block text-xs font-medium text-neutral-700 sm:col-span-2 lg:col-span-3">Hero Description<textarea rows={2} maxLength={500} value={siteDraft.heroDescription} onChange={(e) => setSiteDraft({ ...siteDraft, heroDescription: e.target.value })} className="mt-1 w-full rounded-lg border border-neutral-200 bg-neutral-50/60 px-3 py-2 text-sm font-normal focus:border-neutral-950 focus:bg-white focus:outline-none" /></label>
                  <label className="block text-xs font-medium text-neutral-700">Primary Button Text<input type="text" maxLength={60} value={siteDraft.heroPrimaryCta} onChange={(e) => setSiteDraft({ ...siteDraft, heroPrimaryCta: e.target.value })} className={inputCls} /></label>
                  <label className="block text-xs font-medium text-neutral-700">Secondary Button Text<input type="text" maxLength={60} value={siteDraft.heroSecondaryCta} onChange={(e) => setSiteDraft({ ...siteDraft, heroSecondaryCta: e.target.value })} className={inputCls} /></label>
                  <label className="block text-xs font-medium text-neutral-700">Scroll Hint Text<input type="text" maxLength={100} value={siteDraft.heroScrollHint} onChange={(e) => setSiteDraft({ ...siteDraft, heroScrollHint: e.target.value })} className={inputCls} /></label>
                </div>
              </div>

              {/* My Recent Work Section */}
              <div className="space-y-4 rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-neutral-950">My Recent Work Section</h3>
                  <label className={toggleCls}>
                    <input type="checkbox" checked={siteDraft.showWork} onChange={(e) => setSiteDraft({ ...siteDraft, showWork: e.target.checked })} className="h-4 w-4 accent-neutral-950" />
                    Show on site
                  </label>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <label className="block text-xs font-medium text-neutral-700">Index Label<input type="text" maxLength={12} value={siteDraft.workIndexLabel} onChange={(e) => setSiteDraft({ ...siteDraft, workIndexLabel: e.target.value })} className={`${inputCls} font-mono tabular-nums`} /></label>
                  <label className="block text-xs font-medium text-neutral-700">Eyebrow<input type="text" maxLength={80} value={siteDraft.workEyebrow} onChange={(e) => setSiteDraft({ ...siteDraft, workEyebrow: e.target.value })} className={inputCls} /></label>
                  <label className="block text-xs font-medium text-neutral-700 sm:col-span-2">Heading<input type="text" maxLength={120} value={siteDraft.workHeading} onChange={(e) => setSiteDraft({ ...siteDraft, workHeading: e.target.value })} className={inputCls} /></label>
                  <label className="block text-xs font-medium text-neutral-700 sm:col-span-2 lg:col-span-3">Subtitle<input type="text" maxLength={300} value={siteDraft.workSubtitle} onChange={(e) => setSiteDraft({ ...siteDraft, workSubtitle: e.target.value })} className={inputCls} /></label>
                  <label className="block text-xs font-medium text-neutral-700">Helper Hint<input type="text" maxLength={200} value={siteDraft.workHint} onChange={(e) => setSiteDraft({ ...siteDraft, workHint: e.target.value })} className={inputCls} /></label>
                </div>
              </div>

              {/* About Me Section */}
              <div className="space-y-4 rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-neutral-950">About Me Section</h3>
                  <label className={toggleCls}>
                    <input type="checkbox" checked={siteDraft.showAbout} onChange={(e) => setSiteDraft({ ...siteDraft, showAbout: e.target.checked })} className="h-4 w-4 accent-neutral-950" />
                    Show on site
                  </label>
                </div>
                <div className="flex flex-wrap items-center gap-4 rounded-xl border border-neutral-200 bg-neutral-50/70 p-4">
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded-full border border-neutral-200 bg-white">
                    <CloudImage
                      src={siteDraft.aboutLogoUrl || DK_LOGO_URL}
                      alt="About logo preview"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="min-w-[200px] flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        ref={logoFileRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        onChange={handleUploadAboutLogo}
                        className="hidden"
                        id="about-logo-upload"
                      />
                      <label
                        htmlFor="about-logo-upload"
                        className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-neutral-950 px-3.5 text-xs font-medium text-white hover:bg-neutral-800"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        {uploadingLogo ? 'Uploading...' : 'Upload New Logo'}
                      </label>
                      <button
                        type="button"
                        onClick={() => setSiteDraft({ ...siteDraft, aboutLogoUrl: DK_LOGO_URL })}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 text-xs font-medium text-neutral-700 hover:bg-neutral-100"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Reset Default Logo
                      </button>
                    </div>
                    <input
                      type="text"
                      maxLength={500}
                      value={siteDraft.aboutLogoUrl}
                      onChange={(e) => setSiteDraft({ ...siteDraft, aboutLogoUrl: e.target.value })}
                      placeholder="Or paste logo image URL"
                      className="h-9 w-full rounded-lg border border-neutral-200 bg-white px-3 text-xs text-neutral-700"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <label className="block text-xs font-medium text-neutral-700">Index Label<input type="text" maxLength={12} value={siteDraft.aboutIndexLabel} onChange={(e) => setSiteDraft({ ...siteDraft, aboutIndexLabel: e.target.value })} className={`${inputCls} font-mono tabular-nums`} /></label>
                  <label className="block text-xs font-medium text-neutral-700">Eyebrow<input type="text" maxLength={80} value={siteDraft.aboutEyebrow} onChange={(e) => setSiteDraft({ ...siteDraft, aboutEyebrow: e.target.value })} className={inputCls} /></label>
                  <label className="block text-xs font-medium text-neutral-700">Heading<input type="text" maxLength={120} value={siteDraft.aboutHeading} onChange={(e) => setSiteDraft({ ...siteDraft, aboutHeading: e.target.value })} className={inputCls} /></label>
                  <label className="block text-xs font-medium text-neutral-700 sm:col-span-3">About Me Text (blank line for new paragraph)<textarea rows={4} maxLength={1200} value={siteDraft.aboutBody} onChange={(e) => setSiteDraft({ ...siteDraft, aboutBody: e.target.value })} className="mt-1 w-full rounded-lg border border-neutral-200 bg-neutral-50/60 px-3 py-2 text-sm font-normal focus:border-neutral-950 focus:bg-white focus:outline-none" /></label>
                </div>
              </div>

              {/* Testimonials Section Header */}
              <div className="space-y-4 rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-neutral-950">Testimonials Section Text</h3>
                  <label className={toggleCls}>
                    <input type="checkbox" checked={siteDraft.showTestimonials} onChange={(e) => setSiteDraft({ ...siteDraft, showTestimonials: e.target.checked })} className="h-4 w-4 accent-neutral-950" />
                    Show on site
                  </label>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <label className="block text-xs font-medium text-neutral-700">Index Label<input type="text" maxLength={12} value={siteDraft.testimonialsIndexLabel} onChange={(e) => setSiteDraft({ ...siteDraft, testimonialsIndexLabel: e.target.value })} className={`${inputCls} font-mono tabular-nums`} /></label>
                  <label className="block text-xs font-medium text-neutral-700">Eyebrow<input type="text" maxLength={80} value={siteDraft.testimonialsEyebrow} onChange={(e) => setSiteDraft({ ...siteDraft, testimonialsEyebrow: e.target.value })} className={inputCls} /></label>
                  <label className="block text-xs font-medium text-neutral-700">Heading<input type="text" maxLength={120} value={siteDraft.testimonialsHeading} onChange={(e) => setSiteDraft({ ...siteDraft, testimonialsHeading: e.target.value })} className={inputCls} /></label>
                  <label className="block text-xs font-medium text-neutral-700">Subtitle<input type="text" maxLength={300} value={siteDraft.testimonialsSubtitle} onChange={(e) => setSiteDraft({ ...siteDraft, testimonialsSubtitle: e.target.value })} className={inputCls} /></label>
                </div>
              </div>

              {/* Footer Section Controls (Royal OP-style CTA + Links) */}
              <div className="space-y-4 rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-neutral-950">Footer CTA &amp; Contact Links</h3>
                    <p className="mt-0.5 text-xs text-neutral-500">
                      Controls the closing &ldquo;LET&apos;S WORK TOGETHER&rdquo; footer, logo, copyright, email, WhatsApp icon button, and Instagram icon.
                    </p>
                  </div>
                  <label className={toggleCls}>
                    <input type="checkbox" checked={siteDraft.showFooter} onChange={(e) => setSiteDraft({ ...siteDraft, showFooter: e.target.checked })} className="h-4 w-4 accent-neutral-950" />
                    Show footer
                  </label>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <label className="block text-xs font-medium text-neutral-700">Footer Style
                    <select
                      value={siteDraft.footerStyle || 'monochrome'}
                      onChange={(e) => setSiteDraft({ ...siteDraft, footerStyle: e.target.value as FooterStyle })}
                      className={inputCls}
                    >
                      <option value="monochrome">White &amp; Light Grey Gradient</option>
                      <option value="royal-amber">Royal Amber Glow</option>
                    </select>
                  </label>
                  <label className="block text-xs font-medium text-neutral-700">Top Status Line<input type="text" maxLength={80} value={siteDraft.footerAvailability} onChange={(e) => setSiteDraft({ ...siteDraft, footerAvailability: e.target.value })} placeholder="Available for projects" className={inputCls} /></label>
                  <label className="block text-xs font-medium text-neutral-700">Big Heading<input type="text" maxLength={120} value={siteDraft.footerCtaHeading} onChange={(e) => setSiteDraft({ ...siteDraft, footerCtaHeading: e.target.value })} placeholder="LET'S WORK TOGETHER" className={inputCls} /></label>
                  <label className="block text-xs font-medium text-neutral-700 sm:col-span-2 lg:col-span-3">Subtitle Line<input type="text" maxLength={260} value={siteDraft.footerCtaSubtitle} onChange={(e) => setSiteDraft({ ...siteDraft, footerCtaSubtitle: e.target.value })} className={inputCls} /></label>
                  <label className="block text-xs font-medium text-neutral-700">Contact Button Text<input type="text" maxLength={60} value={siteDraft.footerCtaButtonLabel} onChange={(e) => setSiteDraft({ ...siteDraft, footerCtaButtonLabel: e.target.value })} placeholder="Contact" className={inputCls} /></label>
                  <label className="block text-xs font-medium text-neutral-700 sm:col-span-2">Custom Contact Button Link (optional)<input type="text" maxLength={300} value={siteDraft.footerCtaHref} onChange={(e) => setSiteDraft({ ...siteDraft, footerCtaHref: e.target.value })} placeholder="Leave blank to auto-open WhatsApp / Email / Instagram" className={inputCls} /></label>
                  <label className="block text-xs font-medium text-neutral-700">Footer Email ID<input type="email" maxLength={160} value={siteDraft.contactEmail} onChange={(e) => setSiteDraft({ ...siteDraft, contactEmail: e.target.value })} className={inputCls} /></label>
                  <label className="block text-xs font-medium text-neutral-700">WhatsApp Number or wa.me Link<input type="text" maxLength={300} value={siteDraft.whatsappUrl} onChange={(e) => setSiteDraft({ ...siteDraft, whatsappUrl: e.target.value })} placeholder="919876543210 or https://wa.me/..." className={inputCls} /></label>
                  <label className="block text-xs font-medium text-neutral-700">Copyright Text<input type="text" maxLength={120} value={siteDraft.footerCopyright} onChange={(e) => setSiteDraft({ ...siteDraft, footerCopyright: e.target.value })} placeholder="All rights reserved." className={inputCls} /></label>
                  <label className="block text-xs font-medium text-neutral-700">Phone Number (optional)<input type="tel" maxLength={40} value={siteDraft.contactPhone} onChange={(e) => setSiteDraft({ ...siteDraft, contactPhone: e.target.value })} placeholder="+91 ..." className={inputCls} /></label>
                  <label className="block text-xs font-medium text-neutral-700">Instagram Handle<input type="text" maxLength={80} value={siteDraft.instagramHandle} onChange={(e) => setSiteDraft({ ...siteDraft, instagramHandle: e.target.value })} className={inputCls} /></label>
                  <label className="block text-xs font-medium text-neutral-700">Instagram URL<input type="url" maxLength={300} value={siteDraft.instagramUrl} onChange={(e) => setSiteDraft({ ...siteDraft, instagramUrl: e.target.value })} className={inputCls} /></label>
                </div>
                <div className="flex flex-wrap gap-x-6 gap-y-3 pt-1">
                  <label className={toggleCls}>
                    <input type="checkbox" checked={siteDraft.showFooterEmail} onChange={(e) => setSiteDraft({ ...siteDraft, showFooterEmail: e.target.checked })} className="h-4 w-4 accent-neutral-950" />
                    Show Email ID
                  </label>
                  <label className={toggleCls}>
                    <input type="checkbox" checked={siteDraft.showFooterWhatsApp} onChange={(e) => setSiteDraft({ ...siteDraft, showFooterWhatsApp: e.target.checked })} className="h-4 w-4 accent-neutral-950" />
                    Show WhatsApp icon button
                  </label>
                  <label className={toggleCls}>
                    <input type="checkbox" checked={siteDraft.showFooterInstagram} onChange={(e) => setSiteDraft({ ...siteDraft, showFooterInstagram: e.target.checked })} className="h-4 w-4 accent-neutral-950" />
                    Show Instagram icon button
                  </label>
                  <label className={toggleCls}>
                    <input type="checkbox" checked={siteDraft.showFooterPhone} onChange={(e) => setSiteDraft({ ...siteDraft, showFooterPhone: e.target.checked })} className="h-4 w-4 accent-neutral-950" />
                    Show Phone text (off by default)
                  </label>
                </div>
              </div>

              {/* Optional Extra Sections (Collapsed by default) */}
              <details className="rounded-2xl border border-neutral-200 bg-white">
                <summary className="cursor-pointer list-none px-5 py-4 text-sm font-semibold text-neutral-700 hover:text-neutral-950 sm:px-6">
                  Optional Extra Sections (Stats, Services, FAQ, Order Form)
                </summary>
                <div className="space-y-6 border-t border-neutral-200 px-5 py-5 sm:px-6">
                  {/* Statistics Strip */}
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Statistics Cards</h4>
                      <label className={toggleCls}>
                        <input type="checkbox" checked={siteDraft.showStats} onChange={(e) => setSiteDraft({ ...siteDraft, showStats: e.target.checked })} className="h-4 w-4 accent-neutral-950" />
                        Show on site
                      </label>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      {siteDraft.stats.map((st, idx) => (
                        <div key={idx} className="space-y-2 rounded-xl border border-neutral-200 bg-neutral-50 p-3">
                          <input type="text" maxLength={40} value={st.value} placeholder={idx === 0 ? 'e.g. 500+' : idx === 1 ? 'e.g. 12M+' : 'e.g. 24h'} onChange={(e) => {
                            const next = [...siteDraft.stats];
                            next[idx] = { ...next[idx], value: e.target.value };
                            setSiteDraft({ ...siteDraft, stats: next });
                          }} className="h-9 w-full rounded-lg border border-neutral-200 bg-white px-2.5 font-mono text-sm tabular-nums" />
                          <input type="text" maxLength={80} value={st.label} placeholder={idx === 0 ? 'Thumbnails Designed' : idx === 1 ? 'Creator Views' : 'Turnaround Time'} onChange={(e) => {
                            const next = [...siteDraft.stats];
                            next[idx] = { ...next[idx], label: e.target.value };
                            setSiteDraft({ ...siteDraft, stats: next });
                          }} className="h-9 w-full rounded-lg border border-neutral-200 bg-white px-2.5 text-xs" />
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Services Text */}
                  <div className="space-y-3 border-t border-neutral-100 pt-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Services Section Text</h4>
                      <label className={toggleCls}>
                        <input type="checkbox" checked={siteDraft.showServices} onChange={(e) => setSiteDraft({ ...siteDraft, showServices: e.target.checked })} className="h-4 w-4 accent-neutral-950" />
                        Show on site
                      </label>
                    </div>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <label className="block text-xs font-medium text-neutral-700">Nav Link Label<input type="text" maxLength={40} value={siteDraft.navServicesLabel} onChange={(e) => setSiteDraft({ ...siteDraft, navServicesLabel: e.target.value })} className={inputCls} /></label>
                      <label className="block text-xs font-medium text-neutral-700">Eyebrow<input type="text" maxLength={80} value={siteDraft.servicesEyebrow} onChange={(e) => setSiteDraft({ ...siteDraft, servicesEyebrow: e.target.value })} className={inputCls} /></label>
                      <label className="block text-xs font-medium text-neutral-700">Heading<input type="text" maxLength={120} value={siteDraft.servicesHeading} onChange={(e) => setSiteDraft({ ...siteDraft, servicesHeading: e.target.value })} className={inputCls} /></label>
                      <label className="block text-xs font-medium text-neutral-700">Subtitle<input type="text" maxLength={300} value={siteDraft.servicesSubtitle} onChange={(e) => setSiteDraft({ ...siteDraft, servicesSubtitle: e.target.value })} className={inputCls} /></label>
                      <label className="block text-xs font-medium text-neutral-700 sm:col-span-2">Card Action Label<input type="text" maxLength={60} value={siteDraft.serviceCtaLabel} onChange={(e) => setSiteDraft({ ...siteDraft, serviceCtaLabel: e.target.value })} className={inputCls} /></label>
                    </div>
                  </div>

                  {/* FAQ Text */}
                  <div className="space-y-3 border-t border-neutral-100 pt-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">FAQ Section Text</h4>
                      <label className={toggleCls}>
                        <input type="checkbox" checked={siteDraft.showFaq} onChange={(e) => setSiteDraft({ ...siteDraft, showFaq: e.target.checked })} className="h-4 w-4 accent-neutral-950" />
                        Show on site
                      </label>
                    </div>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                      <label className="block text-xs font-medium text-neutral-700">Nav Link Label<input type="text" maxLength={40} value={siteDraft.navFaqLabel} onChange={(e) => setSiteDraft({ ...siteDraft, navFaqLabel: e.target.value })} className={inputCls} /></label>
                      <label className="block text-xs font-medium text-neutral-700">Eyebrow<input type="text" maxLength={80} value={siteDraft.faqEyebrow} onChange={(e) => setSiteDraft({ ...siteDraft, faqEyebrow: e.target.value })} className={inputCls} /></label>
                      <label className="block text-xs font-medium text-neutral-700">Heading<input type="text" maxLength={120} value={siteDraft.faqHeading} onChange={(e) => setSiteDraft({ ...siteDraft, faqHeading: e.target.value })} className={inputCls} /></label>
                      <label className="block text-xs font-medium text-neutral-700">Subtitle<input type="text" maxLength={300} value={siteDraft.faqSubtitle} onChange={(e) => setSiteDraft({ ...siteDraft, faqSubtitle: e.target.value })} className={inputCls} /></label>
                    </div>
                  </div>

                  {/* Order Form Text */}
                  <div className="space-y-3 border-t border-neutral-100 pt-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Order Form Section</h4>
                      <label className={toggleCls}>
                        <input type="checkbox" checked={siteDraft.showOrder} onChange={(e) => setSiteDraft({ ...siteDraft, showOrder: e.target.checked })} className="h-4 w-4 accent-neutral-950" />
                        Show on site
                      </label>
                    </div>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      <label className="block text-xs font-medium text-neutral-700">Nav CTA Label<input type="text" maxLength={60} value={siteDraft.navCtaLabel} onChange={(e) => setSiteDraft({ ...siteDraft, navCtaLabel: e.target.value })} className={inputCls} /></label>
                      <label className="block text-xs font-medium text-neutral-700">Eyebrow<input type="text" maxLength={80} value={siteDraft.orderEyebrow} onChange={(e) => setSiteDraft({ ...siteDraft, orderEyebrow: e.target.value })} className={inputCls} /></label>
                      <label className="block text-xs font-medium text-neutral-700">Heading<input type="text" maxLength={120} value={siteDraft.orderHeading} onChange={(e) => setSiteDraft({ ...siteDraft, orderHeading: e.target.value })} className={inputCls} /></label>
                      <label className="block text-xs font-medium text-neutral-700">Submit Button<input type="text" maxLength={60} value={siteDraft.orderButtonText} onChange={(e) => setSiteDraft({ ...siteDraft, orderButtonText: e.target.value })} className={inputCls} /></label>
                      <label className="block text-xs font-medium text-neutral-700 sm:col-span-2">Subtitle<input type="text" maxLength={300} value={siteDraft.orderSubtitle} onChange={(e) => setSiteDraft({ ...siteDraft, orderSubtitle: e.target.value })} className={inputCls} /></label>
                      <label className="block text-xs font-medium text-neutral-700">Name Label<input type="text" maxLength={60} value={siteDraft.orderNameLabel} onChange={(e) => setSiteDraft({ ...siteDraft, orderNameLabel: e.target.value })} className={inputCls} /></label>
                      <label className="block text-xs font-medium text-neutral-700">Name Placeholder<input type="text" maxLength={100} value={siteDraft.orderNamePlaceholder} onChange={(e) => setSiteDraft({ ...siteDraft, orderNamePlaceholder: e.target.value })} className={inputCls} /></label>
                      <label className="block text-xs font-medium text-neutral-700">Service Label<input type="text" maxLength={60} value={siteDraft.orderServiceLabel} onChange={(e) => setSiteDraft({ ...siteDraft, orderServiceLabel: e.target.value })} className={inputCls} /></label>
                      <label className="block text-xs font-medium text-neutral-700">Contact Label<input type="text" maxLength={80} value={siteDraft.orderContactLabel} onChange={(e) => setSiteDraft({ ...siteDraft, orderContactLabel: e.target.value })} className={inputCls} /></label>
                      <label className="block text-xs font-medium text-neutral-700 sm:col-span-2">Contact Placeholder<input type="text" maxLength={100} value={siteDraft.orderContactPlaceholder} onChange={(e) => setSiteDraft({ ...siteDraft, orderContactPlaceholder: e.target.value })} className={inputCls} /></label>
                    </div>
                  </div>
                </div>
              </details>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={savingSite}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-neutral-950 px-6 text-xs font-medium text-white hover:bg-neutral-800 disabled:opacity-60"
                >
                  <Save className="h-3.5 w-3.5" />
                  {savingSite ? 'Saving...' : 'Save All Changes'}
                </button>
              </div>
            </form>
          )}

          {/* TEXT & FONTS TAB */}
          {activeTab === 'fonts' && (
            <form onSubmit={(e) => handleSaveSiteConfig(e)} className="space-y-5">
              <div className="sticky top-16 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-white/95 px-5 py-4 backdrop-blur-md">
                <div>
                  <h2 className="font-display flex items-center gap-2 text-base font-semibold tracking-tight text-neutral-950">
                    <span>Text &amp; Fonts</span>
                    {hasUnsavedSiteChanges && (
                      <span className="rounded bg-neutral-950 px-2 py-0.5 text-[10px] font-medium text-white">
                        Unsaved
                      </span>
                    )}
                  </h2>
                  <p className="text-xs text-neutral-500">
                    Pick any font below to preview live inside Admin, then save to update your main website across all devices.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setSiteDraft({
                        ...siteDraft,
                        bodyFont: DEFAULT_SITE_CONFIG.bodyFont,
                        headingFont: DEFAULT_SITE_CONFIG.headingFont,
                        brandFont: DEFAULT_SITE_CONFIG.brandFont,
                      })
                    }
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset Default
                  </button>
                  <button
                    type="submit"
                    disabled={savingSite}
                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-neutral-950 px-5 text-xs font-medium text-white hover:bg-neutral-800 disabled:opacity-60"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {savingSite ? 'Saving...' : 'Save Fonts Live'}
                  </button>
                </div>
              </div>

              {/* Live Typography Preview Card */}
              <div className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-neutral-400">
                    Live Preview (Admin + Main Website)
                  </p>
                  <span className="font-mono text-[11px] text-neutral-500">
                    Body: {siteDraft.bodyFont} · Headings: {siteDraft.headingFont} · Logo: {siteDraft.brandFont}
                  </span>
                </div>
                <div className="mt-3 rounded-xl border border-neutral-200 bg-neutral-50/70 p-5">
                  <span className="font-pixel inline-block text-sm uppercase tracking-wider text-neutral-800">
                    {siteDraft.brandName || 'DK GFX'}
                  </span>
                  <h3 className="font-display mt-2 text-2xl font-bold tracking-tight text-neutral-950 sm:text-3xl">
                    {siteDraft.heroTitleBefore || 'Thumbnails With Impact'}
                  </h3>
                  <p className="mt-2 max-w-2xl text-xs leading-relaxed text-neutral-600 sm:text-sm">
                    {siteDraft.aboutBody ||
                      "I'm Devansh Kapoor, the designer behind DK GFX. With 3 years of experience I understand what makes a thumbnail stand out, grab attention and give viewers a reason to click."}
                  </p>
                </div>
              </div>

              {/* One-Click Font Pair Presets */}
              <div className="space-y-3 rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6">
                <div>
                  <h3 className="text-sm font-semibold text-neutral-950">Quick Font Presets</h3>
                  <p className="mt-0.5 text-xs text-neutral-500">
                    Apply a ready-made pairing in one click, or customize each font individually below.
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
                  {FONT_PRESETS.map((preset) => {
                    const active =
                      siteDraft.bodyFont === preset.bodyFont &&
                      siteDraft.headingFont === preset.headingFont &&
                      siteDraft.brandFont === preset.brandFont;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          setSiteDraft({
                            ...siteDraft,
                            bodyFont: preset.bodyFont,
                            headingFont: preset.headingFont,
                            brandFont: preset.brandFont,
                          })
                        }
                        className={`rounded-xl border p-3 text-left transition-colors ${
                          active
                            ? 'border-neutral-950 bg-neutral-950 text-white'
                            : 'border-neutral-200 bg-neutral-50/70 text-neutral-900 hover:border-neutral-400 hover:bg-white'
                        }`}
                      >
                        <p
                          className="text-sm font-bold tracking-tight"
                          style={{ fontFamily: getFontPreviewFamily(preset.headingFont) }}
                        >
                          {preset.label}
                        </p>
                        <p
                          className={`mt-1 text-[11px] ${
                            active ? 'text-white/75' : 'text-neutral-500'
                          }`}
                          style={{ fontFamily: getFontPreviewFamily(preset.bodyFont) }}
                        >
                          {preset.subtitle}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Body Text Font */}
              <div className="space-y-4 rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-neutral-950">Body Text Font</h3>
                    <p className="mt-0.5 text-xs text-neutral-500">
                      Applies to all normal text, descriptions, buttons, navigation links, reviews, and Admin text.
                    </p>
                  </div>
                  <select
                    value={siteDraft.bodyFont}
                    onChange={(e) => setSiteDraft({ ...siteDraft, bodyFont: e.target.value })}
                    className="h-9 rounded-lg border border-neutral-200 bg-white px-3 text-xs font-medium text-neutral-900"
                  >
                    {BODY_FONT_OPTIONS.map((font) => (
                      <option key={font.name} value={font.name}>
                        {font.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {BODY_FONT_OPTIONS.map((font) => {
                    const selected = siteDraft.bodyFont.toLowerCase() === font.name.toLowerCase();
                    return (
                      <button
                        key={font.name}
                        type="button"
                        onClick={() => setSiteDraft({ ...siteDraft, bodyFont: font.name })}
                        className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition-colors ${
                          selected
                            ? 'border-neutral-950 bg-neutral-950 text-white'
                            : 'border-neutral-200 bg-neutral-50/60 text-neutral-950 hover:border-neutral-400 hover:bg-white'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="text-xs font-semibold">{font.label}</span>
                          {selected && <Check className="h-3.5 w-3.5 shrink-0" />}
                        </div>
                        <span
                          className={`mt-1.5 text-sm leading-snug ${
                            selected ? 'text-white/85' : 'text-neutral-600'
                          }`}
                          style={{ fontFamily: getFontPreviewFamily(font.name) }}
                        >
                          Turning ideas into thumbnails · AaBbCc 123
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Heading Font */}
              <div className="space-y-4 rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-neutral-950">Heading Font</h3>
                    <p className="mt-0.5 text-xs text-neutral-500">
                      Applies to Hero title, section headings (My Recent Work, About Me, Reviews), and Admin headings.
                    </p>
                  </div>
                  <select
                    value={siteDraft.headingFont}
                    onChange={(e) => setSiteDraft({ ...siteDraft, headingFont: e.target.value })}
                    className="h-9 rounded-lg border border-neutral-200 bg-white px-3 text-xs font-medium text-neutral-900"
                  >
                    {HEADING_FONT_OPTIONS.map((font) => (
                      <option key={font.name} value={font.name}>
                        {font.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {HEADING_FONT_OPTIONS.map((font) => {
                    const selected = siteDraft.headingFont.toLowerCase() === font.name.toLowerCase();
                    return (
                      <button
                        key={font.name}
                        type="button"
                        onClick={() => setSiteDraft({ ...siteDraft, headingFont: font.name })}
                        className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition-colors ${
                          selected
                            ? 'border-neutral-950 bg-neutral-950 text-white'
                            : 'border-neutral-200 bg-neutral-50/60 text-neutral-950 hover:border-neutral-400 hover:bg-white'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="text-xs font-semibold">{font.label}</span>
                          {selected && <Check className="h-3.5 w-3.5 shrink-0" />}
                        </div>
                        <span
                          className={`mt-1.5 text-lg font-bold tracking-tight ${
                            selected ? 'text-white' : 'text-neutral-900'
                          }`}
                          style={{ fontFamily: getFontPreviewFamily(font.name) }}
                        >
                          Thumbnails With Impact
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Brand / Logo Wordmark Font */}
              <div className="space-y-4 rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-neutral-950">Brand / Logo Wordmark Font</h3>
                    <p className="mt-0.5 text-xs text-neutral-500">
                      Applies to the {siteDraft.brandName || 'DK GFX'} wordmark in the navbar, footer, and Admin top bar.
                    </p>
                  </div>
                  <select
                    value={siteDraft.brandFont}
                    onChange={(e) => setSiteDraft({ ...siteDraft, brandFont: e.target.value })}
                    className="h-9 rounded-lg border border-neutral-200 bg-white px-3 text-xs font-medium text-neutral-900"
                  >
                    {BRAND_FONT_OPTIONS.map((font) => (
                      <option key={font.name} value={font.name}>
                        {font.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {BRAND_FONT_OPTIONS.map((font) => {
                    const selected = siteDraft.brandFont.toLowerCase() === font.name.toLowerCase();
                    return (
                      <button
                        key={font.name}
                        type="button"
                        onClick={() => setSiteDraft({ ...siteDraft, brandFont: font.name })}
                        className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition-colors ${
                          selected
                            ? 'border-neutral-950 bg-neutral-950 text-white'
                            : 'border-neutral-200 bg-neutral-50/60 text-neutral-950 hover:border-neutral-400 hover:bg-white'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="text-xs font-semibold">{font.label}</span>
                          {selected && <Check className="h-3.5 w-3.5 shrink-0" />}
                        </div>
                        <span
                          className={`mt-1.5 text-base font-bold uppercase tracking-wider ${
                            selected ? 'text-white' : 'text-neutral-900'
                          }`}
                          style={{ fontFamily: getFontPreviewFamily(font.name) }}
                        >
                          {siteDraft.brandName || 'DK GFX'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </form>
          )}

          {/* PORTFOLIO TAB */}
          {activeTab === 'portfolio' && (
            <section className="space-y-6">
              <form onSubmit={handleAddPortfolio} className="space-y-4 rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6">
                <div>
                  <h2 className="font-display text-base font-semibold tracking-tight text-neutral-950">Add Thumbnail</h2>
                  <p className="mt-0.5 text-xs text-neutral-500">
                    Upload an image file (PNG/JPG/WEBP) or paste any image URL or Google Drive share link.
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <input type="text" maxLength={120} placeholder="Title (e.g. Creator Spotlight)" value={newWorkTitle} onChange={(e) => setNewWorkTitle(e.target.value)} className="h-10 rounded-lg border border-neutral-200 px-3 text-sm" />
                  <select value={newWorkCategory} onChange={(e) => setNewWorkCategory(e.target.value)} className="h-10 rounded-lg border border-neutral-200 bg-white px-3 text-sm">
                    {availableCategories.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                  <select value={newWorkRow} onChange={(e) => setNewWorkRow(Number(e.target.value))} className="h-10 rounded-lg border border-neutral-200 bg-white px-3 text-sm">
                    <option value={1}>Row 1</option>
                    <option value={2}>Row 2</option>
                    <option value={3}>Row 3</option>
                  </select>
                  <input type="number" placeholder="Sort order" value={newWorkSort} onChange={(e) => setNewWorkSort(Number(e.target.value))} className="h-10 rounded-lg border border-neutral-200 px-3 font-mono text-sm tabular-nums" />
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={handleNewImageFile}
                    className="hidden"
                    id="work-upload-file"
                  />
                  <label
                    htmlFor="work-upload-file"
                    className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-neutral-200 bg-neutral-50 px-4 text-xs font-medium text-neutral-800 hover:bg-neutral-100"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    {newWorkFileName ? newWorkFileName : 'Upload Image'}
                  </label>
                  <input
                    type="text"
                    maxLength={1000}
                    placeholder="Or paste https://... or Google Drive file link"
                    value={newWorkUrl}
                    onChange={(e) => {
                      setNewWorkUrl(e.target.value);
                      if (e.target.value) {
                        setNewWorkFile(null);
                        setNewWorkFileName('');
                      }
                    }}
                    className="h-10 min-w-[240px] flex-1 rounded-lg border border-neutral-200 px-3 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={addingPortfolio}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-neutral-950 px-5 text-xs font-medium text-white hover:bg-neutral-800 disabled:opacity-60"
                >
                  <Plus className="h-4 w-4" />
                  {addingPortfolio ? 'Uploading...' : 'Add to Gallery'}
                </button>
              </form>

              <div className="flex flex-wrap items-center gap-1.5">
                {['All', ...availableCategories].map((cat) => (
                  <button key={cat} type="button" onClick={() => setPortfolioFilter(cat)} className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${portfolioFilter === cat ? 'bg-neutral-950 text-white' : 'border border-neutral-200 bg-white text-neutral-600 hover:text-neutral-950'}`}>
                    {cat}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {filteredPortfolio.map((item) => {
                  const delKey = `portfolio-${item.id}`;
                  return (
                    <div key={item.id} className="overflow-hidden rounded-2xl border border-neutral-200 bg-white">
                      <div className="relative aspect-video w-full overflow-hidden bg-neutral-100">
                        <CloudImage src={item.image_url} alt={item.title || 'Portfolio item'} referrerPolicy="no-referrer" className="h-full w-full object-cover" />
                      </div>
                      <div className="space-y-2.5 p-4">
                        <input type="text" maxLength={120} value={item.title} onChange={(e) => setPortfolio((prev) => prev.map((p) => (p.id === item.id ? { ...p, title: e.target.value } : p)))} className="h-9 w-full rounded-lg border border-neutral-200 px-3 text-sm" />
                        <div className="flex items-center gap-2">
                          <input type="text" maxLength={1000} value={item.image_url} placeholder="Image URL or Google Drive link" onChange={(e) => setPortfolio((prev) => prev.map((p) => (p.id === item.id ? { ...p, image_url: e.target.value } : p)))} className="h-9 min-w-0 flex-1 rounded-lg border border-neutral-200 px-3 text-xs text-neutral-600" />
                          <label className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-neutral-200 bg-neutral-50 px-3 text-xs font-medium text-neutral-800 hover:bg-neutral-100">
                            <Upload className="h-3.5 w-3.5" />
                            {replacingId === item.id ? 'Uploading...' : 'Replace'}
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp,image/gif"
                              className="hidden"
                              disabled={replacingId === item.id}
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) void handleReplacePortfolioImage(item, file);
                                e.target.value = '';
                              }}
                            />
                          </label>
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          <select value={item.category} onChange={(e) => setPortfolio((prev) => prev.map((p) => (p.id === item.id ? { ...p, category: e.target.value } : p)))} className="h-9 rounded-lg border border-neutral-200 bg-white px-2 text-xs">
                            {availableCategories.map((c) => <option key={c} value={c}>{c}</option>)}
                          </select>
                          <select value={item.row_group} onChange={(e) => setPortfolio((prev) => prev.map((p) => (p.id === item.id ? { ...p, row_group: Number(e.target.value) } : p)))} className="h-9 rounded-lg border border-neutral-200 bg-white px-2 text-xs">
                            <option value={1}>Row 1</option>
                            <option value={2}>Row 2</option>
                            <option value={3}>Row 3</option>
                          </select>
                          <input type="number" value={item.sort_order} onChange={(e) => setPortfolio((prev) => prev.map((p) => (p.id === item.id ? { ...p, sort_order: Number(e.target.value) } : p)))} className="h-9 rounded-lg border border-neutral-200 px-2 font-mono text-xs tabular-nums" />
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-1">
                          <button type="button" onClick={() => handleUpdatePortfolio(item)} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-neutral-950 px-3.5 text-xs font-medium text-white hover:bg-neutral-800">
                            <Save className="h-3.5 w-3.5" />
                            Save
                          </button>
                          <button type="button" onClick={() => handleDeletePortfolio(item.id)} className={`inline-flex h-9 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium ${pendingDelete === delKey ? 'border-neutral-950 bg-neutral-950 text-white' : 'border-neutral-200 text-neutral-600 hover:bg-neutral-50'}`}>
                            <Trash2 className="h-3.5 w-3.5" />
                            {pendingDelete === delKey ? 'Confirm' : 'Delete'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* CATEGORIES TAB */}
          {activeTab === 'categories' && (
            <section className="space-y-4">
              <div className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6">
                <h2 className="font-display text-base font-semibold tracking-tight text-neutral-950">Gallery Categories</h2>
                <p className="mt-1 text-xs text-neutral-500">
                  Add, rename, or remove filter tabs shown above your 3-row gallery.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <input type="text" maxLength={40} value={newCategoryName} onChange={(e) => setNewCategoryName(e.target.value)} placeholder="New category (e.g. Featured)" className="h-10 min-w-[200px] flex-1 rounded-lg border border-neutral-200 px-3 text-sm" />
                  <button
                    type="button"
                    onClick={() => {
                      const val = newCategoryName.trim();
                      if (!val) return;
                      setNewCategoryName('');
                      void handleSaveCategories([...availableCategories, val]);
                    }}
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-neutral-950 px-4 text-xs font-medium text-white hover:bg-neutral-800"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Category
                  </button>
                </div>
                <div className="mt-5 space-y-2.5">
                  {availableCategories.map((cat, idx) => (
                    <div key={`${cat}-${idx}`} className="flex items-center gap-2 rounded-xl border border-neutral-200 bg-neutral-50 p-2.5">
                      <input type="text" maxLength={40} value={cat} onChange={(e) => {
                        const next = [...availableCategories];
                        next[idx] = e.target.value;
                        setSiteDraft({ ...siteDraft, categories: next });
                      }} className="h-9 flex-1 rounded-lg border border-neutral-200 bg-white px-3 text-sm" />
                      <button type="button" onClick={() => handleSaveCategories(availableCategories.filter((_, i) => i !== idx))} className="inline-flex h-9 items-center justify-center rounded-lg border border-neutral-200 bg-white px-3 text-xs text-neutral-600 hover:bg-neutral-100">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
                <button type="button" onClick={() => handleSaveCategories(availableCategories)} className="mt-4 inline-flex h-10 items-center gap-1.5 rounded-lg bg-neutral-950 px-5 text-xs font-medium text-white hover:bg-neutral-800">
                  <Save className="h-3.5 w-3.5" />
                  Save Order & Names
                </button>
              </div>
            </section>
          )}

          {/* SERVICES TAB */}
          {activeTab === 'services' && (
            <section className="space-y-5">
              <form onSubmit={handleAddService} className="space-y-3 rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6">
                <h2 className="font-display text-base font-semibold tracking-tight text-neutral-950">Add Service</h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <input type="text" maxLength={120} placeholder="Service title" value={newService.title} onChange={(e) => setNewService({ ...newService, title: e.target.value })} className="h-10 rounded-lg border border-neutral-200 px-3 text-sm" />
                  <input type="text" maxLength={80} placeholder="Order dropdown label" value={newService.service_option} onChange={(e) => setNewService({ ...newService, service_option: e.target.value })} className="h-10 rounded-lg border border-neutral-200 px-3 text-sm" />
                  <select value={newService.icon} onChange={(e) => setNewService({ ...newService, icon: e.target.value as ServiceItem['icon'] })} className="h-10 rounded-lg border border-neutral-200 bg-white px-3 text-sm">
                    <option value="sparkles">Sparkles Icon</option>
                    <option value="gamepad">Design Icon</option>
                    <option value="cube">Box Icon</option>
                    <option value="layers">Layers Icon</option>
                  </select>
                  <input type="number" placeholder="Sort order" value={newService.sort_order} onChange={(e) => setNewService({ ...newService, sort_order: Number(e.target.value) })} className="h-10 rounded-lg border border-neutral-200 px-3 font-mono text-sm tabular-nums" />
                </div>
                <textarea rows={2} maxLength={500} placeholder="Service description" value={newService.description} onChange={(e) => setNewService({ ...newService, description: e.target.value })} className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm" />
                <button type="submit" className="inline-flex h-10 items-center gap-2 rounded-lg bg-neutral-950 px-5 text-xs font-medium text-white hover:bg-neutral-800">
                  <Plus className="h-4 w-4" />
                  Add Service
                </button>
              </form>

              <div className="space-y-3">
                {services.map((svc) => {
                  const delKey = `service-${svc.id}`;
                  return (
                    <div key={svc.id} className="space-y-3 rounded-2xl border border-neutral-200 bg-white p-5">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        <input type="text" maxLength={120} value={svc.title} onChange={(e) => setServices((prev) => prev.map((s) => (s.id === svc.id ? { ...s, title: e.target.value } : s)))} className="h-9 rounded-lg border border-neutral-200 px-3 text-sm font-medium" />
                        <input type="text" maxLength={80} value={svc.service_option} onChange={(e) => setServices((prev) => prev.map((s) => (s.id === svc.id ? { ...s, service_option: e.target.value } : s)))} className="h-9 rounded-lg border border-neutral-200 px-3 text-xs" />
                        <select value={svc.icon} onChange={(e) => setServices((prev) => prev.map((s) => (s.id === svc.id ? { ...s, icon: e.target.value as ServiceItem['icon'] } : s)))} className="h-9 rounded-lg border border-neutral-200 bg-white px-2.5 text-xs">
                          <option value="sparkles">Sparkles</option>
                          <option value="gamepad">Design</option>
                          <option value="cube">Box</option>
                          <option value="layers">Layers</option>
                        </select>
                        <input type="number" value={svc.sort_order} onChange={(e) => setServices((prev) => prev.map((s) => (s.id === svc.id ? { ...s, sort_order: Number(e.target.value) } : s)))} className="h-9 rounded-lg border border-neutral-200 px-3 font-mono text-xs tabular-nums" />
                      </div>
                      <textarea rows={2} maxLength={500} value={svc.description} onChange={(e) => setServices((prev) => prev.map((s) => (s.id === svc.id ? { ...s, description: e.target.value } : s)))} className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm" />
                      <div className="flex items-center justify-between">
                        <button type="button" onClick={() => handleSaveService(svc)} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-neutral-950 px-4 text-xs font-medium text-white hover:bg-neutral-800">
                          <Save className="h-3.5 w-3.5" />
                          Save
                        </button>
                        <button type="button" onClick={() => handleDeleteService(svc.id)} className={`inline-flex h-9 items-center gap-1 rounded-lg border px-3 text-xs font-medium ${pendingDelete === delKey ? 'border-neutral-950 bg-neutral-950 text-white' : 'border-neutral-200 text-neutral-600 hover:bg-neutral-50'}`}>
                          <Trash2 className="h-3.5 w-3.5" />
                          {pendingDelete === delKey ? 'Confirm' : 'Delete'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* FAQ TAB */}
          {activeTab === 'faqs' && (
            <section className="space-y-5">
              <form onSubmit={handleAddFaq} className="space-y-3 rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6">
                <h2 className="font-display text-base font-semibold tracking-tight text-neutral-950">Add FAQ</h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_110px]">
                  <input type="text" maxLength={240} placeholder="Question" value={newFaq.question} onChange={(e) => setNewFaq({ ...newFaq, question: e.target.value })} className="h-10 rounded-lg border border-neutral-200 px-3 text-sm" />
                  <input type="number" placeholder="Order" value={newFaq.sort_order} onChange={(e) => setNewFaq({ ...newFaq, sort_order: Number(e.target.value) })} className="h-10 rounded-lg border border-neutral-200 px-3 font-mono text-sm tabular-nums" />
                </div>
                <textarea rows={2} maxLength={1000} placeholder="Answer" value={newFaq.answer} onChange={(e) => setNewFaq({ ...newFaq, answer: e.target.value })} className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm" />
                <button type="submit" className="inline-flex h-10 items-center gap-2 rounded-lg bg-neutral-950 px-5 text-xs font-medium text-white hover:bg-neutral-800">
                  <Plus className="h-4 w-4" />
                  Add FAQ
                </button>
              </form>

              <div className="space-y-3">
                {faqs.map((faq) => {
                  const delKey = `faq-${faq.id}`;
                  return (
                    <div key={faq.id} className="space-y-3 rounded-2xl border border-neutral-200 bg-white p-5">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_100px]">
                        <input type="text" maxLength={240} value={faq.question} onChange={(e) => setFaqs((prev) => prev.map((f) => (f.id === faq.id ? { ...f, question: e.target.value } : f)))} className="h-9 rounded-lg border border-neutral-200 px-3 text-sm font-medium" />
                        <input type="number" value={faq.sort_order} onChange={(e) => setFaqs((prev) => prev.map((f) => (f.id === faq.id ? { ...f, sort_order: Number(e.target.value) } : f)))} className="h-9 rounded-lg border border-neutral-200 px-3 font-mono text-xs tabular-nums" />
                      </div>
                      <textarea rows={2} maxLength={1000} value={faq.answer} onChange={(e) => setFaqs((prev) => prev.map((f) => (f.id === faq.id ? { ...f, answer: e.target.value } : f)))} className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm" />
                      <div className="flex items-center justify-between">
                        <button type="button" onClick={() => handleSaveFaq(faq)} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-neutral-950 px-4 text-xs font-medium text-white hover:bg-neutral-800">
                          <Save className="h-3.5 w-3.5" />
                          Save
                        </button>
                        <button type="button" onClick={() => handleDeleteFaq(faq.id)} className={`inline-flex h-9 items-center gap-1 rounded-lg border px-3 text-xs font-medium ${pendingDelete === delKey ? 'border-neutral-950 bg-neutral-950 text-white' : 'border-neutral-200 text-neutral-600 hover:bg-neutral-50'}`}>
                          <Trash2 className="h-3.5 w-3.5" />
                          {pendingDelete === delKey ? 'Confirm' : 'Delete'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* REVIEWS TAB */}
          {activeTab === 'testimonials' && (
            <section className="space-y-6">
              <form onSubmit={handleAddTestimonial} className="space-y-4 rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6">
                <div>
                  <h2 className="font-display text-base font-semibold tracking-tight text-neutral-950">Add Review</h2>
                  <p className="mt-0.5 text-xs text-neutral-500">
                    Add or edit reviews shown at the bottom of your portfolio. Leave name and role blank for nameless reviews.
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <input type="text" maxLength={100} value={newTestimonial.client_name} onChange={(e) => setNewTestimonial({ ...newTestimonial, client_name: e.target.value })} placeholder="Name (optional)" className="h-10 rounded-lg border border-neutral-200 px-3 text-sm" />
                  <input type="text" maxLength={100} value={newTestimonial.client_role} onChange={(e) => setNewTestimonial({ ...newTestimonial, client_role: e.target.value })} placeholder="Role (optional)" className="h-10 rounded-lg border border-neutral-200 px-3 text-sm" />
                  <div className="flex gap-2">
                    <select value={newTestimonial.rating} onChange={(e) => setNewTestimonial({ ...newTestimonial, rating: Number(e.target.value) })} className="h-10 flex-1 rounded-lg border border-neutral-200 px-3 text-sm">
                      {[5, 4, 3, 2, 1].map((r) => (
                        <option key={r} value={r}>{r} Stars</option>
                      ))}
                    </select>
                    <input type="number" value={newTestimonial.sort_order} onChange={(e) => setNewTestimonial({ ...newTestimonial, sort_order: Number(e.target.value) })} className="h-10 w-20 rounded-lg border border-neutral-200 px-2.5 font-mono text-xs tabular-nums" />
                  </div>
                </div>
                <textarea required rows={3} maxLength={800} value={newTestimonial.review_text} onChange={(e) => setNewTestimonial({ ...newTestimonial, review_text: e.target.value })} placeholder="Review text..." className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm" />
                <button type="submit" className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-neutral-950 px-5 text-xs font-medium text-white hover:bg-neutral-800">
                  <Plus className="h-3.5 w-3.5" />
                  Add Review
                </button>
              </form>

              <div className="space-y-3">
                {testimonials.map((item) => {
                  const delKey = `test-${item.id}`;
                  return (
                    <div key={item.id} className="space-y-3 rounded-2xl border border-neutral-200 bg-white p-5">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_110px_80px]">
                        <input type="text" maxLength={100} value={item.client_name} placeholder="Name (optional)" onChange={(e) => setTestimonials((prev) => prev.map((t) => (t.id === item.id ? { ...t, client_name: e.target.value } : t)))} className="h-9 rounded-lg border border-neutral-200 px-3 text-sm font-medium" />
                        <input type="text" maxLength={100} value={item.client_role} placeholder="Role (optional)" onChange={(e) => setTestimonials((prev) => prev.map((t) => (t.id === item.id ? { ...t, client_role: e.target.value } : t)))} className="h-9 rounded-lg border border-neutral-200 px-3 text-sm" />
                        <select value={item.rating} onChange={(e) => setTestimonials((prev) => prev.map((t) => (t.id === item.id ? { ...t, rating: Number(e.target.value) } : t)))} className="h-9 rounded-lg border border-neutral-200 px-2.5 text-xs">
                          {[5, 4, 3, 2, 1].map((r) => (
                            <option key={r} value={r}>{r} Stars</option>
                          ))}
                        </select>
                        <input type="number" value={item.sort_order} onChange={(e) => setTestimonials((prev) => prev.map((t) => (t.id === item.id ? { ...t, sort_order: Number(e.target.value) } : t)))} className="h-9 rounded-lg border border-neutral-200 px-2.5 font-mono text-xs tabular-nums" />
                      </div>
                      <textarea rows={2} maxLength={800} value={item.review_text} onChange={(e) => setTestimonials((prev) => prev.map((t) => (t.id === item.id ? { ...t, review_text: e.target.value } : t)))} className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm" />
                      <div className="flex items-center justify-between">
                        <button type="button" onClick={() => handleSaveTestimonial(item)} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-neutral-950 px-4 text-xs font-medium text-white hover:bg-neutral-800">
                          <Save className="h-3.5 w-3.5" />
                          Save
                        </button>
                        <button type="button" onClick={() => handleDeleteTestimonial(item.id)} className={`inline-flex h-9 items-center gap-1 rounded-lg border px-3 text-xs font-medium ${pendingDelete === delKey ? 'border-neutral-950 bg-neutral-950 text-white' : 'border-neutral-200 text-neutral-600 hover:bg-neutral-50'}`}>
                          <Trash2 className="h-3.5 w-3.5" />
                          {pendingDelete === delKey ? 'Confirm' : 'Delete'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* SECURITY TAB */}
          {activeTab === 'security' && (
            <section className="space-y-5">
              <div className="max-w-lg space-y-3 rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6">
                <h2 className="font-display text-base font-semibold tracking-tight text-neutral-950">
                  Database &amp; Sync
                </h2>
                <p className="text-xs leading-relaxed text-neutral-600">
                  {githubSync?.enabled
                    ? `Connected to GitHub repository (${githubSync.repo} on ${githubSync.branch}). Every thumbnail upload, review, and text change is automatically saved to ${githubSync.path} and synced live across all devices.`
                    : 'Running on local database file (data/dkgfx.json). Add GITHUB_TOKEN in your Render environment variables to auto-save every admin update and uploaded thumbnail to Sk21gamers/DK-gfx across restarts.'}
                </p>
                {githubSync?.lastError && (
                  <p className="rounded-lg border border-neutral-300 bg-neutral-100 px-3 py-2 text-xs text-neutral-900">
                    Last sync note: {githubSync.lastError}
                  </p>
                )}
              </div>

              {envManaged ? (
                <div className="max-w-lg space-y-2 rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6">
                  <h2 className="font-display text-base font-semibold tracking-tight text-neutral-950">
                    Admin Password
                  </h2>
                  <p className="text-xs leading-relaxed text-neutral-600">
                    Your login password is currently managed by the <span className="font-mono text-neutral-900">ADMIN_PASSWORD</span> environment variable on Render.
                  </p>
                </div>
              ) : (
                <form
                  onSubmit={handleChangePassword}
                  className="max-w-lg space-y-4 rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6"
                >
                  <h2 className="font-display text-base font-semibold tracking-tight text-neutral-950">
                    Change Admin Password
                  </h2>
                  <p className="text-xs text-neutral-500">
                    Updates your admin password directly in the database and syncs across restarts.
                  </p>
                  <label className="block text-xs font-medium text-neutral-700">
                    Current Password
                    <input
                      type="password"
                      required
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className={inputCls}
                    />
                  </label>
                  <label className="block text-xs font-medium text-neutral-700">
                    New Password
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="At least 6 characters"
                      className={inputCls}
                    />
                  </label>
                  <button
                    type="submit"
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-neutral-950 px-5 text-xs font-medium text-white hover:bg-neutral-800"
                  >
                    <Save className="h-3.5 w-3.5" />
                    Update Password
                  </button>
                </form>
              )}
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
