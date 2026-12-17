import express from 'express';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import { DEFAULT_TOURS, DEFAULT_SERVICES, DEFAULT_SETTINGS } from './src/data/defaultData';
import { itemSlug } from './src/data/slugs';

const app = express();
const PORT = 3000;
const SITE_URL = 'https://ingeorgiatours.ge';
const homeUrl = (lang: string) => `${SITE_URL}/${lang}/`;
const contactUrl = (lang: string) => `${SITE_URL}/${lang}/contact`;
const itemUrl = (lang: string, item: any) => `${SITE_URL}/${lang}/tours/${itemSlug(item)}`;

// High body limits for image uploads
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Block scanner bots and hidden dotfiles immediately (e.g. .git, .env, .php)
app.use((req, res, next) => {
  const p = req.path.toLowerCase();
  // Allow Vite internal dev cache directory
  if (p.includes('/.vite/')) {
    return next();
  }
  if (p.includes('/.') || p.includes('.env') || p.endsWith('.php') || p.includes('invokefunction')) {
    return res.status(403).send('Forbidden');
  }
  next();
});

// Prevent API endpoints from ever being indexed by search engines
app.use('/api', (req, res, next) => {
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  next();
});

const DATA_DIR = path.join(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'store.json');

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Serve public directory for static assets (images, favicon, etc.)
app.use(express.static(path.join(process.cwd(), 'public')));

// Helpers for reading/writing persistent store
function readStore(): any {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const content = fs.readFileSync(DATA_FILE, 'utf-8');
      return JSON.parse(content);
    }
  } catch (err) {
    console.error('Error reading store file:', err);
  }
  return null;
}

function getEffectiveSeoData() {
  const store = readStore();
  const rawTours = store && Array.isArray(store.tours) && store.tours.length > 0 ? store.tours : DEFAULT_TOURS;
  const tours = rawTours.map((t: any) => ({
    ...t,
    highlightsEn: Array.isArray(t.highlightsEn)
      ? t.highlightsEn.map((h: string) =>
          h === 'Annanuri Fortres'
            ? 'Ananuri Fortress'
            : h === 'Zhinvali Reservour'
              ? 'Zhinvali Reservoir'
              : h
        )
      : t.highlightsEn
  }));

  const rawServices = store && Array.isArray(store.services) ? store.services : DEFAULT_SERVICES;
  const services = rawServices.map((s: any) => {
    const defaultMatch = DEFAULT_SERVICES.find((d) => d.id === s.id);
    const nextTitle =
      s.title && String(s.title).trim().toLowerCase().startsWith('airport transfer')
        ? (defaultMatch?.title || 'აეროპორტის ტრანსფერი')
        : (s.title || defaultMatch?.title || '');
    const isDefaultKutaisiTransfer = s.id === 'srv_1788020997081';
    const rawPriceKa = s.priceInfo || defaultMatch?.priceInfo || '';
    const rawPriceEn = s.priceInfoEn || defaultMatch?.priceInfoEn || '';
    return {
      ...s,
      title: nextTitle,
      priceInfo:
        isDefaultKutaisiTransfer && (rawPriceKa === '80 ₾-დან' || rawPriceKa === '70 ₾-დან')
          ? '50 ₾-დან'
          : rawPriceKa,
      priceInfoEn:
        isDefaultKutaisiTransfer && (rawPriceEn === 'From 70 GEL' || rawPriceEn === 'From 80 GEL')
          ? 'From 50 GEL'
          : rawPriceEn
    };
  });

  const settings = {
    ...DEFAULT_SETTINGS,
    ...(store && store.settings ? store.settings : {})
  };
  return { tours, services, settings };
}

function getActiveItems(): any[] {
  const { tours, services } = getEffectiveSeoData();
  return [...tours, ...services].filter((x: any) => x && x.isActive && x.id);
}

function writeStore(data: any): boolean {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
    return true;
  } catch (err) {
    console.error('Error writing store file:', err);
    return false;
  }
}

// ================= API ENDPOINTS =================

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Get all application data
app.get('/api/data', (req, res) => {
  const store = readStore();
  if (store) {
    return res.json({ success: true, data: store });
  }
  return res.json({ success: false, data: null });
});

// Save all application data or merge
app.post('/api/data', (req, res) => {
  const current = readStore() || {};
  const updated = {
    ...current,
    ...req.body,
    updatedAt: new Date().toISOString()
  };
  const ok = writeStore(updated);
  if (ok) {
    return res.json({ success: true, data: updated });
  }
  return res.status(500).json({ success: false, error: 'Failed to write store' });
});

// Specific endpoint for settings
app.get('/api/settings', (req, res) => {
  const store = readStore();
  if (store && store.settings) {
    return res.json({ success: true, settings: store.settings });
  }
  return res.json({ success: false, settings: null });
});

app.post('/api/settings', (req, res) => {
  const current = readStore() || {};
  current.settings = req.body;
  current.updatedAt = new Date().toISOString();
  writeStore(current);
  return res.json({ success: true, settings: current.settings });
});

// Specific endpoint for tours
app.get('/api/tours', (req, res) => {
  const store = readStore();
  if (store && Array.isArray(store.tours)) {
    return res.json({ success: true, tours: store.tours });
  }
  return res.json({ success: false, tours: null });
});

app.post('/api/tours', (req, res) => {
  const current = readStore() || {};
  current.tours = req.body;
  current.updatedAt = new Date().toISOString();
  writeStore(current);
  return res.json({ success: true, tours: current.tours });
});

// Specific endpoint for services
app.get('/api/services', (req, res) => {
  const store = readStore();
  if (store && Array.isArray(store.services)) {
    return res.json({ success: true, services: store.services });
  }
  return res.json({ success: false, services: null });
});

app.post('/api/services', (req, res) => {
  const current = readStore() || {};
  current.services = req.body;
  current.updatedAt = new Date().toISOString();
  writeStore(current);
  return res.json({ success: true, services: current.services });
});

// Specific endpoint for travel guides
app.get('/api/guides', (req, res) => {
  const store = readStore();
  if (store && Array.isArray(store.guides)) {
    return res.json({ success: true, guides: store.guides });
  }
  return res.json({ success: false, guides: null });
});

app.post('/api/guides', (req, res) => {
  const current = readStore() || {};
  current.guides = req.body;
  current.updatedAt = new Date().toISOString();
  writeStore(current);
  return res.json({ success: true, guides: current.guides });
});

