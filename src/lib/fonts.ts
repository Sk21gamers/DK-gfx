export interface FontOption {
  name: string;
  label: string;
  category: 'sans-serif' | 'serif' | 'monospace';
  weights: string;
}

export const BODY_FONT_OPTIONS: FontOption[] = [
  { name: 'Plus Jakarta Sans', label: 'Plus Jakarta Sans (Default)', category: 'sans-serif', weights: '400;500;600;700' },
  { name: 'Inter', label: 'Inter', category: 'sans-serif', weights: '400;500;600;700' },
  { name: 'Poppins', label: 'Poppins', category: 'sans-serif', weights: '400;500;600;700' },
  { name: 'DM Sans', label: 'DM Sans', category: 'sans-serif', weights: '400;500;600;700' },
  { name: 'Montserrat', label: 'Montserrat', category: 'sans-serif', weights: '400;500;600;700' },
  { name: 'Outfit', label: 'Outfit', category: 'sans-serif', weights: '400;500;600;700' },
  { name: 'Manrope', label: 'Manrope', category: 'sans-serif', weights: '400;500;600;700' },
  { name: 'Space Grotesk', label: 'Space Grotesk', category: 'sans-serif', weights: '400;500;600;700' },
  { name: 'Urbanist', label: 'Urbanist', category: 'sans-serif', weights: '400;500;600;700' },
  { name: 'Roboto', label: 'Roboto', category: 'sans-serif', weights: '400;500;700' },
  { name: 'Open Sans', label: 'Open Sans', category: 'sans-serif', weights: '400;500;600;700' },
  { name: 'Lato', label: 'Lato', category: 'sans-serif', weights: '400;700' },
  { name: 'Nunito', label: 'Nunito (Rounded)', category: 'sans-serif', weights: '400;600;700' },
  { name: 'Raleway', label: 'Raleway', category: 'sans-serif', weights: '400;500;600;700' },
  { name: 'Rubik', label: 'Rubik', category: 'sans-serif', weights: '400;500;600;700' },
  { name: 'Merriweather', label: 'Merriweather (Serif)', category: 'serif', weights: '400;700' },
  { name: 'Playfair Display', label: 'Playfair Display (Serif)', category: 'serif', weights: '400;600;700' },
  { name: 'JetBrains Mono', label: 'JetBrains Mono (Mono)', category: 'monospace', weights: '400;500;600;700' },
];

export const HEADING_FONT_OPTIONS: FontOption[] = [
  { name: 'Archivo', label: 'Archivo (Default)', category: 'sans-serif', weights: '600;700;800' },
  { name: 'Syne', label: 'Syne', category: 'sans-serif', weights: '600;700;800' },
  { name: 'Bricolage Grotesque', label: 'Bricolage Grotesque', category: 'sans-serif', weights: '600;700;800' },
  { name: 'Space Grotesk', label: 'Space Grotesk', category: 'sans-serif', weights: '500;600;700' },
  { name: 'Bebas Neue', label: 'Bebas Neue (Condensed)', category: 'sans-serif', weights: '400' },
  { name: 'Oswald', label: 'Oswald', category: 'sans-serif', weights: '500;600;700' },
  { name: 'Montserrat', label: 'Montserrat', category: 'sans-serif', weights: '600;700;800' },
  { name: 'Poppins', label: 'Poppins', category: 'sans-serif', weights: '600;700;800' },
  { name: 'Outfit', label: 'Outfit', category: 'sans-serif', weights: '600;700;800' },
  { name: 'Sora', label: 'Sora', category: 'sans-serif', weights: '600;700;800' },
  { name: 'Plus Jakarta Sans', label: 'Plus Jakarta Sans', category: 'sans-serif', weights: '600;700;800' },
  { name: 'Inter', label: 'Inter', category: 'sans-serif', weights: '600;700;800' },
  { name: 'Righteous', label: 'Righteous (Display)', category: 'sans-serif', weights: '400' },
  { name: 'Playfair Display', label: 'Playfair Display (Serif)', category: 'serif', weights: '600;700;800' },
  { name: 'Cinzel', label: 'Cinzel (Classic Serif)', category: 'serif', weights: '600;700' },
];

export const BRAND_FONT_OPTIONS: FontOption[] = [
  { name: 'Silkscreen', label: 'Silkscreen (Default)', category: 'monospace', weights: '400;700' },
  { name: 'Press Start 2P', label: 'Press Start 2P (Retro)', category: 'monospace', weights: '400' },
  { name: 'Archivo', label: 'Archivo', category: 'sans-serif', weights: '700;800' },
  { name: 'Syne', label: 'Syne', category: 'sans-serif', weights: '700;800' },
  { name: 'Space Grotesk', label: 'Space Grotesk', category: 'sans-serif', weights: '700' },
  { name: 'JetBrains Mono', label: 'JetBrains Mono', category: 'monospace', weights: '600;700' },
  { name: 'Orbitron', label: 'Orbitron', category: 'sans-serif', weights: '600;700;800' },
  { name: 'Bebas Neue', label: 'Bebas Neue', category: 'sans-serif', weights: '400' },
  { name: 'Righteous', label: 'Righteous', category: 'sans-serif', weights: '400' },
];

