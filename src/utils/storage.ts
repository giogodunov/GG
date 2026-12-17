import { Tour, Service, BookingInquiry, SiteSettings, Language, TravelGuide } from '../types';
import { DEFAULT_TOURS, DEFAULT_SERVICES, DEFAULT_SETTINGS, DEFAULT_TRAVEL_GUIDES } from '../data/defaultData';
import { itemSlug } from '../data/slugs';

const TOURS_KEY = 'geo_tours_data_v1';
const SERVICES_KEY = 'geo_services_data_v1';
const INQUIRIES_KEY = 'geo_inquiries_data_v1';
const SETTINGS_KEY = 'geo_settings_data_v1';
const GUIDES_KEY = 'geo_guides_data_v1';
const LANGUAGE_KEY = 'geo_language_v1';

export function loadLanguage(): Language {
  try {
    const saved = localStorage.getItem(LANGUAGE_KEY);
    if (saved === 'ka' || saved === 'en') {
      return saved;
    }
    return 'en';
  } catch (e) {
    return 'en';
  }
}

export function saveLanguage(lang: Language): void {
  try {
    localStorage.setItem(LANGUAGE_KEY, lang);
  } catch (e) {
    console.error('Failed to save language', e);
  }
}

const normalizeHighlightsEn = (highlights?: string[]) =>
  Array.isArray(highlights)
    ? highlights.map((h) =>
        h === 'Annanuri Fortres'
          ? 'Ananuri Fortress'
          : h === 'Zhinvali Reservour'
            ? 'Zhinvali Reservoir'
            : h
      )
    : highlights;

const normalizeServiceRecord = (s: Service): Service => {
  const defaultMatch = DEFAULT_SERVICES.find((d) => d.id === s.id);
  const nextTitle =
    s.title && s.title.trim().toLowerCase().startsWith('airport transfer')
      ? (defaultMatch?.title || 'აეროპორტის ტრანსფერი')
      : (s.title || defaultMatch?.title || '');
  const isDefaultKutaisiTransfer = s.id === 'srv_1788020997081';
  const rawPriceKa = s.priceInfo || defaultMatch?.priceInfo || '';
  const rawPriceEn = s.priceInfoEn || defaultMatch?.priceInfoEn || '';
  const normalizedPriceKa =
    isDefaultKutaisiTransfer && (rawPriceKa === '80 ₾-დან' || rawPriceKa === '70 ₾-დან')
      ? '50 ₾-დან'
      : rawPriceKa;
  const normalizedPriceEn =
    isDefaultKutaisiTransfer && (rawPriceEn === 'From 70 GEL' || rawPriceEn === 'From 80 GEL')
      ? 'From 50 GEL'
      : rawPriceEn;

  if (defaultMatch) {
    return {
      ...defaultMatch,
      ...s,
      title: nextTitle,
      titleEn: s.titleEn || defaultMatch.titleEn,
      priceInfo: normalizedPriceKa,
      priceInfoEn: normalizedPriceEn,
      shortDescriptionEn: s.shortDescriptionEn || defaultMatch.shortDescriptionEn,
      featuresEn: s.featuresEn || defaultMatch.featuresEn
    };
  }
  return {
    ...s,
    title: nextTitle,
    priceInfo: normalizedPriceKa,
    priceInfoEn: normalizedPriceEn
  };
};

export function loadTours(): Tour[] {
  try {
    const raw = localStorage.getItem(TOURS_KEY);
    if (!raw) {
      localStorage.setItem(TOURS_KEY, JSON.stringify(DEFAULT_TOURS));
      return DEFAULT_TOURS;
    }
    const parsed: Tour[] = JSON.parse(raw);
    return parsed.map((t) => {
      const defaultMatch = DEFAULT_TOURS.find((d) => d.id === t.id);
      if (defaultMatch) {
        return {
          ...defaultMatch,
          ...t,
          slug: defaultMatch.slug || t.slug || itemSlug(t),
          titleEn: t.titleEn || defaultMatch.titleEn,
          regionEn: t.regionEn || defaultMatch.regionEn,
          durationEn: t.durationEn || defaultMatch.durationEn,
          priceInfoEn: t.priceInfoEn || defaultMatch.priceInfoEn,
          shortDescriptionEn: t.shortDescriptionEn || defaultMatch.shortDescriptionEn,
          highlightsEn: normalizeHighlightsEn(t.highlightsEn) || defaultMatch.highlightsEn,
          includedEn: t.includedEn || defaultMatch.includedEn,
          gallery: (t.gallery && t.gallery.length > 0) ? t.gallery : defaultMatch.gallery
        };
      }
      return {
        ...t,
        slug: itemSlug(t),
        highlightsEn: normalizeHighlightsEn(t.highlightsEn),
        gallery: (t.gallery && t.gallery.length > 0) ? t.gallery : (t.imageUrl ? [t.imageUrl] : [])
      };
    });
  } catch (e) {
    console.error('Failed to load tours', e);
    return DEFAULT_TOURS;
  }
}