// Specific endpoint for inquiries
app.get('/api/inquiries', (req, res) => {
  const store = readStore();
  if (store && Array.isArray(store.inquiries)) {
    return res.json({ success: true, inquiries: store.inquiries });
  }
  return res.json({ success: false, inquiries: [] });
});

// Helper for escaping HTML in Telegram messages
function escapeTgHtml(str: string) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

async function sendTelegramMessage(
  botToken: string,
  chatId: string,
  text: string,
  buttons?: Array<Array<{ text: string; url: string }>>
) {
  try {
    const cleanToken = (botToken || '').trim();
    const cleanChatId = (chatId || '').trim();
    if (!cleanToken || !cleanChatId) {
      return { ok: false, description: 'Bot Token or Chat ID is missing' };
    }
    const url = `https://api.telegram.org/bot${cleanToken}/sendMessage`;
    const payload: any = {
      chat_id: cleanChatId,
      text,
      parse_mode: 'HTML',
      disable_web_page_preview: true
    };
    if (buttons && buttons.length > 0) {
      payload.reply_markup = { inline_keyboard: buttons };
    }
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await response.json();
    return data;
  } catch (error: any) {
    console.error('Telegram notification error:', error);
    return { ok: false, description: error.message };
  }
}

app.post('/api/inquiries', async (req, res) => {
  const current = readStore() || {};
  const data = req.body;
  let newSingleInquiry: any = null;

  if (Array.isArray(data)) {
    // Overwrite with full list of inquiries (e.g. after delete, status update, reorder)
    current.inquiries = data;
  } else if (data && typeof data === 'object') {
    // Append single new incoming inquiry
    newSingleInquiry = data;
    const inquiries = Array.isArray(current.inquiries) ? current.inquiries : [];
    current.inquiries = [data, ...inquiries];
  }
  current.updatedAt = new Date().toISOString();
  writeStore(current);

  // Send Telegram Notification if enabled and new inquiry arrived
  if (newSingleInquiry && current.settings?.telegramEnabled && current.settings?.telegramBotToken && current.settings?.telegramChatId) {
    try {
      const name = newSingleInquiry.customerName || 'სტუმარი';
      const phone = newSingleInquiry.phone || 'არ არის მითითებული';
      const email = newSingleInquiry.email || '';
      const itemTitle = newSingleInquiry.itemTitle || 'ზოგადი ჯავშანი / ტრანსფერი';
      const itemType = newSingleInquiry.itemType === 'tour' ? '🗺️ ტური' : newSingleInquiry.itemType === 'service' ? '🚗 სერვისი / ტრანსფერი' : '📩 ზოგადი მოთხოვნა';
      const preferredContact = newSingleInquiry.preferredContact === 'whatsapp' ? '💬 WhatsApp' : newSingleInquiry.preferredContact === 'call' ? '📞 სატელეფონო ზარი' : '✉️ ელფოსტა';
      const preferredDate = newSingleInquiry.preferredDate || '';
      const peopleCount = newSingleInquiry.peopleCount ? `${newSingleInquiry.peopleCount} ადამიანი` : '';
      const notes = newSingleInquiry.notes || '';
      const cleanPhone = phone.replace(/[^0-9]/g, '');

      let text = `🚀 <b>ახალი ჯავშანი საიტიდან!</b>\n\n`;
      text += `👤 <b>კლიენტი:</b> ${escapeTgHtml(name)}\n`;
      text += `📞 <b>ტელეფონი:</b> <code>${escapeTgHtml(phone)}</code>\n`;
      if (email) text += `✉️ <b>ელფოსტა:</b> ${escapeTgHtml(email)}\n`;
      text += `📲 <b>სასურველი კავშირი:</b> ${preferredContact}\n\n`;
      text += `📌 <b>სერვისი / ტური:</b> ${escapeTgHtml(itemTitle)} (${itemType})\n`;
      if (preferredDate) text += `📅 <b>სასურველი თარიღი:</b> ${escapeTgHtml(preferredDate)}\n`;
      if (peopleCount) text += `👥 <b>რაოდენობა:</b> ${escapeTgHtml(peopleCount)}\n`;
      if (notes) text += `📝 <b>შენიშვნა/დეტალები:</b> ${escapeTgHtml(notes)}\n`;
      text += `\n⏰ <i>${new Date().toLocaleString('ka-GE', { timeZone: 'Asia/Tbilisi' })}</i>`;

      const buttons: Array<Array<{ text: string; url: string }>> = [];
      if (cleanPhone) {
        buttons.push([
          {
            text: '💬 WhatsApp-ზე მიწერა',
            url: `https://wa.me/${cleanPhone}`
          }
        ]);
      }

      // Fire and log result
      sendTelegramMessage(
        current.settings.telegramBotToken,
        current.settings.telegramChatId,
        text,
        buttons
      ).then((res) => {
        if (!res.ok) {
          console.warn('Telegram send failed:', res);
        } else {
          console.log('Telegram booking notification sent successfully');
        }
      }).catch((err) => console.error('Telegram dispatch error:', err));
    } catch (e) {
      console.error('Error formatting telegram notification:', e);
    }
  }

  return res.json({ success: true, inquiries: current.inquiries });
});

// Endpoint for testing Telegram Bot connection directly from the Admin Panel
app.post('/api/telegram/test', async (req, res) => {
  const { botToken, chatId } = req.body;
  if (!botToken || !chatId) {
    return res.status(400).json({ success: false, error: 'გთხოვთ მიუთითოთ Bot Token და Chat ID' });
  }

  const testMessage = `✅ <b>InGeorgiaTours - ტესტური შეტყობინება</b>\n\nთქვენი Telegram Bot-ი წარმატებით დაუკავშირდა საიტს! 🎉\nროდესაც კლიენტი საიტზე ჯავშანს ან შეკითხვას გამოგზავნის, შეტყობინება მყისიერად მოგივათ აქ.\n\n⏰ <i>${new Date().toLocaleString('ka-GE', { timeZone: 'Asia/Tbilisi' })}</i>`;

  const result = await sendTelegramMessage(botToken, chatId, testMessage);
  if (result && result.ok) {
    return res.json({ success: true, result });
  } else {
    return res.status(400).json({
      success: false,
      error: result?.description || 'შეტყობინების გაგზავნა ვერ მოხერხდა. გადაამოწმეთ Token და Chat ID, ასევე დარწმუნდით, რომ ბოტში START გაქვთ დაჭერილი.'
    });
  }
});

app.delete('/api/inquiries/:id', (req, res) => {
  const current = readStore() || {};
  const idToDelete = req.params.id;
  const inquiries = Array.isArray(current.inquiries) ? current.inquiries : [];
  current.inquiries = inquiries.filter((inq: any) => inq && inq.id !== idToDelete);
  current.updatedAt = new Date().toISOString();
  writeStore(current);
  return res.json({ success: true, inquiries: current.inquiries });
});

