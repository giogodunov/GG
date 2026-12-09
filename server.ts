import express from 'express';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import { DEFAULT_TOURS, DEFAULT_SETTINGS } from './src/data/defaultData';
import { getTourSlug, findTourBySlugOrId } from './src/utils/slug';

const app = express();
const PORT = 3000;
const SITE_URL = 'https://ingeorgiatours.ge';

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
  const tours = store && Array.isArray(store.tours) && store.tours.length > 0 ? store.tours : DEFAULT_TOURS;
  const settings = {
    ...DEFAULT_SETTINGS,
    ...(store && store.settings ? store.settings : {})
  };
  return { tours, settings };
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
  const { tours } = getEffectiveSeoData();
  const activeTours = tours.filter((tour: any) => tour && tour.isActive && tour.id);
  const seenSlugs = new Set<string>();

  let xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
  <url>
    <loc>${SITE_URL}/en/</loc>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
    <xhtml:link rel="alternate" hreflang="en" href="${SITE_URL}/en/" />
    <xhtml:link rel="alternate" hreflang="ka" href="${SITE_URL}/ka/" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE_URL}/en/" />
  </url>
  <url>
    <loc>${SITE_URL}/ka/</loc>
    <changefreq>daily</changefreq>
    <priority>0.9</priority>
    <xhtml:link rel="alternate" hreflang="en" href="${SITE_URL}/en/" />
    <xhtml:link rel="alternate" hreflang="ka" href="${SITE_URL}/ka/" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE_URL}/en/" />
  </url>`;

  activeTours.forEach((tour: any) => {
    const rawSlug = getTourSlug(tour);
    if (!rawSlug || seenSlugs.has(rawSlug)) return;
    seenSlugs.add(rawSlug);
    const encodedSlug = encodeURIComponent(rawSlug);
    const tourEnUrl = `${SITE_URL}/en/tours/${encodedSlug}`;
    const tourKaUrl = `${SITE_URL}/ka/tours/${encodedSlug}`;
    xml += `
  <url>
    <loc>${tourEnUrl}</loc>
    <changefreq>weekly</changefreq>
    <priority>0.85</priority>
    <xhtml:link rel="alternate" hreflang="en" href="${tourEnUrl}" />
    <xhtml:link rel="alternate" hreflang="ka" href="${tourKaUrl}" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${tourEnUrl}" />
  </url>
  <url>
    <loc>${tourKaUrl}</loc>
    <changefreq>weekly</changefreq>
    <priority>0.85</priority>
    <xhtml:link rel="alternate" hreflang="en" href="${tourEnUrl}" />
    <xhtml:link rel="alternate" hreflang="ka" href="${tourKaUrl}" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${tourEnUrl}" />
  </url>`;
  });

  xml += `\n</urlset>`;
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
  if (!url) return `${SITE_URL}/og-image.png`;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  if (url.startsWith('data:')) return `${SITE_URL}/og-image.png`;
  return `${SITE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
}