export function saveTours(tours: Tour[]): void {
  try {
    localStorage.setItem(TOURS_KEY, JSON.stringify(tours));
    // Persist to server
    fetch('/api/tours', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(tours)
    }).catch((err) => console.warn('Server tours sync failed:', err));
  } catch (e) {
    console.error('Failed to save tours', e);
  }
}

export function loadServices(): Service[] {
  try {
    const raw = localStorage.getItem(SERVICES_KEY);
    if (!raw) {
      localStorage.setItem(SERVICES_KEY, JSON.stringify(DEFAULT_SERVICES));
      return DEFAULT_SERVICES;
    }
    const parsed: Service[] = JSON.parse(raw);
    return parsed.map(normalizeServiceRecord);
  } catch (e) {
    console.error('Failed to load services', e);
    return DEFAULT_SERVICES;
  }
}

export function saveServices(services: Service[]): void {
  try {
    localStorage.setItem(SERVICES_KEY, JSON.stringify(services));
    // Persist to server
    fetch('/api/services', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(services)
    }).catch((err) => console.warn('Server services sync failed:', err));
  } catch (e) {
    console.error('Failed to save services', e);
  }
}

export function loadInquiries(): BookingInquiry[] {
  try {
    const raw = localStorage.getItem(INQUIRIES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    console.error('Failed to load inquiries', e);
    return [];
  }
}

export function saveInquiry(inquiry: Omit<BookingInquiry, 'id' | 'createdAt' | 'status'>): BookingInquiry {
  const current = loadInquiries();
  const newInquiry: BookingInquiry = {
    ...inquiry,
    id: 'inq_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
    createdAt: new Date().toISOString(),
    status: 'new'
  };
  const updated = [newInquiry, ...current];
  try {
    localStorage.setItem(INQUIRIES_KEY, JSON.stringify(updated));
    // Persist to server
    fetch('/api/inquiries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newInquiry)
    }).catch((err) => console.warn('Server inquiry sync failed:', err));
  } catch (e) {
    console.error('Failed to save inquiry', e);
  }
  return newInquiry;
}

export function updateInquiries(inquiries: BookingInquiry[]): void {
  try {
    localStorage.setItem(INQUIRIES_KEY, JSON.stringify(inquiries));
    // Persist full list to server so deletions and status changes persist across reloads
    fetch('/api/inquiries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(inquiries)
    }).catch((err) => console.warn('Server inquiries update failed:', err));
  } catch (e) {
    console.error('Failed to update inquiries', e);
  }
}

export function loadGuides(): TravelGuide[] {
  try {
    const raw = localStorage.getItem(GUIDES_KEY);
    if (!raw) {
      localStorage.setItem(GUIDES_KEY, JSON.stringify(DEFAULT_TRAVEL_GUIDES));
      return DEFAULT_TRAVEL_GUIDES;
    }
    const parsed: TravelGuide[] = JSON.parse(raw);
    return parsed.map((g) => {
      const defaultMatch = DEFAULT_TRAVEL_GUIDES.find((d) => d.id === g.id);
      if (defaultMatch) {
        return {
          ...defaultMatch,
          ...g,
          titleEn: g.titleEn || defaultMatch.titleEn,
          subtitleEn: g.subtitleEn || defaultMatch.subtitleEn,
          readTimeEn: g.readTimeEn || defaultMatch.readTimeEn,
          categoryEn: g.categoryEn || defaultMatch.categoryEn,
          summaryEn: g.summaryEn || defaultMatch.summaryEn,
          contentEn: g.contentEn && g.contentEn.length > 0 ? g.contentEn : defaultMatch.contentEn,
          tipsEn: g.tipsEn && g.tipsEn.length > 0 ? g.tipsEn : defaultMatch.tipsEn
        };
      }
      return g;
    });
  } catch (e) {
    console.error('Failed to load guides', e);
    return DEFAULT_TRAVEL_GUIDES;
  }
}

