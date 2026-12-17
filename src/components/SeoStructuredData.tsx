import React, { useEffect } from 'react';
import { Tour, Service, SiteSettings, Language } from '../types';
import { SEO_FAQS } from '../data/seoData';
import { itemSlug } from '../data/slugs';

interface SeoStructuredDataProps {
  settings: SiteSettings;
  tours: Tour[];
  language: Language;
  activeItem?: Tour | Service | null;
  isContact?: boolean;
  isAdmin?: boolean;
  isNotFound?: boolean;
}

export const SeoStructuredData: React.FC<SeoStructuredDataProps> = ({
  settings,
  tours,
  language,
  activeItem,
  isContact = false,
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
  } else if (isContact) {
    pageTitle = isEn
      ? `Contact Us | ${siteBrand} — Kutaisi, Georgia`
      : `კონტაქტი | ${siteBrand} — ქუთაისი, საქართველო`;
    pageDesc = isEn
      ? `Contact ${siteBrand} at 137 Baratashvili St, Kutaisi. Call or WhatsApp +995 595 01 73 90 or email info.ingeorgiatours@gmail.com for private tours & transfers.`
      : `დაუკავშირდით ${siteBrand}-ს ქუთაისში (ბარათაშვილის ქ. 137). ტელ/WhatsApp: +995 595 01 73 90, ელ-ფოსტა: info.ingeorgiatours@gmail.com — ტურები და ტრანსფერები.`;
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
    : isContact
      ? isEn
        ? 'Contact InGeorgiaTours, Kutaisi tours contact, Georgia private driver WhatsApp, info.ingeorgiatours@gmail.com, Kutaisi airport transfer booking'
        : 'InGeorgiaTours კონტაქტი, ტურები ქუთაისი ტელეფონი, აეროპორტის ტრანსფერი დაჯავშნა, WhatsApp +995 595 01 73 90'
      : isEn
        ? 'InGeorgiaTours, private tours Georgia, Kutaisi airport transfer, Kazbegi tour, Svaneti tour, Martvili Canyon, Prometheus Cave, guided excursions Georgia, private driver Georgia'
        : 'InGeorgiaTours, ტურები საქართველოში, კერძო ტურები, გიდის მომსახურება, ქუთაისის აეროპორტის ტრანსფერი, ყაზბეგის ტური, პრომეთეს მღვიმე, მარტვილის კანიონი';

  const officialPhone = (settings.displayPhone || settings.phone || '+995595017390').replace(/\s+/g, '');
  const officialEmail =
    settings.email && settings.email !== 'info@ingeorgiatours.ge'
      ? settings.email
      : 'info.ingeorgiatours@gmail.com';

  const defaultOgImage = `${siteOrigin}/og-banner.jpg`;

  const resolveOgImage = (img?: string) => {
    if (!img || img.startsWith('data:')) return defaultOgImage;
    if (img.startsWith('http://') || img.startsWith('https://')) return img;
    return `${siteOrigin}${img.startsWith('/') ? '' : '/'}${img}`;
  };

  const enUrl = activeItem
    ? `${siteOrigin}/en/tours/${itemSlug(activeItem)}`
    : isContact
      ? `${siteOrigin}/en/contact`
      : `${siteOrigin}/en/`;
  const kaUrl = activeItem
    ? `${siteOrigin}/ka/tours/${itemSlug(activeItem)}`
    : isContact
      ? `${siteOrigin}/ka/contact`
      : `${siteOrigin}/ka/`;
  const canonicalUrl = isEn ? enUrl : kaUrl;
  const currentOgImage = activeItem ? resolveOgImage(activeItem.imageUrl) : defaultOgImage;

  const orgData = {
    '@context': 'https://schema.org',
    '@type': 'TravelAgency',
    '@id': `${siteOrigin}/#organization`,
    name: siteBrand,
    url: `${siteOrigin}/${language}/`,
    logo: `${siteOrigin}/logo.png`,
    image: defaultOgImage,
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
        url: `${siteOrigin}/${language}/tours/${itemSlug(t)}`,
        touristType: ['Family', 'Couples', 'Solo Travelers', 'Groups'],
        itinerary: {
          '@type': 'ItemList',
          itemListElement: ((isEn && t.highlightsEn && t.highlightsEn.length > 0 ? t.highlightsEn : t.highlights) || []).map(
            (hl, hIdx) => ({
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
          url: `${siteOrigin}/${language}/tours/${itemSlug(t)}`
        },
        provider: {
          '@id': `${siteOrigin}/#organization`
        }
      }
    }))
  };

  useEffect(() => {
    const upsertMeta = (attr: 'name' | 'property', key: string, content: string) => {
      let el = document.head.querySelector(`meta[${attr}="${key}"]`);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    const removeElement = (selector: string) => {
      document.head.querySelectorAll(selector).forEach((el) => el.remove());
    };

    const upsertLink = (selector: string, attrs: Record<string, string>) => {
      let el = document.head.querySelector(selector);
      if (!el) {
        el = document.createElement('link');
        document.head.appendChild(el);
      }
      Object.entries(attrs).forEach(([k, v]) => el!.setAttribute(k, v));
    };

    document.documentElement.lang = language;
    document.title = pageTitle;

    upsertMeta('name', 'title', pageTitle);
    if (pageDesc) {
      upsertMeta('name', 'description', pageDesc);
      upsertMeta('property', 'og:title', pageTitle);
      upsertMeta('property', 'og:description', pageDesc);
      upsertMeta('name', 'twitter:title', pageTitle);
      upsertMeta('name', 'twitter:description', pageDesc);
    }

    upsertMeta('property', 'og:locale', isEn ? 'en_US' : 'ka_GE');
    upsertMeta('property', 'og:locale:alternate', isEn ? 'ka_GE' : 'en_US');
    upsertMeta('property', 'og:image', currentOgImage);
    upsertMeta('property', 'og:image:secure_url', currentOgImage);
    upsertMeta('property', 'og:image:alt', pageTitle);
    upsertMeta('name', 'twitter:image', currentOgImage);

    if (isAdminUrl || isNotFound) {
      upsertMeta('name', 'keywords', '');
      removeElement('link[rel="canonical"]');
      removeElement('link[rel="alternate"][hreflang]');
      removeElement('meta[property="og:url"]');
      removeElement('meta[name="twitter:url"]');
      const headOrgScript = document.getElementById('seo-head-org');
      if (headOrgScript) headOrgScript.textContent = '';
      const headTripsScript = document.getElementById('seo-head-trips');
      if (headTripsScript) headTripsScript.textContent = '';
      const ssrTourScript = document.getElementById('seo-ssr-tour');
      if (ssrTourScript) ssrTourScript.textContent = '';
      const headContactScript = document.getElementById('seo-head-contact');
      if (headContactScript) headContactScript.remove();
    } else {
      upsertMeta('name', 'keywords', pageKeywords);
      upsertMeta('property', 'og:url', canonicalUrl);
      upsertMeta('name', 'twitter:url', canonicalUrl);
      upsertLink('link[rel="canonical"]', { rel: 'canonical', href: canonicalUrl });
      upsertLink('link[rel="alternate"][hreflang="en"]', { rel: 'alternate', hreflang: 'en', href: enUrl });
      upsertLink('link[rel="alternate"][hreflang="ka"]', { rel: 'alternate', hreflang: 'ka', href: kaUrl });
      upsertLink('link[rel="alternate"][hreflang="x-default"]', { rel: 'alternate', hreflang: 'x-default', href: enUrl });

      let headOrgScript = document.getElementById('seo-head-org');
      if (!headOrgScript) {
        headOrgScript = document.createElement('script');
        headOrgScript.setAttribute('type', 'application/ld+json');
        headOrgScript.id = 'seo-head-org';
        document.head.appendChild(headOrgScript);
      }
      headOrgScript.textContent = JSON.stringify(orgData);

      let headTripsScript = document.getElementById('seo-head-trips');
      if (!headTripsScript) {
        headTripsScript = document.createElement('script');
        headTripsScript.setAttribute('type', 'application/ld+json');
        headTripsScript.id = 'seo-head-trips';
        document.head.appendChild(headTripsScript);
      }
      headTripsScript.textContent = JSON.stringify(tripsData);

      if (isContact) {
        let headContactScript = document.getElementById('seo-head-contact');
        if (!headContactScript) {
          headContactScript = document.createElement('script');
          headContactScript.setAttribute('type', 'application/ld+json');
          headContactScript.id = 'seo-head-contact';
          document.head.appendChild(headContactScript);
        }
        headContactScript.textContent = JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'ContactPage',
          name: pageTitle,
          description: pageDesc,
          url: canonicalUrl,
          mainEntity: { '@id': `${siteOrigin}/#organization` }
        });
      } else {
        const headContactScript = document.getElementById('seo-head-contact');
        if (headContactScript) headContactScript.remove();
      }
    }
  }, [
    language,
    isEn,
    isContact,
    pageTitle,
    pageDesc,
    pageKeywords,
    canonicalUrl,
    enUrl,
    kaUrl,
    currentOgImage,
    isAdminUrl,
    isNotFound,
    officialPhone,
    officialEmail,
    settings.aboutText,
    settings.aboutTextEn,
    settings.googleBusinessUrl,
    siteBrand,
    tours
  ]);

  if (isAdminUrl || isNotFound) {
    return null;
  }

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
      <script type="application/ld+json">{JSON.stringify(faqData)}</script>
    </>
  );
};