function resolveSeoRouteRedirect(req: express.Request, res: express.Response): { handled: boolean; statusCode: number } {
  const hasAdminQuery = Object.prototype.hasOwnProperty.call(req.query, 'admin');
  const isAdminPath = req.path.toLowerCase().includes('admin');
  if (hasAdminQuery || isAdminPath) {
    return { handled: false, statusCode: 200 };
  }

  const { tours } = getEffectiveSeoData();
  const activeTours = tours.filter((t: any) => t && t.isActive && t.id);

  // Deprecated query-based tour URLs (e.g. ?tour=new-tour-id).) return 410 Gone + noindex
  if (Object.prototype.hasOwnProperty.call(req.query, 'tour')) {
    return { handled: false, statusCode: 410 };
  }

  // Redirect root "/", "/en", and "/ka" to trailing-slash home routes "/en/" and "/ka/"
  if (req.path === '/' || req.path === '/en') {
    res.redirect(301, '/en/');
    return { handled: true, statusCode: 301 };
  }
  if (req.path === '/ka') {
    res.redirect(301, '/ka/');
    return { handled: true, statusCode: 301 };
  }

  // Strip trailing slashes on non-home routes (e.g. /en/tours/:slug/ -> /en/tours/:slug)
  if (req.path !== '/en/' && req.path !== '/ka/' && req.path.length > 1 && req.path.endsWith('/')) {
    const strippedPath = req.path.replace(/\/+$/, '') || '/en/';
    res.redirect(301, strippedPath);
    return { handled: true, statusCode: 301 };
  }

  // Redirect short /tours/:slug to /en/tours/:slug
  const shortTourMatch = req.path.match(/^\/tours\/([^/]+)$/i);
  if (shortTourMatch) {
    const matched = findTourBySlugOrId(activeTours, shortTourMatch[1]);
    if (matched) {
      res.redirect(301, `/en/tours/${encodeURIComponent(getTourSlug(matched))}`);
      return { handled: true, statusCode: 301 };
    }
    return { handled: false, statusCode: 404 };
  }

  // Validate localized tour route /(en|ka)/tours/:slug
  const tourRouteMatch = req.path.match(/^\/(en|ka)\/tours\/([^/]+)$/i);
  if (tourRouteMatch) {
    const lang = tourRouteMatch[1].toLowerCase() === 'ka' ? 'ka' : 'en';
    const rawSlug = decodeURIComponent(tourRouteMatch[2]);
    const matched = findTourBySlugOrId(activeTours, rawSlug);
    if (!matched) {
      return { handled: false, statusCode: 404 };
    }
    const canonicalSlug = getTourSlug(matched);
    if (rawSlug !== canonicalSlug) {
      res.redirect(301, `/${lang}/tours/${encodeURIComponent(canonicalSlug)}`);
      return { handled: true, statusCode: 301 };
    }
    return { handled: false, statusCode: 200 };
  }

  // Valid home routes
  if (req.path === '/en/' || req.path === '/ka/') {
    return { handled: false, statusCode: 200 };
  }

  // Any other unknown path returns HTTP 404
  return { handled: false, statusCode: 404 };
}