export function saveGuides(guides: TravelGuide[]): void {
  try {
    localStorage.setItem(GUIDES_KEY, JSON.stringify(guides));
    // Persist to server
    fetch('/api/guides', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(guides)
    }).catch((err) => console.warn('Server guides sync failed:', err));
  } catch (e) {
    console.error('Failed to save guides', e);
  }
}

export function loadSettings(): SiteSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(DEFAULT_SETTINGS));
      return DEFAULT_SETTINGS;
    }
    const parsed = JSON.parse(raw);

    const normalizedLocation =
      !parsed.location || parsed.location === 'ქუთაისი, საქართველო'
        ? DEFAULT_SETTINGS.location
        : parsed.location;
    const normalizedLocationEn =
      !parsed.locationEn || parsed.locationEn === 'Kutaisi, Georgia'
        ? DEFAULT_SETTINGS.locationEn
        : parsed.locationEn;
    const normalizedEmail =
      !parsed.email || parsed.email === 'info.ingeorgiatours@gmail.com'
        ? DEFAULT_SETTINGS.email
        : parsed.email;

    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      email: normalizedEmail,
      location: normalizedLocation,
      locationEn: normalizedLocationEn,
      address: parsed.address && parsed.address !== 'ქუთაისი, საქართველო' ? parsed.address : DEFAULT_SETTINGS.address,
      displayPhone: parsed.displayPhone || parsed.phone || DEFAULT_SETTINGS.displayPhone,
      phone: parsed.phone || parsed.displayPhone || DEFAULT_SETTINGS.phone,
      whatsappNumber: parsed.whatsappNumber || DEFAULT_SETTINGS.whatsappNumber,
      tagline: parsed.tagline || DEFAULT_SETTINGS.tagline,
      taglineEn: parsed.taglineEn || DEFAULT_SETTINGS.taglineEn,
      workHours: parsed.workHours || DEFAULT_SETTINGS.workHours,
      workHoursEn: parsed.workHoursEn || DEFAULT_SETTINGS.workHoursEn,
      priceDisclaimer: parsed.priceDisclaimer || DEFAULT_SETTINGS.priceDisclaimer,
      priceDisclaimerEn: parsed.priceDisclaimerEn || DEFAULT_SETTINGS.priceDisclaimerEn,
      aboutText: parsed.aboutText || DEFAULT_SETTINGS.aboutText,
      aboutTextEn: parsed.aboutTextEn || DEFAULT_SETTINGS.aboutTextEn,
      backgroundColor: parsed.backgroundColor || DEFAULT_SETTINGS.backgroundColor || '#F9F7F2',
      heroCoverImage: parsed.heroCoverImage || DEFAULT_SETTINGS.heroCoverImage || '',
      heroCoverOverlayOpacity: parsed.heroCoverOverlayOpacity !== undefined ? parsed.heroCoverOverlayOpacity : (DEFAULT_SETTINGS.heroCoverOverlayOpacity ?? 30),
      heroTextColorMode: parsed.heroTextColorMode || DEFAULT_SETTINGS.heroTextColorMode || 'light',
      heroCoverPositionMobile: parsed.heroCoverPositionMobile || DEFAULT_SETTINGS.heroCoverPositionMobile || '32% 30%',
      heroCoverPositionDesktop: parsed.heroCoverPositionDesktop || DEFAULT_SETTINGS.heroCoverPositionDesktop || '34% 51%',
      toursCoverImage: parsed.toursCoverImage || DEFAULT_SETTINGS.toursCoverImage || '',
      toursCoverOverlayOpacity: parsed.toursCoverOverlayOpacity !== undefined ? parsed.toursCoverOverlayOpacity : 35,
      toursTextColorMode: parsed.toursTextColorMode || DEFAULT_SETTINGS.toursTextColorMode || 'auto',
      toursCoverPositionMobile: parsed.toursCoverPositionMobile || DEFAULT_SETTINGS.toursCoverPositionMobile || '50% 50%',
      toursCoverPositionDesktop: parsed.toursCoverPositionDesktop || DEFAULT_SETTINGS.toursCoverPositionDesktop || '50% 50%',
      servicesCoverImage: parsed.servicesCoverImage || DEFAULT_SETTINGS.servicesCoverImage || '',
      servicesCoverOverlayOpacity: parsed.servicesCoverOverlayOpacity !== undefined ? parsed.servicesCoverOverlayOpacity : (DEFAULT_SETTINGS.servicesCoverOverlayOpacity ?? 35),
      servicesTextColorMode: parsed.servicesTextColorMode || DEFAULT_SETTINGS.servicesTextColorMode || 'light',
      servicesCoverPositionMobile: parsed.servicesCoverPositionMobile || DEFAULT_SETTINGS.servicesCoverPositionMobile || '52% 31%',
      servicesCoverPositionDesktop: parsed.servicesCoverPositionDesktop || DEFAULT_SETTINGS.servicesCoverPositionDesktop || '50% 15%',
      guidesCoverImage: parsed.guidesCoverImage !== undefined ? parsed.guidesCoverImage : (DEFAULT_SETTINGS.guidesCoverImage || ''),
      guidesCoverOverlayOpacity: parsed.guidesCoverOverlayOpacity !== undefined ? parsed.guidesCoverOverlayOpacity : 35,
      guidesTextColorMode: parsed.guidesTextColorMode || DEFAULT_SETTINGS.guidesTextColorMode || 'auto',
      guidesCoverPositionMobile: parsed.guidesCoverPositionMobile || DEFAULT_SETTINGS.guidesCoverPositionMobile || '50% 50%',
      guidesCoverPositionDesktop: parsed.guidesCoverPositionDesktop || DEFAULT_SETTINGS.guidesCoverPositionDesktop || '50% 50%',
      faqCoverImage: parsed.faqCoverImage !== undefined ? parsed.faqCoverImage : (DEFAULT_SETTINGS.faqCoverImage || ''),
      faqCoverOverlayOpacity: parsed.faqCoverOverlayOpacity !== undefined ? parsed.faqCoverOverlayOpacity : 35,
      faqTextColorMode: parsed.faqTextColorMode || DEFAULT_SETTINGS.faqTextColorMode || 'auto',
      faqCoverPositionMobile: parsed.faqCoverPositionMobile || DEFAULT_SETTINGS.faqCoverPositionMobile || '50% 50%',
      faqCoverPositionDesktop: parsed.faqCoverPositionDesktop || DEFAULT_SETTINGS.faqCoverPositionDesktop || '50% 50%',
      footerCoverImage: parsed.footerCoverImage !== undefined ? parsed.footerCoverImage : (DEFAULT_SETTINGS.footerCoverImage || ''),
      footerCoverOverlayOpacity: parsed.footerCoverOverlayOpacity !== undefined ? parsed.footerCoverOverlayOpacity : 35,
      footerTextColorMode: parsed.footerTextColorMode || DEFAULT_SETTINGS.footerTextColorMode || 'auto',
      footerCoverPositionMobile: parsed.footerCoverPositionMobile || DEFAULT_SETTINGS.footerCoverPositionMobile || '50% 50%',
      footerCoverPositionDesktop: parsed.footerCoverPositionDesktop || DEFAULT_SETTINGS.footerCoverPositionDesktop || '50% 50%',
      telegramEnabled: parsed.telegramEnabled !== undefined ? parsed.telegramEnabled : DEFAULT_SETTINGS.telegramEnabled,
      telegramBotToken: parsed.telegramBotToken !== undefined ? parsed.telegramBotToken : DEFAULT_SETTINGS.telegramBotToken,
      telegramChatId: parsed.telegramChatId !== undefined ? parsed.telegramChatId : DEFAULT_SETTINGS.telegramChatId,
      googleBusinessUrl: parsed.googleBusinessUrl || DEFAULT_SETTINGS.googleBusinessUrl || 'https://share.google/ljHaCKoL7bDPdtIg3'
    };
  } catch (e) {
    console.error('Failed to load settings', e);
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: SiteSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    // Persist to server so any visitor/friend gets it
    fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings)
    }).catch((err) => console.warn('Server settings sync failed:', err));
  } catch (e) {
    console.error('Failed to save settings', e);
  }
}

