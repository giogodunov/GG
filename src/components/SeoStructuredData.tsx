import React, { useEffect } from 'react';
import { Tour, Service, SiteSettings, Language } from '../types';
import { SEO_FAQS } from '../data/seoData';
import { itemSlug } from '../data/slugs';

interface SeoStructuredDataProps {
  settings: SiteSettings;
  tours: Tour[];
  language: Language;
  activeItem?: Tour | Service | null;
  isAdmin?: boolean;
  isNotFound?: boolean;
}

export const SeoStructuredData: React.FC<SeoStructuredDataProps> = ({
  settings,
  tours,
  language,
  activeItem,
  isAdmin = false,
  isNotFound = false
}) => {
  const siteOrigin = 'https://ingeorgiatours.ge';
  const siteBrand = settings.brandName || 'InGeorgiaTours';
  const isEn = language === 'en';

  const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const hashLower = typeof window !== 'undefined' ? window.location.hash.toLowerCase() : '';
  const isAdminUrl =
    isAdmin || Boolean(params?.has('admin')) || hashLower === '#admin' || hashLower === '#geoadmin';

  let pageTitle: string;
  let pageDesc: string;

  if (isAdminUrl) {
    pageTitle = `Admin | ${siteBrand}`;
    pageDesc = '';
  } else if (isNotFound) {
    pageTitle = isEn ? `Page Not Found | ${siteBrand}` : `გვერდი ვერ მოიძებნა | ${siteBrand}`;
    pageDesc = isEn
      ? 'The requested page or tour could not be found. Browse our private tours in Georgia.'
      : 'მოთხოვნილი გვერდი ან ტური ვერ მოიძებნა. იხილეთ ჩვენი ტურები საქართველოში.';
  } else if (activeItem) {
    const itemTitle = isEn && activeItem.titleEn ? activeItem.titleEn : activeItem.title;
    const itemRegion = 'region' in activeItem ? (isEn && activeItem.regionEn ? activeItem.regionEn : activeItem.region) : '';
    const itemDuration = 'duration' in activeItem ? (isEn && activeItem.durationEn ? activeItem.durationEn : activeItem.duration) : '';
    const itemPrice = isEn && activeItem.priceInfoEn ? activeItem.priceInfoEn : activeItem.priceInfo;
    const fallbackItemDesc = isEn
      ? `${itemTitle}${itemRegion ? ` in ${itemRegion}` : ''}${itemDuration ? ` (${itemDuration})` : ''}${itemPrice ? ` — ${itemPrice}` : ''}. Book directly via WhatsApp with ${siteBrand}.`
      : `${itemTitle}${itemRegion ? ` (${itemRegion})` : ''}${itemDuration ? ` · ${itemDuration}` : ''}${itemPrice ? ` — ${itemPrice}` : ''}. დაჯავშნეთ ონლაინ ${siteBrand}-თან ერთად.`;
    const rawDesc =
      ((isEn ? activeItem.shortDescriptionEn || activeItem.descriptionEn : '') ||
        activeItem.shortDescription ||
        activeItem.description ||
        fallbackItemDesc) as string;
    const trimmedDesc = rawDesc.length > 160 ? `${rawDesc.slice(0, 157).trimEnd()}...` : rawDesc;
    pageTitle = `${itemTitle} | ${siteBrand}`;
    pageDesc = trimmedDesc;
  } else {
    pageTitle = isEn
      ? `${siteBrand} | Private Tours, Transfers & Travel in Georgia`
      : `${siteBrand} | კერძო ტურები და ტრანსფერები საქართველოში`;
    pageDesc = isEn
      ? 'Custom private tours in Georgia, certified guides & airport transfers (Kazbegi, Svaneti, Martvili). Book online easily via WhatsApp!'
      : 'ინდივიდუალური ტურები საქართველოში, სერტიფიცირებული გიდები და აეროპორტის ტრანსფერები (ყაზბეგი, სვანეთი, მარტვილი). დაჯავშნეთ WhatsApp-ით!';
  }

  const pageKeywords = activeItem
    ? [
        isEn && activeItem.titleEn ? activeItem.titleEn : activeItem.title,
        'region' in activeItem ? (isEn && activeItem.regionEn ? activeItem.regionEn : activeItem.region) : '',
        siteBrand,
        isEn ? 'Georgia private tours, airport transfers' : 'ტურები საქართველოში, კერძო ტრანსფერი'
      ]
        .filter(Boolean)
        .join(', ')
    : isEn
      ? 'InGeorgiaTours, private tours Georgia, Kutaisi airport transfer, Kazbegi tour, Svaneti tour, Martvili Canyon, Prometheus Cave, guided excursions Georgia, private driver Georgia'
      : 'InGeorgiaTours, ტურები საქართველოში, კერძო ტურები, გიდის მომსახურება, ქუთაისის აეროპორტის ტრანსფერი, ყაზბეგის ტური, პრომეთეს მღვიმე, მარტვილის კანიონი';

  const officialPhone = (settings.displayPhone || settings.phone || '+995595017390').replace(/\s+/g, '');
  const officialEmail =
    settings.email && settings.email !== 'info.ingeorgiatours@gmail.com'
      ? settings.email
      : 'info@ingeorgiatours.ge';

  const orgData = {
    '@context': 'https://schema.org',
    '@type': 'TravelAgency',
    '@id': `${siteOrigin}/#organization`,
    name: siteBrand,
    url: `${siteOrigin}/${language}/`,
    logo: `${siteOrigin}/logo.png`,
    image: `${siteOrigin}/og-image.png`,
    description: isEn
      ? settings.aboutTextEn || 'Tailor-made private tours, airport transfers, and certified guide services across Georgia.'
      : settings.aboutText || 'ინდივიდუალური ტურები, აეროპორტის ტრანსფერები და გიდის მომსახურება საქართველოში.',
    telephone: officialPhone,
    email: officialEmail,
    address: {
      '@type': 'PostalAddress',
      streetAddress: isEn ? '137 Baratashvili Street' : 'ბარათაშვილის ქ. 137',
      addressLocality: isEn ? 'Kutaisi' : 'ქუთაისი',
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
    aggregateRating: {
      '@type': 'AggregateRating',
      ratingValue: '5.0',
      bestRating: '5',
      worstRating: '1',
      ratingCount: '25'
    },
    areaServed: [
      { '@type': 'Country', name: 'Georgia' },
      { '@type': 'City', name: 'Kutaisi' },
      { '@type': 'City', name: 'Tbilisi' },
      { '@type': 'City', name: 'Batumi' }
    ]
  };

  useEffect(() => {
    document.documentElement.lang = language;
    document.title = pageTitle;

    const titleMeta = document.querySelector('meta[name="title"]');
    if (titleMeta) titleMeta.setAttribute('content', pageTitle);

    if (pageDesc) {
      const descMeta = document.querySelector('meta[name="description"]');
      if (descMeta) descMeta.setAttribute('content', pageDesc);
      const ogTitle = document.querySelector('meta[property="og:title"]');
      if (ogTitle) ogTitle.setAttribute('content', pageTitle);
      const ogDesc = document.querySelector('meta[property="og:description"]');
      if (ogDesc) ogDesc.setAttribute('content', pageDesc);
      const twTitle = document.querySelector('meta[name="twitter:title"]');
      if (twTitle) twTitle.setAttribute('content', pageTitle);
      const twDesc = document.querySelector('meta[name="twitter:description"]');
      if (twDesc) twDesc.setAttribute('content', pageDesc);
    }

    const ogLocale = document.querySelector('meta[property="og:locale"]');
    if (ogLocale) ogLocale.setAttribute('content', isEn ? 'en_US' : 'ka_GE');

    const keywordsMeta = document.querySelector('meta[name="keywords"]');
    if (keywordsMeta) {
      keywordsMeta.setAttribute('content', isAdminUrl || isNotFound ? '' : pageKeywords);
    }

    const headOrgScript = document.getElementById('seo-head-org');
    if (headOrgScript) {
      if (isAdminUrl || isNotFound) {
        headOrgScript.textContent = '';
      } else {
        headOrgScript.textContent = JSON.stringify(orgData);
      }
    }
  }, [language, isEn, pageTitle, pageDesc, pageKeywords, isAdminUrl, isNotFound, officialPhone, officialEmail, settings.aboutText, settings.aboutTextEn, settings.googleBusinessUrl, siteBrand]);

  if (isAdminUrl || isNotFound) {
    return null;
  }

  const resolveOgImage = (img?: string) => {
    if (!img || img.startsWith('data:')) return `${siteOrigin}/og-image.png`;
    if (img.startsWith('http://') || img.startsWith('https://')) return img;
    return `${siteOrigin}${img.startsWith('/') ? '' : '/'}${img}`;
  };

  const activeTours = tours.filter((t) => t.isActive);
  const tripsData = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    itemListElement: activeTours.map((t, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      item: {
        '@type': 'TouristTrip',
        name: isEn && t.titleEn ? t.titleEn : t.title,
        description: isEn && t.shortDescriptionEn ? t.shortDescriptionEn : t.shortDescription,
        image: resolveOgImage(t.imageUrl),
        touristType: ['Family', 'Couples', 'Solo Travelers', 'Groups'],
        itinerary: {
          '@type': 'ItemList',
          itemListElement: (isEn && t.highlightsEn ? t.highlightsEn : t.highlights).map((hl, hIdx) => ({
            '@type': 'ListItem',
            position: hIdx + 1,
            name: hl
          }))
        },
        offers: {
          '@type': 'Offer',
          price: t.priceValue || 120,
          priceCurrency: 'GEL',
          availability: 'https://schema.org/InStock',
          validFrom: '2026-01-01',
          url: `${siteOrigin}/${language}/tours/${itemSlug(t)}`
        },
        provider: {
          '@id': `${siteOrigin}/#organization`
        }
      }
    }))
  };

  const faqData = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: SEO_FAQS.map((faq) => ({
      '@type': 'Question',
      name: isEn ? faq.questionEn : faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: isEn ? faq.answerEn : faq.answer
      }
    }))
  };

  return (
    <>
      <script type="application/ld+json">{JSON.stringify(tripsData)}</script>
      <script type="application/ld+json">{JSON.stringify(faqData)}</script>
    </>
  );
};