app.get('/', (req, res, next) => {
  if (Object.prototype.hasOwnProperty.call(req.query, 'admin')) return next();
  const lang = req.query.lang === 'ka' ? 'ka' : 'en';
  const tourId = typeof req.query.tour === 'string' ? req.query.tour.trim() : '';
  if (tourId) {
    const item = getActiveItems().find((x: any) => x.id === tourId);
    if (item) return res.redirect(301, `/${lang}/tours/${itemSlug(item)}`);
  }
  return res.redirect(301, `/${lang}/`);
});

app.get(['/contact', '/contact/'], (req, res, next) => {
  if (Object.prototype.hasOwnProperty.call(req.query, 'admin')) return next();
  const lang = req.query.lang === 'ka' ? 'ka' : 'en';
  return res.redirect(301, `/${lang}/contact`);
});

// Enforce trailing-slash canonical redirects so /en, /ka, /en/contact/, and /en/tours/:slug/ never duplicate canonical 200 URLs
app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  if (Object.prototype.hasOwnProperty.call(req.query, 'admin')) return next();
  if (req.path === '/en' || req.path === '/ka') {
    return res.redirect(301, `${req.path}/`);
  }
  const trailingContactMatch = req.path.match(/^\/(en|ka)\/contact\/$/i);
  if (trailingContactMatch) {
    return res.redirect(301, `/${trailingContactMatch[1].toLowerCase()}/contact`);
  }
  const trailingItemMatch = req.path.match(/^\/(en|ka)\/tours\/([^/]+)\/$/i);
  if (trailingItemMatch) {
    return res.redirect(301, `/${trailingItemMatch[1].toLowerCase()}/tours/${trailingItemMatch[2]}`);
  }
  return next();
});

// SEO routes: Google verification, robots.txt, and dynamic sitemap.xml
app.get('/googled97e390ba04d87c2.html', (req, res) => {
  res.type('text/html');
  res.send('google-site-verification: googled97e390ba04d87c2.html');
});

app.get('/robots.txt', (req, res) => {
  res.type('text/plain');
  res.send(
    `User-agent: *\nAllow: /\nDisallow: /api/inquiries\nDisallow: /api/telegram\nDisallow: /admin\n\nSitemap: ${SITE_URL}/sitemap.xml\n`
  );
});