export async function fetchServerData(): Promise<{
  settings?: SiteSettings;
  tours?: Tour[];
  services?: Service[];
  guides?: TravelGuide[];
  inquiries?: BookingInquiry[];
} | null> {
  try {
    const res = await fetch('/api/data');
    if (res.ok) {
      const json = await res.json();
      if (json.success && json.data) {
        if (json.data.settings) {
          const s = json.data.settings;
          json.data.settings = {
            ...DEFAULT_SETTINGS,
            ...s,
            email: !s.email || s.email === 'info.ingeorgiatours@gmail.com' ? DEFAULT_SETTINGS.email : s.email,
            location: !s.location || s.location === 'ქუთაისი, საქართველო' ? DEFAULT_SETTINGS.location : s.location,
            locationEn: !s.locationEn || s.locationEn === 'Kutaisi, Georgia' ? DEFAULT_SETTINGS.locationEn : s.locationEn,
            address: s.address && s.address !== 'ქუთაისი, საქართველო' ? s.address : DEFAULT_SETTINGS.address,
            googleBusinessUrl: s.googleBusinessUrl || DEFAULT_SETTINGS.googleBusinessUrl || 'https://share.google/ljHaCKoL7bDPdtIg3'
          };
          localStorage.setItem(SETTINGS_KEY, JSON.stringify(json.data.settings));
        }
        if (json.data.tours && Array.isArray(json.data.tours)) {
          const normalizedTours = json.data.tours.map((t: Tour) => {
            const defaultMatch = DEFAULT_TOURS.find((d) => d.id === t.id);
            const normalizedHighlights = normalizeHighlightsEn(t.highlightsEn);
            if (defaultMatch) {
              return {
                ...defaultMatch,
                ...t,
                slug: defaultMatch.slug || t.slug || itemSlug(t),
                highlightsEn: normalizedHighlights || defaultMatch.highlightsEn
              };
            }
            return {
              ...t,
              slug: itemSlug(t),
              highlightsEn: normalizedHighlights
            };
          });
          json.data.tours = normalizedTours;
          localStorage.setItem(TOURS_KEY, JSON.stringify(normalizedTours));
        }
        if (json.data.services && Array.isArray(json.data.services)) {
          const normalizedServices = json.data.services.map(normalizeServiceRecord);
          json.data.services = normalizedServices;
          localStorage.setItem(SERVICES_KEY, JSON.stringify(normalizedServices));
        }
        if (json.data.guides && Array.isArray(json.data.guides)) {
          localStorage.setItem(GUIDES_KEY, JSON.stringify(json.data.guides));
        }
        if (json.data.inquiries && Array.isArray(json.data.inquiries)) {
          localStorage.setItem(INQUIRIES_KEY, JSON.stringify(json.data.inquiries));
        }
        return json.data;
      }
    }
  } catch (err) {
    console.warn('Could not fetch server data, fallback to local storage:', err);
  }
  return null;
}

export function resetAllDataToDefaults(): void {
  localStorage.setItem(TOURS_KEY, JSON.stringify(DEFAULT_TOURS));
  localStorage.setItem(SERVICES_KEY, JSON.stringify(DEFAULT_SERVICES));
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(DEFAULT_SETTINGS));
  localStorage.setItem(GUIDES_KEY, JSON.stringify(DEFAULT_TRAVEL_GUIDES));
  fetch('/api/data', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      tours: DEFAULT_TOURS,
      services: DEFAULT_SERVICES,
      settings: DEFAULT_SETTINGS,
      guides: DEFAULT_TRAVEL_GUIDES
    })
  }).catch((err) => console.warn('Server reset sync failed:', err));
}
