const UTM_SOURCE_MAP: Record<string, string> = {
  google: 'Google',
  yandex: 'Яндекс',
  vk: 'VK',
  vkontakte: 'VK',
  ok: 'Одноклассники',
  facebook: 'Facebook',
  fb: 'Facebook',
  instagram: 'Instagram',
  telegram: 'Telegram',
  tg: 'Telegram',
  whatsapp: 'WhatsApp',
  tiktok: 'TikTok',
  youtube: 'YouTube',
  twitter: 'Twitter',
  x: 'X (Twitter)',
  linkedin: 'LinkedIn',
  direct: 'Прямой заход',
  email: 'Email',
  cpc: 'Реклама',
  organic: 'Органика',
};

const INTERNAL_DOMAINS = ['localhost', '127.0.0.1'];

function normalizeUtmSource(raw: string): string {
  const lower = raw.trim().toLowerCase();
  if (!lower) return 'Не указан';
  
  if (UTM_SOURCE_MAP[lower]) return UTM_SOURCE_MAP[lower];
  
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

function detectFromUserAgent(): string | null {
  if (typeof navigator === 'undefined') return null;
  
  const ua = navigator.userAgent.toLowerCase();
  if (/instagram/i.test(ua)) return 'Instagram';
  if (/fban|fbav|facebook/i.test(ua)) return 'Facebook';
  if (/vkandroid|vkontakte|vk\.com/i.test(ua)) return 'VK';
  if (/telegram/i.test(ua)) return 'Telegram';
  if (/whatsapp/i.test(ua)) return 'WhatsApp';
  if (/musical_ly|bytedancewebview|tiktok/i.test(ua)) return 'TikTok';
  
  return null;
}

function detectFromReferrer(): string | null {
  if (typeof document === 'undefined' || !document.referrer) return null;
  
  try {
    const referrerUrl = new URL(document.referrer);
    const host = referrerUrl.hostname.replace(/^www\./, '');
    
    if (INTERNAL_DOMAINS.some((d) => host === d || host.endsWith(`.${d}`))) {
      return null;
    }
    if (typeof window !== 'undefined' && host === window.location.hostname) {
      return null;
    }
    
    if (/google\.\w+$/i.test(host)) return 'Google';
    if (/yandex\.\w+$/i.test(host)) return 'Яндекс';
    if (host === 'bing.com' || host.endsWith('.bing.com')) return 'Bing';
    if (host === 'duckduckgo.com' || host.endsWith('.duckduckgo.com')) return 'DuckDuckGo';
    if (host === 't.me' || host === 'telegram.me') return 'Telegram';
    if (host === 'vk.com' || host.endsWith('.vk.com')) return 'VK';
    if (host === 'facebook.com' || host.endsWith('.facebook.com')) return 'Facebook';
    if (host === 'instagram.com' || host.endsWith('.instagram.com')) return 'Instagram';
    
    return `Сайт: ${host}`;
  } catch {
    return null;
  }
}

export function detectLeadSource(searchParams?: URLSearchParams | string): string {
  let utmSource: string | null = null;
  
  if (searchParams) {
    const params = typeof searchParams === 'string'
      ? new URLSearchParams(searchParams)
      : searchParams;
    utmSource = params.get('utm_source');
  } else if (typeof window !== 'undefined') {
    utmSource = new URLSearchParams(window.location.search).get('utm_source');
  }
  
  if (utmSource && utmSource.trim()) {
    return normalizeUtmSource(utmSource);
  }
  
  const fromUA = detectFromUserAgent();
  if (fromUA) return fromUA;
  
  const fromReferrer = detectFromReferrer();
  if (fromReferrer) return fromReferrer;
  
  return 'Не указан';
}