export const FONT_PRESETS: {
  id: string;
  label: string;
  subtitle: string;
  bodyFont: string;
  headingFont: string;
  brandFont: string;
}[] = [
  {
    id: 'default',
    label: 'DK Studio (Default)',
    subtitle: 'Plus Jakarta Sans + Archivo + Silkscreen',
    bodyFont: 'Plus Jakarta Sans',
    headingFont: 'Archivo',
    brandFont: 'Silkscreen',
  },
  {
    id: 'clean-modern',
    label: 'Clean Minimal',
    subtitle: 'Inter + Space Grotesk + Space Grotesk',
    bodyFont: 'Inter',
    headingFont: 'Space Grotesk',
    brandFont: 'Space Grotesk',
  },
  {
    id: 'bold-creator',
    label: 'Bold Creator',
    subtitle: 'Poppins + Bebas Neue + Archivo',
    bodyFont: 'Poppins',
    headingFont: 'Bebas Neue',
    brandFont: 'Archivo',
  },
  {
    id: 'editorial',
    label: 'Editorial Luxury',
    subtitle: 'DM Sans + Playfair Display + Cinzel',
    bodyFont: 'DM Sans',
    headingFont: 'Playfair Display',
    brandFont: 'Archivo',
  },
  {
    id: 'tech-mono',
    label: 'Tech Mono',
    subtitle: 'JetBrains Mono + Syne + Silkscreen',
    bodyFont: 'JetBrains Mono',
    headingFont: 'Syne',
    brandFont: 'Silkscreen',
  },
];

const ALL_FONT_OPTIONS: FontOption[] = [
  ...BODY_FONT_OPTIONS,
  ...HEADING_FONT_OPTIONS,
  ...BRAND_FONT_OPTIONS,
];

const FONT_MAP = new Map<string, FontOption>();
for (const opt of ALL_FONT_OPTIONS) {
  if (!FONT_MAP.has(opt.name.toLowerCase())) {
    FONT_MAP.set(opt.name.toLowerCase(), opt);
  }
}

export function normalizeFontChoice(value: unknown, fallback: string, allowed: FontOption[]): string {
  const raw = typeof value === 'string' ? value.trim() : '';
  if (!raw) return fallback;
  const match = allowed.find((f) => f.name.toLowerCase() === raw.toLowerCase());
  return match ? match.name : fallback;
}

export function getFontPreviewFamily(fontName: string): string {
  const opt = FONT_MAP.get(fontName.toLowerCase());
  const cat = opt?.category || 'sans-serif';
  return `"${fontName}", ${cat}`;
}

function buildFontStack(fontName: string, fallbackStack: string): string {
  const opt = FONT_MAP.get(fontName.toLowerCase());
  const cat = opt?.category || 'sans-serif';
  return `"${fontName}", ${fallbackStack}, ${cat}`;
}

export function ensureGoogleFontsLoaded(fontNames: string[], linkId = 'dkgfx-dynamic-fonts'): void {
  if (typeof document === 'undefined') return;
  const unique = [...new Set(fontNames.map((n) => n.trim()).filter(Boolean))];
  const families: string[] = [];

  for (const name of unique) {
    const opt = FONT_MAP.get(name.toLowerCase());
    if (!opt) continue;
    const encoded = encodeURIComponent(opt.name).replace(/%20/g, '+');
    families.push(`family=${encoded}:wght@${opt.weights}`);
  }

  if (families.length === 0) return;

  const href = `https://fonts.googleapis.com/css2?${families.join('&')}&display=swap`;
  const existing = document.getElementById(linkId) as HTMLLinkElement | null;
  if (existing) {
    if (existing.href !== href) {
      existing.href = href;
    }
    return;
  }

  const link = document.createElement('link');
  link.id = linkId;
  link.rel = 'stylesheet';
  link.href = href;
  document.head.appendChild(link);
}

export function ensureAllFontOptionsLoaded(): void {
  ensureGoogleFontsLoaded(
    ALL_FONT_OPTIONS.map((f) => f.name),
    'dkgfx-admin-font-catalog'
  );
}

export function applySiteFonts(fonts: {
  bodyFont?: string;
  headingFont?: string;
  brandFont?: string;
}): void {
  if (typeof document === 'undefined') return;

  const bodyFont = normalizeFontChoice(fonts.bodyFont, 'Plus Jakarta Sans', BODY_FONT_OPTIONS);
  const headingFont = normalizeFontChoice(fonts.headingFont, 'Archivo', HEADING_FONT_OPTIONS);
  const brandFont = normalizeFontChoice(fonts.brandFont, 'Silkscreen', BRAND_FONT_OPTIONS);

  ensureGoogleFontsLoaded([bodyFont, headingFont, brandFont]);

  const rootStyle = document.documentElement.style;
  rootStyle.setProperty(
    '--font-sans',
    buildFontStack(bodyFont, '-apple-system, BlinkMacSystemFont, "Segoe UI"')
  );
  rootStyle.setProperty('--font-display', buildFontStack(headingFont, `"${bodyFont}"`));
  rootStyle.setProperty('--font-pixel', buildFontStack(brandFont, '"JetBrains Mono"'));
}
