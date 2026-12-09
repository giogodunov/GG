import React from 'react';
import { Helmet } from 'react-helmet-async';
import { Tour, SiteSettings, Language } from '../types';
import { SEO_FAQS } from '../data/seoData';
import { buildHomePath, buildTourPath, getTourSlug } from '../utils/slug';

interface SeoStructuredDataProps {
  settings: SiteSettings;
  tours: Tour[];
  language: Language;
  activeTour?: Tour | null;
  isAdmin?: boolean;
  isNotFound?: boolean;
}

export const SeoStructuredData: React.FC<SeoStructuredDataProps> = ({
  settings,
  tours,
  language,
  activeTour,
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

  if (isAdminUrl) {
    return (
      <Helmet htmlAttributes={{ lang: language }} prioritizeSeoTags>
        <title>{`Admin | ${siteBrand}`}</title>
        <meta name="robots" content="noindex, nofollow, noarchive" />
      </Helmet>
    );
  }

  if (isNotFound) {
    const notFoundTitle = isEn
      ? `Page Not Found | ${siteBrand}`
      : `გვერდი ვერ მოიძებნა | ${siteBrand}`;
    const notFoundDesc = isEn
      ? 'The requested page or tour could not be found. Browse our private tours in Georgia.'
      : 'მოთხოვნილი გვერდი ან ტური ვერ მოიძებნა. იხილეთ ჩვენი ტურები საქართველოში.';
    return (
      <Helmet htmlAttributes={{ lang: language }} prioritizeSeoTags>
        <title>{notFoundTitle}</title>
        <meta name="description" content={notFoundDesc} />
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
    );
  }

  const resolveOgImage = (img?: string) => {
    if (!img || img.startsWith('data:')) return `${siteOrigin}/og-image.png`;
    if (img.startsWith('http://') || img.startsWith('https://')) return img;
    return `${siteOrigin}${img.startsWith('/') ? '' : '/'}${img}`;
  };

  const enUrl = activeTour
    ? `${siteOrigin}/en/tours/${encodeURIComponent(getTourSlug(activeTour))}`
    : `${siteOrigin}/en/`;
  const kaUrl = activeTour
    ? `${siteOrigin}/ka/tours/${encodeURIComponent(getTourSlug(activeTour))}`
    : `${siteOrigin}/ka/`;
  const canonicalUrl = isEn ? enUrl : kaUrl;

  let pageTitle: string;
  let pageDesc: string;
  let ogImage = `${siteOrigin}/og-image.png`;

  if (activeTour) {
    const tourTitle = isEn && activeTour.titleEn ? activeTour.titleEn : activeTour.title;
    const rawDesc =
      (isEn && activeTour.shortDescriptionEn ? activeTour.shortDescriptionEn : activeTour.shortDescription) || '';
    const trimmedDesc = rawDesc.length > 160 ? `${rawDesc.slice(0, 157).trimEnd()}...` : rawDesc;
    pageTitle = `${tourTitle} | ${siteBrand}`;
    pageDesc =
      trimmedDesc ||
      (isEn
        ? `${tourTitle} - Private tour in Georgia with ${siteBrand}.`
        : `${tourTitle} - ინდივიდუალური ტური საქართველოში (${siteBrand}).`);
    ogImage = resolveOgImage(activeTour.imageUrl);
  } else {
    pageTitle = isEn
      ? `${siteBrand} | Private Tours, Transfers & Travel in Georgia`
      : `${siteBrand} | ტურები, ტრანსფერები და მოგზაურობა საქართველოში`;
    pageDesc = isEn
      ? 'Custom private tours in Georgia, certified guides & airport transfers (Kazbegi, Svaneti, Martvili). Book online easily via WhatsApp!'
      : 'ექსკლუზიური ტურები საქართველოში, გიდის მომსახურება და აეროპორტის ტრანსფერები (Kazbegi, Svaneti, Martvili). მარტივად დაჯავშნეთ ონლაინ WhatsApp-ით!';
  }

  const orgData = {
    '@context': 'https://schema.org',
    '@type': 'TravelAgency',
    '@id': `${siteOrigin}/#organization`,
    name: siteBrand,
    url: `${siteOrigin}${buildHomePath(language)}`,
    logo: `${siteOrigin}/logo.png`,
    image: `${siteOrigin}/og-image.png`,
    description: isEn
      ? settings.aboutTextEn || 'Tailor-made private tours, airport transfers, and certified guide services across Georgia.'
      : settings.aboutText || 'ინდივიდუალური ტურები, აეროპორტის ტრანსფერები და გიდის მომსახურება საქართველოში.',
    telephone: (settings.displayPhone || settings.phone || '+995555123456').replace(/\s+/g, ''),
    email: settings.email || 'info@ingeorgiatours.ge',
    address: {
      '@type': 'PostalAddress',
      addressLocality: isEn ? settings.locationEn || 'Kutaisi' : settings.location || 'ქუთაისი',
      addressRegion: 'Imereti',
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
          url: `${siteOrigin}${buildTourPath(t, language)}`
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
    <Helmet htmlAttributes={{ lang: language }} prioritizeSeoTags>
      <title>{pageTitle}</title>
      <meta name="title" content={pageTitle} />
      <meta name="description" content={pageDesc} />
      <meta
        name="robots"
        content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1"
      />

      <link rel="canonical" href={canonicalUrl} />
      <link rel="alternate" hrefLang="en" href={enUrl} />
      <link rel="alternate" hrefLang="ka" href={kaUrl} />
      <link rel="alternate" hrefLang="x-default" href={enUrl} />

      <meta property="og:url" content={canonicalUrl} />
      <meta property="og:title" content={pageTitle} />
      <meta property="og:description" content={pageDesc} />
      <meta property="og:image" content={ogImage} />
      <meta property="og:image:secure_url" content={ogImage} />
      <meta property="og:locale" content={isEn ? 'en_US' : 'ka_GE'} />

      <meta name="twitter:url" content={canonicalUrl} />
      <meta name="twitter:title" content={pageTitle} />
      <meta name="twitter:description" content={pageDesc} />
      <meta name="twitter:image" content={ogImage} />

      <script type="application/ld+json">{JSON.stringify(orgData)}</script>
      <script type="application/ld+json">{JSON.stringify(tripsData)}</script>
      <script type="application/ld+json">{JSON.stringify(faqData)}</script>
    </Helmet>
  );
};