function injectSeoMeta(
  html: string,
  req: express.Request,
  res: express.Response,
  statusCode: number = 200
): string {
  const hasAdminQuery = Object.prototype.hasOwnProperty.call(req.query, 'admin');
  const isAdminPath = req.path.toLowerCase().includes('admin');
  const { tours, settings } = getEffectiveSeoData();
  const brandName = settings.brandName || 'InGeorgiaTours';

  // Strict noindex protection for any admin URL (?admin=secret, etc.)
  if (hasAdminQuery || isAdminPath) {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    let adminHtml = html;
    adminHtml = adminHtml.replace(
      /<meta[^>]+name="robots"[^>]*\/?>/i,
      '<meta data-rh="true" name="robots" content="noindex, nofollow, noarchive" />'
    );
    adminHtml = adminHtml.replace(/<link[^>]+rel="canonical"[^>]*\/?>\s*/gi, '');
    adminHtml = adminHtml.replace(/<link[^>]+rel="alternate"[^>]+hreflang="[^"]*"[^>]*\/?>\s*/gi, '');
    adminHtml = adminHtml.replace(/<meta[^>]+property="og:url"[^>]*\/?>\s*/gi, '');
    adminHtml = adminHtml.replace(/<meta[^>]+name="twitter:url"[^>]*\/?>\s*/gi, '');
    adminHtml = adminHtml.replace(/<title[^>]*>[\s\S]*?<\/title>/i, `<title data-rh="true">Admin | ${escapeHtmlText(brandName)}</title>`);
    return adminHtml;
  }

  // Strict noindex for 404 Not Found and 410 Gone URLs (including ?tour=new-tour-id).)
  if (statusCode === 404 || statusCode === 410) {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    const lang = req.path.startsWith('/ka') ? 'ka' : 'en';
    const title404 =
      statusCode === 410
        ? lang === 'ka'
          ? `გვერდი წაშლილია | ${brandName}`
          : `Page Removed | ${brandName}`
        : lang === 'ka'
          ? `გვერდი ვერ მოიძებნა | ${brandName}`
          : `Page Not Found | ${brandName}`;

    let errHtml = html;
    errHtml = errHtml.replace(/<html\s+lang="[^"]*"/i, `<html lang="${lang}"`);
    errHtml = errHtml.replace(
      /<meta[^>]+name="robots"[^>]*\/?>/i,
      '<meta data-rh="true" name="robots" content="noindex, nofollow" />'
    );
    errHtml = errHtml.replace(/<link[^>]+rel="canonical"[^>]*\/?>\s*/gi, '');
    errHtml = errHtml.replace(/<link[^>]+rel="alternate"[^>]+hreflang="[^"]*"[^>]*\/?>\s*/gi, '');
    errHtml = errHtml.replace(/<meta[^>]+property="og:url"[^>]*\/?>\s*/gi, '');
    errHtml = errHtml.replace(/<meta[^>]+name="twitter:url"[^>]*\/?>\s*/gi, '');
    errHtml = errHtml.replace(/<title[^>]*>[\s\S]*?<\/title>/i, `<title data-rh="true">${escapeHtmlText(title404)}</title>`);
    return errHtml;
  }

  const activeTours = tours.filter((t: any) => t && t.isActive && t.id);
  const tourRouteMatch = req.path.match(/^\/(en|ka)\/tours\/([^/]+)$/i);
  const lang: 'en' | 'ka' = tourRouteMatch
    ? (tourRouteMatch[1].toLowerCase() === 'ka' ? 'ka' : 'en')
    : req.path.startsWith('/ka')
      ? 'ka'
      : 'en';
  const activeTour = tourRouteMatch
    ? findTourBySlugOrId(activeTours, tourRouteMatch[2]) || null
    : null;

  let enUrl = `${SITE_URL}/en/`;
  let kaUrl = `${SITE_URL}/ka/`;
  let canonicalUrl = lang === 'ka' ? kaUrl : enUrl;

  let pageTitle =
    lang === 'ka'
      ? `${brandName} | ტურები, ტრანსფერები და მოგზაურობა საქართველოში`
      : `${brandName} | Private Tours, Transfers & Travel in Georgia`;
  let pageDescription =
    lang === 'ka'
      ? 'ექსკლუზიური ტურები საქართველოში, გიდის მომსახურება და აეროპორტის ტრანსფერები (Kazbegi, Svaneti, Martvili). მარტივად დაჯავშნეთ ონლაინ WhatsApp-ით!'
      : 'Custom private tours in Georgia, certified guides & airport transfers (Kazbegi, Svaneti, Martvili). Book online easily via WhatsApp!';
  let ogImage = `${SITE_URL}/og-image.png`;
  let ssrTourJsonLd = '';
  let ssrRootFallback = '';

  if (activeTour) {
    const encodedSlug = encodeURIComponent(getTourSlug(activeTour));
    enUrl = `${SITE_URL}/en/tours/${encodedSlug}`;
    kaUrl = `${SITE_URL}/ka/tours/${encodedSlug}`;
    canonicalUrl = lang === 'ka' ? kaUrl : enUrl;

    const tourTitle = lang === 'en' && activeTour.titleEn ? activeTour.titleEn : activeTour.title;
    const rawDesc =
      (lang === 'en' && activeTour.shortDescriptionEn
        ? activeTour.shortDescriptionEn
        : activeTour.shortDescription) || pageDescription;
    pageTitle = `${tourTitle} | ${brandName}`;
    pageDescription = rawDesc.length > 160 ? `${rawDesc.slice(0, 157).trimEnd()}...` : rawDesc;
    ogImage = toAbsoluteUrl(activeTour.imageUrl);

    const tourRegion = lang === 'en' && activeTour.regionEn ? activeTour.regionEn : activeTour.region;
    const tourDuration = lang === 'en' && activeTour.durationEn ? activeTour.durationEn : activeTour.duration;
    const tourPrice = lang === 'en' && activeTour.priceInfoEn ? activeTour.priceInfoEn : activeTour.priceInfo;
    const tourHighlights: string[] =
      (lang === 'en' && Array.isArray(activeTour.highlightsEn) && activeTour.highlightsEn.length > 0
        ? activeTour.highlightsEn
        : activeTour.highlights) || [];

    const tourSchema = {
      '@context': 'https://schema.org',
      '@type': 'TouristTrip',
      name: tourTitle,
      description: rawDesc,
      image: ogImage,
      url: canonicalUrl,
      offers: {
        '@type': 'Offer',
        price: activeTour.priceValue || 120,
        priceCurrency: 'GEL',
        availability: 'https://schema.org/InStock',
        url: canonicalUrl
      },
      provider: {
        '@id': `${SITE_URL}/#organization`
      }
    };
    ssrTourJsonLd = `\n    <script type="application/ld+json" id="seo-ssr-tour">${JSON.stringify(tourSchema).replace(/</g, '\\u003c')}</script>`;

    ssrRootFallback = `<main style="position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden;">
      <h1>${escapeHtmlText(tourTitle)}</h1>
      <p>${escapeHtmlText(rawDesc)}</p>
      <p>${escapeHtmlText(tourRegion)} · ${escapeHtmlText(tourDuration)} · ${escapeHtmlText(tourPrice)}</p>
      ${tourHighlights.length > 0 ? `<ul>${tourHighlights.map((h) => `<li>${escapeHtmlText(h)}</li>`).join('')}</ul>` : ''}
    </main>`;
  } else if (lang === 'ka') {
    ssrRootFallback = `<main style="position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden;">
      <h1>${escapeHtmlText(settings.tagline || 'აღმოაჩინე საქართველოს გამორჩეული კუთხეები')}</h1>
      <p>${escapeHtmlText(settings.aboutText || pageDescription)}</p>
    </main>`;
  } else {
    ssrRootFallback = `<main style="position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden;">
      <h1>${escapeHtmlText(settings.taglineEn || 'Discover Georgia’s Most Breathtaking Destinations')}</h1>
      <p>${escapeHtmlText(settings.aboutTextEn || pageDescription)}</p>
    </main>`;
  }

  let updatedHtml = html;
  updatedHtml = updatedHtml.replace(/<html\s+lang="[^"]*"/i, `<html lang="${lang}"`);
  updatedHtml = updatedHtml.replace(/<title[^>]*>[\s\S]*?<\/title>/i, `<title data-rh="true">${escapeHtmlText(pageTitle)}</title>`);
  updatedHtml = updatedHtml.replace(
    /<meta[^>]+name="title"[^>]*\/?>/i,
    `<meta data-rh="true" name="title" content="${escapeHtmlAttr(pageTitle)}" />`
  );
  updatedHtml = updatedHtml.replace(
    /<meta[^>]+name="description"[^>]*\/?>/i,
    `<meta data-rh="true" name="description" content="${escapeHtmlAttr(pageDescription)}" />`
  );

  updatedHtml = updatedHtml.replace(/<link[^>]+rel="canonical"[^>]*\/?>\s*/gi, '');
  updatedHtml = updatedHtml.replace(/<link[^>]+rel="alternate"[^>]+hreflang="[^"]*"[^>]*\/?>\s*/gi, '');
  updatedHtml = updatedHtml.replace(/<meta[^>]+property="og:url"[^>]*\/?>\s*/gi, '');
  updatedHtml = updatedHtml.replace(/<meta[^>]+name="twitter:url"[^>]*\/?>\s*/gi, '');

  updatedHtml = updatedHtml.replace(
    /<meta[^>]+property="og:title"[^>]*\/?>/i,
    `<meta data-rh="true" property="og:title" content="${escapeHtmlAttr(pageTitle)}" />`
  );
  updatedHtml = updatedHtml.replace(
    /<meta[^>]+property="og:description"[^>]*\/?>/i,
    `<meta data-rh="true" property="og:description" content="${escapeHtmlAttr(pageDescription)}" />`
  );
  updatedHtml = updatedHtml.replace(
    /<meta[^>]+property="og:image"[^>]*\/?>/i,
    `<meta data-rh="true" property="og:image" content="${escapeHtmlAttr(ogImage)}" />`
  );
  updatedHtml = updatedHtml.replace(
    /<meta[^>]+property="og:image:secure_url"[^>]*\/?>/i,
    `<meta data-rh="true" property="og:image:secure_url" content="${escapeHtmlAttr(ogImage)}" />`
  );
  updatedHtml = updatedHtml.replace(
    /<meta[^>]+property="og:locale"[^>]*\/?>/i,
    `<meta data-rh="true" property="og:locale" content="${lang === 'en' ? 'en_US' : 'ka_GE'}" />`
  );

  updatedHtml = updatedHtml.replace(
    /<meta[^>]+name="twitter:title"[^>]*\/?>/i,
    `<meta data-rh="true" name="twitter:title" content="${escapeHtmlAttr(pageTitle)}" />`
  );
  updatedHtml = updatedHtml.replace(
    /<meta[^>]+name="twitter:description"[^>]*\/?>/i,
    `<meta data-rh="true" name="twitter:description" content="${escapeHtmlAttr(pageDescription)}" />`
  );
  updatedHtml = updatedHtml.replace(
    /<meta[^>]+name="twitter:image"[^>]*\/?>/i,
    `<meta data-rh="true" name="twitter:image" content="${escapeHtmlAttr(ogImage)}" />`
  );

  const dynamicSeoTags = [
    `<link data-rh="true" rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}" />`,
    `<link data-rh="true" rel="alternate" hreflang="en" href="${escapeHtmlAttr(enUrl)}" />`,
    `<link data-rh="true" rel="alternate" hreflang="ka" href="${escapeHtmlAttr(kaUrl)}" />`,
    `<link data-rh="true" rel="alternate" hreflang="x-default" href="${escapeHtmlAttr(enUrl)}" />`,
    `<meta data-rh="true" property="og:url" content="${escapeHtmlAttr(canonicalUrl)}" />`,
    `<meta data-rh="true" name="twitter:url" content="${escapeHtmlAttr(canonicalUrl)}" />`
  ].join('\n    ');

  updatedHtml = updatedHtml.replace('</head>', `    ${dynamicSeoTags}${ssrTourJsonLd}\n  </head>`);
  if (ssrRootFallback) {
    updatedHtml = updatedHtml.replace('<div id="root"></div>', `<div id="root">${ssrRootFallback}</div>`);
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

    // Intercept HTML page requests so dev server also applies redirects, 410/404 statuses, and SEO / admin noindex headers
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

      const routeResult = resolveSeoRouteRedirect(req, res);
      if (routeResult.handled) {
        return;
      }

      try {
        const indexPath = path.join(process.cwd(), 'index.html');
        let template = fs.readFileSync(indexPath, 'utf-8');
        template = await vite.transformIndexHtml(req.originalUrl, template);
        const finalHtml = injectSeoMeta(template, req, res, routeResult.statusCode);
        return res.status(routeResult.statusCode).set({ 'Content-Type': 'text/html; charset=utf-8' }).send(finalHtml);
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

    // Disable automatic index.html serving so "/" goes through redirects & injectSeoMeta
    app.use(express.static(distPath, { index: false }));
    app.get('*', (req, res) => {
      const routeResult = resolveSeoRouteRedirect(req, res);
      if (routeResult.handled) {
        return;
      }
      if (!baseHtml) {
        return res.status(routeResult.statusCode).sendFile(distIndexPath);
      }
      const finalHtml = injectSeoMeta(baseHtml, req, res, routeResult.statusCode);
      return res.status(routeResult.statusCode).set({ 'Content-Type': 'text/html; charset=utf-8' }).send(finalHtml);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`InGeorgiaTours server running on http://localhost:${PORT}`);
  });
}

start();