app.get('/sitemap.xml', (req, res) => {
  const entry = (loc: string, en: string, ka: string) =>
    `  <url>
    <loc>${loc}</loc>
    <xhtml:link rel="alternate" hreflang="en" href="${en}" />
    <xhtml:link rel="alternate" hreflang="ka" href="${ka}" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${en}" />
  </url>`;

  const entries = [
    entry(homeUrl('en'), homeUrl('en'), homeUrl('ka')),
    entry(homeUrl('ka'), homeUrl('en'), homeUrl('ka')),
    entry(contactUrl('en'), contactUrl('en'), contactUrl('ka')),
    entry(contactUrl('ka'), contactUrl('en'), contactUrl('ka'))
  ];
  getActiveItems().forEach((item: any) => {
    const en = itemUrl('en', item);
    const ka = itemUrl('ka', item);
    entries.push(entry(en, en, ka), entry(ka, en, ka));
  });

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entries.join('\n')}
</urlset>`;
  res.set('Content-Type', 'text/xml; charset=utf-8');
  res.send(xml);
});

function escapeHtmlAttr(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeHtmlText(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function toAbsoluteUrl(url: string): string {
  if (!url) return `${SITE_URL}/og-banner.jpg`;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  if (url.startsWith('data:')) return `${SITE_URL}/og-banner.jpg`;
  return `${SITE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
}

function injectSeoMeta(html: string, req: express.Request, res: express.Response): string {
  const hasAdminQuery = Object.prototype.hasOwnProperty.call(req.query, 'admin');
  const isAdminPath = req.path.toLowerCase().includes('admin');
  const { tours, services, settings } = getEffectiveSeoData();
  const brandName = settings.brandName || 'InGeorgiaTours';
  const officialPhoneClean = (settings.displayPhone || settings.phone || '+995595017390').replace(/\s+/g, '');
  const officialPhoneDisplay = settings.displayPhone || settings.phone || '+995 595 01 73 90';
  const officialEmail =
    settings.email && settings.email !== 'info@ingeorgiatours.ge'
      ? settings.email
      : 'info.ingeorgiatours@gmail.com';

  // Strict noindex protection for any admin URL (?admin=secret, etc.)
  if (hasAdminQuery || isAdminPath) {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    let adminHtml = html;
    adminHtml = adminHtml.replace(
      /<meta[^>]+name="robots"[^>]*\/?>/i,
      '<meta name="robots" content="noindex, nofollow, noarchive" />'
    );
    adminHtml = adminHtml.replace(/<meta[^>]+name="keywords"[^>]*\/?>\s*/gi, '');
    adminHtml = adminHtml.replace(/<link[^>]+rel="canonical"[^>]*\/?>\s*/gi, '');
    adminHtml = adminHtml.replace(/<link[^>]+rel="alternate"[^>]+hreflang="[^"]*"[^>]*\/?>\s*/gi, '');
    adminHtml = adminHtml.replace(/<meta[^>]+property="og:url"[^>]*\/?>\s*/gi, '');
    adminHtml = adminHtml.replace(/<meta[^>]+name="twitter:url"[^>]*\/?>\s*/gi, '');
    adminHtml = adminHtml.replace(/<script[^>]+id="seo-head-org"[^>]*>[\s\S]*?<\/script>\s*/gi, '');
    adminHtml = adminHtml.replace(/<title[^>]*>[\s\S]*?<\/title>/i, `<title>Admin | ${escapeHtmlText(brandName)}</title>`);
    return adminHtml;
  }

  const m = req.path.match(/^\/(en|ka)(?:\/(contact)|\/tours\/([^/]+))?\/?$/i);
  const lang = m ? (m[1].toLowerCase() as 'en' | 'ka') : req.query.lang === 'ka' ? 'ka' : 'en';
  const otherLang = lang === 'en' ? 'ka' : 'en';
  const isContact = Boolean(m && m[2]);
  let slug = '';
  try { slug = m && m[3] ? decodeURIComponent(m[3]) : ''; } catch { slug = ''; }
  const activeItems = getActiveItems();
  const activeItem = slug ? activeItems.find((x: any) => itemSlug(x) === slug) : null;
  if ((slug && !activeItem) || (!m && req.path !== '/')) res.locals.notFound = true;

  let canonicalUrl = homeUrl(lang);
  let enUrl = homeUrl('en');
  let kaUrl = homeUrl('ka');

  let pageTitle =
    lang === 'ka'
      ? `${brandName} | კერძო ტურები და ტრანსფერები საქართველოში`
      : `${brandName} | Private Tours, Transfers & Travel in Georgia`;
  let pageDescription =
    lang === 'ka'
      ? 'ინდივიდუალური ტურები საქართველოში, სერტიფიცირებული გიდები და აეროპორტის ტრანსფერები (ყაზბეგი, სვანეთი, მარტვილი). დაჯავშნეთ WhatsApp-ით!'
      : 'Custom private tours in Georgia, certified guides & airport transfers (Kazbegi, Svaneti, Martvili). Book online easily via WhatsApp!';
  let pageKeywords =
    lang === 'ka'
      ? 'InGeorgiaTours, ტურები საქართველოში, კერძო ტურები, გიდის მომსახურება, ქუთაისის აეროპორტის ტრანსფერი, ყაზბეგის ტური, პრომეთეს მღვიმე, მარტვილის კანიონი'
      : 'InGeorgiaTours, private tours Georgia, Kutaisi airport transfer, Kazbegi tour, Svaneti tour, Martvili Canyon, Prometheus Cave, guided excursions Georgia, private driver Georgia';
  let ogImage = `${SITE_URL}/og-banner.jpg`;
  let ssrTourJsonLd = '';
  let ssrRootFallback = '';

  const addressText =
    lang === 'en'
      ? '137 Baratashvili Street, Kutaisi, 4600, Georgia'
      : 'ბარათაშვილის ქ. 137, ქუთაისი 4600, საქართველო';
  const cleanWa = (settings.whatsappNumber || '995595017390').replace(/[^0-9]/g, '');

  const renderFallbackHeader = (switchHref: string) => `<header style="background:#1B3B2B;color:#fff;padding:16px 24px;">
      <div style="max-width:1200px;margin:0 auto;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:16px;">
        <a href="/${lang}/" style="color:#fff;text-decoration:none;font-size:22px;font-weight:700;font-style:italic;">${escapeHtmlText(brandName)}</a>
        <nav aria-label="Main navigation" style="display:flex;flex-wrap:wrap;align-items:center;gap:16px;font-size:13px;">
          <a href="/${lang}/#tours" style="color:#E7F3EC;text-decoration:none;">${lang === 'en' ? 'Tours' : 'ტურები'}</a>
          <a href="/${lang}/#services" style="color:#E7F3EC;text-decoration:none;">${lang === 'en' ? 'Services' : 'სერვისები'}</a>
          <a href="/${lang}/contact" style="color:#E7F3EC;text-decoration:none;">${lang === 'en' ? 'Contact' : 'კონტაქტი'}</a>
          <a href="${escapeHtmlAttr(switchHref)}" style="color:#FCD34D;text-decoration:none;font-weight:700;">${lang === 'en' ? 'GE / ქართული' : 'EN / English'}</a>
          <a href="tel:${escapeHtmlAttr(officialPhoneClean)}" style="color:#fff;text-decoration:none;">${escapeHtmlText(officialPhoneDisplay)}</a>
        </nav>
      </div>
    </header>`;

  const renderFallbackFooter = () => `<footer style="background:#F3EFE6;border-top:1px solid rgba(0,0,0,0.08);padding:24px;margin-top:40px;font-size:13px;color:#333;">
      <div style="max-width:1200px;margin:0 auto;display:flex;flex-wrap:wrap;justify-content:space-between;gap:16px;">
        <div>
          <strong>${escapeHtmlText(brandName)}</strong> — ${escapeHtmlText(addressText)}
        </div>
        <div>
          <a href="/${lang}/contact" style="color:#1B3B2B;margin-right:16px;">${lang === 'en' ? 'Contact Page' : 'კონტაქტის გვერდი'}</a>
          <a href="tel:${escapeHtmlAttr(officialPhoneClean)}" style="color:#1B3B2B;margin-right:16px;">${escapeHtmlText(officialPhoneDisplay)}</a>
          <a href="mailto:${escapeHtmlAttr(officialEmail)}" style="color:#1B3B2B;">${escapeHtmlText(officialEmail)}</a>
        </div>
      </div>
    </footer>`;

  if (res.locals.notFound) {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    pageTitle = lang === 'ka' ? `გვერდი ვერ მოიძებნა | ${brandName}` : `Page Not Found | ${brandName}`;
    pageDescription =
      lang === 'ka'
        ? 'მოთხოვნილი გვერდი ვერ მოიძებნა. იხილეთ InGeorgiaTours-ის მოქმედი ტურები და სერვისები საქართველოში.'
        : 'The requested page could not be found. Browse active private tours and transfers across Georgia with InGeorgiaTours.';
    ssrRootFallback = `<div style="min-height:100vh;background:#F9F7F2;color:#1A1A1A;display:flex;flex-direction:column;">
      ${renderFallbackHeader(`/${otherLang}/`)}
      <main style="flex:1;max-width:720px;margin:64px auto;padding:0 24px;text-align:center;">
        <h1 style="font-size:32px;margin-bottom:12px;">${lang === 'ka' ? 'გვერდი ვერ მოიძებნა' : 'Page not found'}</h1>
        <p style="font-size:15px;color:#555;margin-bottom:24px;">${escapeHtmlText(pageDescription)}</p>
        <a href="/${lang}/" style="display:inline-block;background:#1B3B2B;color:#fff;padding:12px 24px;border-radius:12px;text-decoration:none;font-weight:600;">${lang === 'ka' ? 'მთავარ გვერდზე დაბრუნება' : 'Back to Home'}</a>
      </main>
      ${renderFallbackFooter()}
    </div>`;
  } else if (activeItem) {
    enUrl = itemUrl('en', activeItem);
    kaUrl = itemUrl('ka', activeItem);
    canonicalUrl = lang === 'ka' ? kaUrl : enUrl;

    const isService = String(activeItem.id).startsWith('srv_');
    const itemTitle = lang === 'en' && activeItem.titleEn ? activeItem.titleEn : activeItem.title;
    const itemRegion = lang === 'en' && activeItem.regionEn ? activeItem.regionEn : activeItem.region;
    const itemDuration = lang === 'en' && activeItem.durationEn ? activeItem.durationEn : activeItem.duration;
    const itemPrice = lang === 'en' && activeItem.priceInfoEn ? activeItem.priceInfoEn : activeItem.priceInfo;
    const itemHighlights: string[] =
      (lang === 'en' && Array.isArray(activeItem.highlightsEn) && activeItem.highlightsEn.length > 0
        ? activeItem.highlightsEn
        : activeItem.highlights) || [];
    const itemFeatures: string[] =
      (lang === 'en' && Array.isArray(activeItem.featuresEn) && activeItem.featuresEn.length > 0
        ? activeItem.featuresEn
        : activeItem.features) || [];
    const itemBullets = itemHighlights.length > 0 ? itemHighlights : itemFeatures;

    const fallbackItemDesc =
      lang === 'en'
        ? `${itemTitle}${itemRegion ? ` in ${itemRegion}` : ''}${itemDuration ? ` (${itemDuration})` : ''}${itemPrice ? ` — ${itemPrice}` : ''}. Book directly via WhatsApp with ${brandName}.`
        : `${itemTitle}${itemRegion ? ` (${itemRegion})` : ''}${itemDuration ? ` · ${itemDuration}` : ''}${itemPrice ? ` — ${itemPrice}` : ''}. დაჯავშნეთ ონლაინ ${brandName}-თან ერთად.`;

    const rawDesc = ((lang === 'en' ? activeItem.shortDescriptionEn || activeItem.descriptionEn : '') ||
      activeItem.shortDescription ||
      activeItem.description ||
      fallbackItemDesc) as string;
    pageTitle = `${itemTitle} | ${brandName}`;
    pageDescription = rawDesc.length > 160 ? `${rawDesc.slice(0, 157).trimEnd()}...` : rawDesc;
    pageKeywords = [itemTitle, itemRegion, brandName, lang === 'en' ? 'Georgia private tours, airport transfers' : 'ტურები საქართველოში, კერძო ტრანსფერი']
      .filter(Boolean)
      .join(', ');
    ogImage = toAbsoluteUrl(activeItem.imageUrl);

    const itemSchema: any = isService
      ? {
          '@context': 'https://schema.org',
          '@type': 'Service',
          name: itemTitle,
          description: rawDesc,
          image: ogImage,
          url: canonicalUrl,
          areaServed: 'Georgia',
          provider: { '@id': `${SITE_URL}/#organization` }
        }
      : {
          '@context': 'https://schema.org',
          '@type': 'TouristTrip',
          name: itemTitle,
          description: rawDesc,
          image: ogImage,
          url: canonicalUrl,
          offers: {
            '@type': 'Offer',
            price: activeItem.priceValue || 120,
            priceCurrency: 'GEL',
            availability: 'https://schema.org/InStock',
            url: canonicalUrl
          },
          provider: {
            '@id': `${SITE_URL}/#organization`
          }
        };

    ssrTourJsonLd = `\n    <script type="application/ld+json" id="seo-ssr-tour">${JSON.stringify(itemSchema).replace(/</g, '\\u003c')}</script>`;

    const metaParts = [itemRegion, itemDuration, itemPrice].filter(Boolean).map(escapeHtmlText).join(' · ');
    ssrRootFallback = `<div style="min-height:100vh;background:#F9F7F2;color:#1A1A1A;display:flex;flex-direction:column;">
      ${renderFallbackHeader(`/${otherLang}/tours/${itemSlug(activeItem)}`)}
      <main style="flex:1;max-width:960px;width:100%;margin:32px auto;padding:0 24px;">
        <p style="margin-bottom:16px;"><a href="/${lang}/" style="color:#1B3B2B;font-size:13px;font-weight:600;text-decoration:none;">← ${lang === 'en' ? 'Back to All Georgia Tours & Services' : 'ყველა ტურსა და სერვისზე დაბრუნება'}</a></p>
        <article style="background:#fff;border:1px solid rgba(0,0,0,0.08);border-radius:24px;padding:32px;">
          <h1 style="font-size:32px;line-height:1.2;margin:0 0 12px 0;">${escapeHtmlText(itemTitle)}</h1>
          ${metaParts ? `<p style="font-size:14px;color:#1B3B2B;font-weight:600;margin:0 0 16px 0;">${metaParts}</p>` : ''}
          <p style="font-size:16px;line-height:1.65;color:#333;margin:0 0 20px 0;">${escapeHtmlText(rawDesc)}</p>
          ${itemBullets.length > 0 ? `<ul style="padding-left:20px;margin:0 0 24px 0;line-height:1.7;">${itemBullets.map((h) => `<li>${escapeHtmlText(h)}</li>`).join('')}</ul>` : ''}
          <a href="https://wa.me/${escapeHtmlAttr(cleanWa)}" style="display:inline-block;background:#25D366;color:#fff;padding:12px 20px;border-radius:12px;text-decoration:none;font-weight:700;font-size:13px;">${lang === 'en' ? 'Order via WhatsApp' : 'WhatsApp-ით დაჯავშნა'}</a>
        </article>
      </main>
      ${renderFallbackFooter()}
    </div>`;
  } else if (isContact) {
    enUrl = contactUrl('en');
    kaUrl = contactUrl('ka');
    canonicalUrl = lang === 'ka' ? kaUrl : enUrl;
    pageTitle =
      lang === 'en'
        ? `Contact Us | ${brandName} — Kutaisi, Georgia`
        : `კონტაქტი | ${brandName} — ქუთაისი, საქართველო`;
    pageDescription =
      lang === 'en'
        ? `Contact ${brandName} at 137 Baratashvili St, Kutaisi. Call or WhatsApp +995 595 01 73 90 or email info.ingeorgiatours@gmail.com for private tours & transfers.`
        : `დაუკავშირდით ${brandName}-ს ქუთაისში (ბარათაშვილის ქ. 137). ტელ/WhatsApp: +995 595 01 73 90, ელ-ფოსტა: info.ingeorgiatours@gmail.com — ტურები და ტრანსფერები.`;
    pageKeywords =
      lang === 'en'
        ? 'Contact InGeorgiaTours, Kutaisi tours contact, Georgia private driver WhatsApp, info.ingeorgiatours@gmail.com, Kutaisi airport transfer booking'
        : 'InGeorgiaTours კონტაქტი, ტურები ქუთაისი ტელეფონი, აეროპორტის ტრანსფერი დაჯავშნა, WhatsApp +995 595 01 73 90';

    const contactSchema = {
      '@context': 'https://schema.org',
      '@type': 'ContactPage',
      name: pageTitle,
      description: pageDescription,
      url: canonicalUrl,
      mainEntity: { '@id': `${SITE_URL}/#organization` }
    };
    ssrTourJsonLd = `\n    <script type="application/ld+json" id="seo-head-contact">${JSON.stringify(contactSchema).replace(/</g, '\\u003c')}</script>`;

    const workHoursText =
      lang === 'en'
        ? settings.workHoursEn || settings.workHours || 'Everyday: 09:00 - 21:00 (GMT+4)'
        : settings.workHours || 'ყოველდღე: 09:00 - 21:00';
    const googleUrl = settings.googleBusinessUrl || 'https://share.google/ljHaCKoL7bDPdtIg3';
    const popularTourLinks = tours
      .filter((x: any) => x && x.isActive && x.id)
      .slice(0, 4)
      .map((tour: any) => {
        const tTitle = lang === 'en' && tour.titleEn ? tour.titleEn : tour.title;
        return `<li><a href="/${lang}/tours/${escapeHtmlAttr(itemSlug(tour))}" style="color:#1B3B2B;">${escapeHtmlText(tTitle)}</a></li>`;
      })
      .join('');

    ssrRootFallback = `<div style="min-height:100vh;background:#F9F7F2;color:#1A1A1A;display:flex;flex-direction:column;">
      ${renderFallbackHeader(`/${otherLang}/contact`)}
      <main style="flex:1;max-width:960px;width:100%;margin:32px auto;padding:0 24px;">
        <p style="margin-bottom:16px;"><a href="/${lang}/" style="color:#1B3B2B;font-size:13px;font-weight:600;text-decoration:none;">← ${lang === 'en' ? 'Back to Home' : 'მთავარ გვერდზე დაბრუნება'}</a></p>
        <section style="background:#fff;border:1px solid rgba(0,0,0,0.08);border-radius:24px;padding:32px;">
          <h1 style="font-size:34px;line-height:1.2;margin:0 0 12px 0;">${lang === 'en' ? 'Contact InGeorgiaTours' : 'დაგვიკავშირდით — InGeorgiaTours'}</h1>
          <p style="font-size:16px;line-height:1.65;color:#444;margin:0 0 24px 0;">${escapeHtmlText(pageDescription)}</p>
          <ul style="list-style:none;padding:0;margin:0 0 24px 0;line-height:2;">
            <li><strong>${lang === 'en' ? 'Phone / WhatsApp' : 'ტელეფონი / WhatsApp'}:</strong> <a href="tel:${escapeHtmlAttr(officialPhoneClean)}" style="color:#1B3B2B;">${escapeHtmlText(officialPhoneDisplay)}</a></li>
            <li><strong>Email:</strong> <a href="mailto:${escapeHtmlAttr(officialEmail)}" style="color:#1B3B2B;">${escapeHtmlText(officialEmail)}</a></li>
            <li><strong>${lang === 'en' ? 'Address' : 'მისამართი'}:</strong> ${escapeHtmlText(addressText)}</li>
            <li><strong>${lang === 'en' ? 'Hours' : 'სამუშაო საათები'}:</strong> ${escapeHtmlText(workHoursText)}</li>
            <li><a href="${escapeHtmlAttr(googleUrl)}" target="_blank" rel="noopener noreferrer" style="color:#1B3B2B;">${lang === 'en' ? 'Google Business Profile & Reviews (5.0 ★)' : 'Google ბიზნეს პროფილი და შეფასებები (5.0 ★)'}</a></li>
          </ul>
          <a href="https://wa.me/${escapeHtmlAttr(cleanWa)}" style="display:inline-block;background:#25D366;color:#fff;padding:12px 20px;border-radius:12px;text-decoration:none;font-weight:700;font-size:13px;">${lang === 'en' ? 'Chat on WhatsApp' : 'WhatsApp ჩატი'}</a>
          ${popularTourLinks ? `<h2 style="font-size:20px;margin:28px 0 12px 0;">${lang === 'en' ? 'Popular Tours & Transfers' : 'პოპულარული ტურები და ტრანსფერები'}</h2><ul style="padding-left:20px;line-height:1.8;">${popularTourLinks}</ul>` : ''}
        </section>
      </main>
      ${renderFallbackFooter()}
    </div>`;
  } else {
    const activeToursList = tours.filter((x: any) => x && x.isActive && x.id);
    const activeServicesList = services.filter((x: any) => x && x.isActive && x.id);
    const heroHeadline =
      lang === 'ka'
        ? (settings.tagline || 'აღმოაჩინე საქართველოს გამორჩეული კუთხეები')
        : (settings.taglineEn || 'Discover Georgia’s Most Breathtaking Destinations');
    const heroAbout =
      lang === 'ka'
        ? (settings.aboutText || pageDescription)
        : (settings.aboutTextEn || pageDescription);

    const renderTourLinks = activeToursList
      .map((tour: any) => {
        const title = lang === 'en' && tour.titleEn ? tour.titleEn : tour.title;
        const desc = (lang === 'en' && tour.shortDescriptionEn ? tour.shortDescriptionEn : tour.shortDescription) || '';
        const meta = [lang === 'en' && tour.regionEn ? tour.regionEn : tour.region, lang === 'en' && tour.durationEn ? tour.durationEn : tour.duration, lang === 'en' && tour.priceInfoEn ? tour.priceInfoEn : tour.priceInfo]
          .filter(Boolean)
          .map(escapeHtmlText)
          .join(' · ');
        return `<article style="background:#fff;border:1px solid rgba(0,0,0,0.08);border-radius:20px;padding:20px;">
          <h3 style="margin:0 0 8px 0;font-size:18px;"><a href="/${lang}/tours/${escapeHtmlAttr(itemSlug(tour))}" style="color:#1A1A1A;text-decoration:none;">${escapeHtmlText(title)}</a></h3>
          ${meta ? `<p style="font-size:12px;color:#1B3B2B;font-weight:600;margin:0 0 8px 0;">${meta}</p>` : ''}
          <p style="font-size:14px;color:#555;line-height:1.5;margin:0;">${escapeHtmlText(desc)}</p>
        </article>`;
      })
      .join('\n');

    const renderServiceLinks = activeServicesList
      .map((srv: any) => {
        const title = lang === 'en' && srv.titleEn ? srv.titleEn : srv.title;
        const desc = (lang === 'en' && srv.shortDescriptionEn ? srv.shortDescriptionEn : srv.shortDescription) || '';
        const price = lang === 'en' && srv.priceInfoEn ? srv.priceInfoEn : srv.priceInfo;
        return `<article style="background:#fff;border:1px solid rgba(0,0,0,0.08);border-radius:20px;padding:20px;">
          <h3 style="margin:0 0 8px 0;font-size:18px;"><a href="/${lang}/tours/${escapeHtmlAttr(itemSlug(srv))}" style="color:#1A1A1A;text-decoration:none;">${escapeHtmlText(title)}</a></h3>
          ${price ? `<p style="font-size:12px;color:#1B3B2B;font-weight:600;margin:0 0 8px 0;">${escapeHtmlText(price)}</p>` : ''}
          ${desc ? `<p style="font-size:14px;color:#555;line-height:1.5;margin:0;">${escapeHtmlText(desc)}</p>` : ''}
        </article>`;
      })
      .join('\n');

    ssrRootFallback = `<div style="min-height:100vh;background:#F9F7F2;color:#1A1A1A;display:flex;flex-direction:column;">
      ${renderFallbackHeader(`/${otherLang}/`)}
      <main style="flex:1;max-width:1200px;width:100%;margin:0 auto;padding:32px 24px;">
        <section style="margin-bottom:36px;">
          <h1 style="font-size:36px;line-height:1.15;margin:0 0 12px 0;">${escapeHtmlText(heroHeadline)}</h1>
          <p style="font-size:16px;color:#444;max-width:720px;line-height:1.6;margin:0;">${escapeHtmlText(heroAbout)}</p>
        </section>
        <section id="tours" style="margin-bottom:36px;">
          <h2 style="font-size:24px;margin:0 0 16px 0;">${lang === 'en' ? 'Featured Private Tours' : 'რჩეული ტურები'}</h2>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px;">${renderTourLinks}</div>
        </section>
        ${activeServicesList.length > 0 ? `<section id="services">
          <h2 style="font-size:24px;margin:0 0 16px 0;">${lang === 'en' ? 'Transfers & Travel Services' : 'ტრანსფერი და სერვისები'}</h2>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px;">${renderServiceLinks}</div>
        </section>` : ''}
      </main>
      ${renderFallbackFooter()}
    </div>`;
  }

  let updatedHtml = html;
  updatedHtml = updatedHtml.replace(/<html\s+lang="[^"]*"/i, `<html lang="${lang}"`);

  if (res.locals.notFound) {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    updatedHtml = updatedHtml.replace(
      /<meta[^>]+name="robots"[^>]*\/?>/i,
      '<meta name="robots" content="noindex, nofollow" />'
    );
    updatedHtml = updatedHtml.replace(/<meta[^>]+name="keywords"[^>]*\/?>\s*/gi, '');
    updatedHtml = updatedHtml.replace(/<script[^>]+id="seo-head-org"[^>]*>[\s\S]*?<\/script>\s*/gi, '');
  } else {
    updatedHtml = updatedHtml.replace(
      /<meta[^>]+name="keywords"[^>]*\/?>/i,
      `<meta name="keywords" content="${escapeHtmlAttr(pageKeywords)}" />`
    );

    const orgSchema = {
      '@context': 'https://schema.org',
      '@type': 'TravelAgency',
      '@id': `${SITE_URL}/#organization`,
      name: brandName,
      url: homeUrl(lang),
      logo: `${SITE_URL}/logo.png`,
      image: `${SITE_URL}/og-banner.jpg`,
      description:
        lang === 'en'
          ? settings.aboutTextEn || 'Tailor-made private tours, airport transfers, and certified guide services across Georgia.'
          : settings.aboutText || 'ინდივიდუალური ტურები, აეროპორტის ტრანსფერები და გიდის მომსახურება საქართველოში.',
      telephone: officialPhoneClean,
      email: officialEmail,
      address: {
        '@type': 'PostalAddress',
        streetAddress: lang === 'en' ? '137 Baratashvili Street' : 'ბარათაშვილის ქ. 137',
        addressLocality: lang === 'en' ? 'Kutaisi' : 'ქუთაისი',
        addressRegion: 'Imereti',
        postalCode: '4600',
        addressCountry: 'GE'
      },
      geo: {
        '@type': 'GeoCoordinates',
        latitude: 42.2679,
        longitude: 42.6946
      },
      openingHoursSpecification: {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
        opens: '09:00',
        closes: '21:00'
      },
      priceRange: '$$',
      currenciesAccepted: 'GEL, USD, EUR',
      paymentAccepted: 'Cash, Bank Transfer',
      sameAs: [settings.googleBusinessUrl || 'https://share.google/ljHaCKoL7bDPdtIg3'],
      areaServed: [
        { '@type': 'Country', name: 'Georgia' },
        { '@type': 'City', name: 'Kutaisi' },
        { '@type': 'City', name: 'Tbilisi' },
        { '@type': 'City', name: 'Batumi' }
      ]
    };

    updatedHtml = updatedHtml.replace(
      /<script[^>]+id="seo-head-org"[^>]*>[\s\S]*?<\/script>/i,
      () => `<script type="application/ld+json" id="seo-head-org">${JSON.stringify(orgSchema).replace(/</g, '\\u003c')}</script>`
    );
  }

  updatedHtml = updatedHtml.replace(/<title[^>]*>[\s\S]*?<\/title>/i, () => `<title>${escapeHtmlText(pageTitle)}</title>`);
  updatedHtml = updatedHtml.replace(
    /<meta[^>]+name="title"[^>]*\/?>/i,
    () => `<meta name="title" content="${escapeHtmlAttr(pageTitle)}" />`
  );
  updatedHtml = updatedHtml.replace(
    /<meta[^>]+name="description"[^>]*\/?>/i,
    () => `<meta name="description" content="${escapeHtmlAttr(pageDescription)}" />`
  );

  updatedHtml = updatedHtml.replace(/<link[^>]+rel="canonical"[^>]*\/?>\s*/gi, '');
  updatedHtml = updatedHtml.replace(/<link[^>]+rel="alternate"[^>]+hreflang="[^"]*"[^>]*\/?>\s*/gi, '');
  updatedHtml = updatedHtml.replace(/<meta[^>]+property="og:url"[^>]*\/?>\s*/gi, '');
  updatedHtml = updatedHtml.replace(/<meta[^>]+name="twitter:url"[^>]*\/?>\s*/gi, '');

  updatedHtml = updatedHtml.replace(
    /<meta[^>]+property="og:title"[^>]*\/?>/i,
    () => `<meta property="og:title" content="${escapeHtmlAttr(pageTitle)}" />`
  );
  updatedHtml = updatedHtml.replace(
    /<meta[^>]+property="og:description"[^>]*\/?>/i,
    () => `<meta property="og:description" content="${escapeHtmlAttr(pageDescription)}" />`
  );
  updatedHtml = updatedHtml.replace(
    /<meta[^>]+property="og:image"[^>]*\/?>/i,
    () => `<meta property="og:image" content="${escapeHtmlAttr(ogImage)}" />`
  );
  updatedHtml = updatedHtml.replace(
    /<meta[^>]+property="og:image:secure_url"[^>]*\/?>/i,
    () => `<meta property="og:image:secure_url" content="${escapeHtmlAttr(ogImage)}" />`
  );
  updatedHtml = updatedHtml.replace(
    /<meta[^>]+property="og:image:alt"[^>]*\/?>/i,
    () => `<meta property="og:image:alt" content="${escapeHtmlAttr(pageTitle)}" />`
  );
  if (ogImage !== `${SITE_URL}/og-banner.jpg`) {
    updatedHtml = updatedHtml.replace(/<meta[^>]+property="og:image:width"[^>]*\/?>\s*/gi, '');
    updatedHtml = updatedHtml.replace(/<meta[^>]+property="og:image:height"[^>]*\/?>\s*/gi, '');
  }
  updatedHtml = updatedHtml.replace(
    /<meta[^>]+property="og:locale"[^>]*\/?>/i,
    () => `<meta property="og:locale" content="${lang === 'en' ? 'en_US' : 'ka_GE'}" />`
  );
  updatedHtml = updatedHtml.replace(
    /<meta[^>]+property="og:locale:alternate"[^>]*\/?>/i,
    () => `<meta property="og:locale:alternate" content="${lang === 'en' ? 'ka_GE' : 'en_US'}" />`
  );

  updatedHtml = updatedHtml.replace(
    /<meta[^>]+name="twitter:title"[^>]*\/?>/i,
    () => `<meta name="twitter:title" content="${escapeHtmlAttr(pageTitle)}" />`
  );
  updatedHtml = updatedHtml.replace(
    /<meta[^>]+name="twitter:description"[^>]*\/?>/i,
    () => `<meta name="twitter:description" content="${escapeHtmlAttr(pageDescription)}" />`
  );
  updatedHtml = updatedHtml.replace(
    /<meta[^>]+name="twitter:image"[^>]*\/?>/i,
    () => `<meta name="twitter:image" content="${escapeHtmlAttr(ogImage)}" />`
  );

  if (!res.locals.notFound) {
    const activeToursForList = tours.filter((x: any) => x && x.isActive && x.id);
    const tripsSchema = {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      itemListElement: activeToursForList.map((t: any, idx: number) => ({
        '@type': 'ListItem',
        position: idx + 1,
        item: {
          '@type': 'TouristTrip',
          name: lang === 'en' && t.titleEn ? t.titleEn : t.title,
          description: (lang === 'en' && t.shortDescriptionEn ? t.shortDescriptionEn : t.shortDescription) || '',
          image: toAbsoluteUrl(t.imageUrl),
          url: itemUrl(lang, t),
          touristType: ['Family', 'Couples', 'Solo Travelers', 'Groups'],
          itinerary: {
            '@type': 'ItemList',
            itemListElement: ((lang === 'en' && Array.isArray(t.highlightsEn) && t.highlightsEn.length > 0 ? t.highlightsEn : t.highlights) || []).map(
              (hl: string, hIdx: number) => ({
                '@type': 'ListItem',
                position: hIdx + 1,
                name: hl
              })
            )
          },
          offers: {
            '@type': 'Offer',
            price: t.priceValue || 120,
            priceCurrency: 'GEL',
            availability: 'https://schema.org/InStock',
            validFrom: '2026-01-01',
            url: itemUrl(lang, t)
          },
          provider: {
            '@id': `${SITE_URL}/#organization`
          }
        }
      }))
    };

    const dynamicSeoTags = [
      `<link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}" />`,
      `<link rel="alternate" hreflang="en" href="${escapeHtmlAttr(enUrl)}" />`,
      `<link rel="alternate" hreflang="ka" href="${escapeHtmlAttr(kaUrl)}" />`,
      `<link rel="alternate" hreflang="x-default" href="${escapeHtmlAttr(enUrl)}" />`,
      `<meta property="og:url" content="${escapeHtmlAttr(canonicalUrl)}" />`,
      `<meta name="twitter:url" content="${escapeHtmlAttr(canonicalUrl)}" />`,
      `<script type="application/ld+json" id="seo-head-trips">${JSON.stringify(tripsSchema).replace(/</g, '\\u003c')}</script>`
    ].join('\n    ');

    updatedHtml = updatedHtml.replace('</head>', () => `    ${dynamicSeoTags}${ssrTourJsonLd}\n  </head>`);
  }

  if (ssrRootFallback) {
    updatedHtml = updatedHtml.replace('<div id="root"></div>', () => `<div id="root">${ssrRootFallback}</div>`);
  }

  return updatedHtml;
}

// ================= VITE / STATIC SERVING =================

async function start() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });

    app.use(async (req, res, next) => {
      const p = req.path;
      const accept = req.headers.accept || '*/*';
      const isHtmlRequest =
        (req.method === 'GET' || req.method === 'HEAD') &&
        !p.startsWith('/api/') &&
        !p.startsWith('/@') &&
        !p.startsWith('/src/') &&
        !p.startsWith('/node_modules/') &&
        !path.extname(p) &&
        (accept.includes('text/html') || accept.includes('*/*'));

      if (!isHtmlRequest) {
        return next();
      }

      try {
        const indexPath = path.join(process.cwd(), 'index.html');
        let template = fs.readFileSync(indexPath, 'utf-8');
        template = await vite.transformIndexHtml(req.originalUrl, template);
        const finalHtml = injectSeoMeta(template, req, res);
        return res.status(res.locals.notFound ? 404 : 200).set({ 'Content-Type': 'text/html; charset=utf-8' }).send(finalHtml);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        return next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    const distIndexPath = path.join(distPath, 'index.html');
    const baseHtml = fs.existsSync(distIndexPath) ? fs.readFileSync(distIndexPath, 'utf-8') : '';

    app.use(express.static(distPath, { index: false }));
    app.get('*', (req, res) => {
      if (!baseHtml) {
        return res.status(res.locals.notFound ? 404 : 200).sendFile(distIndexPath);
      }
      const finalHtml = injectSeoMeta(baseHtml, req, res);
      return res.status(res.locals.notFound ? 404 : 200).set({ 'Content-Type': 'text/html; charset=utf-8' }).send(finalHtml);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`InGeorgiaTours server running on http://localhost:${PORT}`);
  });
}

start();
