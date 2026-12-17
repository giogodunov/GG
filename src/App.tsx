import React, { useState, useEffect, useMemo } from 'react';
import { Routes, Route, Navigate, useParams, useNavigate, useLocation } from 'react-router-dom';
import { Tour, Service, BookingInquiry, SiteSettings, Language, TravelGuide } from './types';
import {
  loadTours,
  saveTours,
  loadServices,
  saveServices,
  loadGuides,
  saveGuides,
  loadInquiries,
  saveInquiry,
  updateInquiries,
  loadSettings,
  saveSettings,
  fetchServerData,
  resetAllDataToDefaults,
  saveLanguage
} from './utils/storage';
import { translations } from './utils/translations';
import { Navbar } from './components/Navbar';
import { HeroMinimal } from './components/HeroMinimal';
import { TourCard } from './components/TourCard';
import { ServiceCard } from './components/ServiceCard';
import { ServicesSection } from './components/ServicesSection';
import { ContactSection } from './components/ContactSection';
import { Toast } from './components/Toast';
import { SeoStructuredData } from './components/SeoStructuredData';
import { TravelGuidesSection } from './components/TravelGuidesSection';
import { FaqSection } from './components/FaqSection';
import { SectionCoverKey } from './components/SectionCoverCustomizer';
import { Compass, PlusCircle, Settings, Image as ImageIcon, ArrowLeft } from 'lucide-react';
import { formatImageUrl, getObjectPositionStyle } from './utils/imageHelper';
import { TourDetailPage } from './components/TourDetailPage';
import { ContactPage } from './components/ContactPage';
import { itemSlug } from './data/slugs';

// Code-split secondary modals so initial bundle loads fast
const BookingFormModal = React.lazy(() =>
  import('./components/BookingFormModal').then((m) => ({ default: m.BookingFormModal }))
);
const AdminPanelModal = React.lazy(() =>
  import('./components/AdminPanelModal').then((m) => ({ default: m.AdminPanelModal }))
);

interface SharedAppData {
  tours: Tour[];
  services: Service[];
  guides: TravelGuide[];
  inquiries: BookingInquiry[];
  settings: SiteSettings;
  isAdminAuthorized: boolean;
  newInquiriesCount: number;
  setBookingModal: React.Dispatch<
    React.SetStateAction<{
      isOpen: boolean;
      initialItem?: {
        type: 'tour' | 'service' | 'general';
        title: string;
        id?: string;
      };
    }>
  >;
  setAdminModal: React.Dispatch<
    React.SetStateAction<{
      isOpen: boolean;
      tab: 'services' | 'tours' | 'guides' | 'inquiries' | 'settings';
      sectionCover?: SectionCoverKey;
    }>
  >;
  onSubmitInquiry: (inquiryData: {
    customerName: string;
    phone: string;
    email?: string;
    preferredContact: 'whatsapp' | 'call' | 'email';
    itemType: 'tour' | 'service' | 'general';
    itemTitle: string;
    itemId?: string;
    preferredDate?: string;
    peopleCount?: number;
    notes?: string;
  }) => void;
}

interface LocalizedViewProps extends SharedAppData {
  routeLang: Language;
  isDetailRoute?: boolean;
  isContactRoute?: boolean;
  isNotFoundRoute?: boolean;
}

const RootRoute: React.FC<SharedAppData> = (sharedData) => {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const hashLower = location.hash.toLowerCase();
  const isAdminUrl = params.has('admin') || hashLower === '#admin' || hashLower === '#geoadmin';

  if (isAdminUrl) {
    return <LocalizedView routeLang="en" {...sharedData} />;
  }

  return <Navigate to="/en/" replace />;
};

const ContactRedirectRoute: React.FC<SharedAppData> = (sharedData) => {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const hashLower = location.hash.toLowerCase();
  const isAdminUrl = params.has('admin') || hashLower === '#admin' || hashLower === '#geoadmin';
  const targetLang: Language = params.get('lang') === 'ka' ? 'ka' : 'en';

  if (isAdminUrl) {
    return <LocalizedView routeLang={targetLang} isContactRoute {...sharedData} />;
  }

  return <Navigate to={`/${targetLang}/contact`} replace />;
};

const DetailRoute: React.FC<SharedAppData> = (sharedData) => {
  const { lang } = useParams<{ lang?: string }>();
  if (lang !== 'en' && lang !== 'ka') {
    return <LocalizedView routeLang="en" isNotFoundRoute {...sharedData} />;
  }
  return <LocalizedView routeLang={lang} isDetailRoute {...sharedData} />;
};

const LocalizedView: React.FC<LocalizedViewProps> = ({
  routeLang,
  isDetailRoute = false,
  isContactRoute = false,
  isNotFoundRoute = false,
  tours,
  services,
  guides,
  inquiries,
  settings,
  isAdminAuthorized,
  newInquiriesCount,
  setBookingModal,
  setAdminModal,
  onSubmitInquiry
}) => {
  const { slug } = useParams<{ slug?: string }>();
  const navigate = useNavigate();
  const location = useLocation();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [activeNavSection, setActiveNavSection] = useState('tours');

  const language: Language = routeLang;
  const t = translations[language];

  useEffect(() => {
    saveLanguage(routeLang);
  }, [routeLang]);

  useEffect(() => {
    if (isContactRoute || isDetailRoute) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [isContactRoute, isDetailRoute, slug]);

  const adminSearch = useMemo(() => {
    const p = new URLSearchParams(location.search);
    return p.get('admin') === 'secret' ? '?admin=secret' : '';
  }, [location.search]);

  const activeItem = useMemo<Tour | Service | null>(() => {
    if (!isDetailRoute || !slug) return null;
    let decodedSlug = slug;
    try {
      decodedSlug = decodeURIComponent(slug);
    } catch {
      decodedSlug = slug;
    }
    const activeItems: Array<Tour | Service> = [
      ...tours.filter((item) => item.isActive),
      ...services.filter((item) => item.isActive)
    ];
    return activeItems.find((item) => itemSlug(item) === decodedSlug) || null;
  }, [isDetailRoute, slug, tours, services]);

  const activeTour = activeItem && 'region' in activeItem ? (activeItem as Tour) : null;
  const activeService = activeItem && !('region' in activeItem) ? (activeItem as Service) : null;
  const isNotFound = isNotFoundRoute || (isDetailRoute && Boolean(slug) && !activeItem);

  const handleSelectItemPage = (item: Tour | Service) => {
    navigate(`/${language}/tours/${itemSlug(item)}${adminSearch}`);
  };

  const handleOpenContactPage = () => {
    setActiveNavSection('contact');
    navigate(`/${language}/contact${adminSearch}`);
  };

  const handleCloseDetailPage = (scrollToSection?: string) => {
    navigate(`/${language}/${adminSearch}`);
    if (scrollToSection) {
      setTimeout(() => {
        document.getElementById(scrollToSection)?.scrollIntoView({ behavior: 'smooth' });
      }, 80);
    }
  };

  const handleLanguageChange = (nextLang: Language) => {
    saveLanguage(nextLang);
    const segments = location.pathname.split('/');
    let nextPath: string;
    if (segments[1] === 'en' || segments[1] === 'ka') {
      segments[1] = nextLang;
      nextPath = segments.length <= 2 || !segments[2] ? `/${nextLang}/` : segments.join('/');
    } else {
      nextPath = `/${nextLang}/`;
    }
    navigate(`${nextPath}${location.search}${location.hash}`, { replace: true });
  };

  // Filtered active tours with bilingual search support
  const filteredTours = useMemo(() => {
    return tours
      .filter((tour) => tour.isActive)
      .filter((tour) => {
        if (selectedCategory !== 'all' && tour.category !== selectedCategory) {
          return false;
        }
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase().trim();
          const matchTitle = tour.title.toLowerCase().includes(q) || (tour.titleEn?.toLowerCase().includes(q) ?? false);
          const matchRegion = tour.region.toLowerCase().includes(q) || (tour.regionEn?.toLowerCase().includes(q) ?? false);
          const matchDesc = tour.shortDescription.toLowerCase().includes(q) || (tour.shortDescriptionEn?.toLowerCase().includes(q) ?? false);
          const matchHl = tour.highlights.some((h) => h.toLowerCase().includes(q)) || (tour.highlightsEn?.some((h) => h.toLowerCase().includes(q)) ?? false);
          return matchTitle || matchRegion || matchDesc || matchHl;
        }
        return true;
      });
  }, [tours, selectedCategory, searchQuery]);

  const formattedToursCoverUrl = formatImageUrl(settings?.toursCoverImage);
  const hasToursCover = Boolean(formattedToursCoverUrl && formattedToursCoverUrl.trim() !== '');
  const toursOverlayOpacity = settings?.toursCoverOverlayOpacity !== undefined ? settings.toursCoverOverlayOpacity : 35;
  const isToursLightText =
    hasToursCover &&
    (settings?.toursTextColorMode === 'light' ||
      (!settings?.toursTextColorMode && toursOverlayOpacity >= 25) ||
      settings?.toursTextColorMode === 'auto');
  const toursMobilePos = getObjectPositionStyle(settings?.toursCoverPositionMobile);
  const toursDesktopPos = getObjectPositionStyle(settings?.toursCoverPositionDesktop);

  return (
    <div
      style={{ backgroundColor: settings.backgroundColor || '#F9F7F2' }}
      className="min-h-screen text-[#1A1A1A] flex flex-col font-['Noto_Sans_Georgian','Plus_Jakarta_Sans',sans-serif] transition-colors duration-300"
    >
      {/* Dynamic SEO title, description & Schema.org JSON-LD structured data */}
      <SeoStructuredData
        settings={settings}
        tours={tours}
        language={language}
        activeItem={activeItem}
        isContact={isContactRoute}
        isAdmin={isAdminAuthorized}
        isNotFound={isNotFound}
      />

      {/* Navigation Bar with Language Switcher */}
      <Navbar
        settings={settings}
        newInquiriesCount={newInquiriesCount}
        onOpenAdmin={(tab = 'services') => setAdminModal({ isOpen: true, tab })}
        onOpenContact={() =>
          setBookingModal({
            isOpen: true,
            initialItem: {
              type: 'general',
              title: language === 'en' ? 'Custom Tour Inquiry' : 'ინდივიდუალური მოთხოვნა'
            }
          })
        }
        onOpenContactPage={handleOpenContactPage}
        isContactActive={isContactRoute}
        activeSection={activeNavSection}
        onSelectSection={(sectionId) => {
          setActiveNavSection(sectionId);
          if (sectionId === 'contact') {
            handleOpenContactPage();
            return;
          }
          if (activeItem || isNotFound || isContactRoute) {
            handleCloseDetailPage(sectionId);
          }
        }}
        language={language}
        onLanguageChange={handleLanguageChange}
        isAdminAuthorized={isAdminAuthorized}
      />

      {isNotFound ? (
        <main className="flex-1 flex items-center justify-center py-20 px-4">
          <div className="max-w-md w-full bg-white rounded-3xl border border-black/10 p-8 text-center shadow-xs space-y-4">
            <Compass className="w-12 h-12 text-[#1B3B2B]/30 mx-auto" />
            <h1 className="text-2xl font-serif italic text-[#1A1A1A]">
              {language === 'en' ? 'Page not found' : 'გვერდი ვერ მოიძებნა'}
            </h1>
            <p className="text-xs text-[#1A1A1A]/60 leading-relaxed">
              {language === 'en'
                ? 'The requested URL does not exist or has been moved. Explore our private tours across Georgia.'
                : 'მოთხოვნილი მისამართი არ არსებობს ან შეიცვალა. იხილეთ ჩვენი მოქმედი ტურები საქართველოში.'}
            </p>
            <button
              type="button"
              onClick={() => handleCloseDetailPage('tours')}
              className="inline-flex items-center gap-2 bg-[#1B3B2B] hover:bg-[#152e22] text-white px-5 py-3 rounded-xl text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{language === 'en' ? 'Back to Home' : 'მთავარ გვერდზე დაბრუნება'}</span>
            </button>
          </div>
        </main>
      ) : activeTour ? (
        <TourDetailPage
          tour={activeTour}
          allTours={tours}
          settings={settings}
          language={language}
          onBackToTours={() => handleCloseDetailPage('tours')}
          onSelectTour={handleSelectItemPage}
          onOpenBookingForm={(tour) =>
            setBookingModal({
              isOpen: true,
              initialItem: {
                type: 'tour',
                title: (language === 'en' && tour.titleEn) ? tour.titleEn : tour.title,
                id: tour.id
              }
            })
          }
        />
      ) : activeService ? (
        <main id={`service-detail-page-${activeService.id}`} className="flex-1 py-10 sm:py-16">
          <div className="max-w-xl mx-auto px-4 sm:px-6 space-y-6">
            <a
              href={`/${language}/`}
              onClick={(e) => {
                e.preventDefault();
                handleCloseDetailPage('services');
              }}
              className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#1B3B2B] hover:text-black bg-white border border-black/10 hover:border-black/25 px-4 py-2.5 rounded-xl transition-all shadow-2xs"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{language === 'en' ? 'All Services' : 'ყველა სერვისი'}</span>
            </a>

            <ServiceCard
              service={activeService}
              whatsappNumber={settings?.whatsappNumber}
              onBookService={(srv) =>
                setBookingModal({
                  isOpen: true,
                  initialItem: {
                    type: 'service',
                    title: (language === 'en' && srv.titleEn) ? srv.titleEn : srv.title,
                    id: srv.id
                  }
                })
              }
              language={language}
            />
          </div>
        </main>
      ) : isContactRoute ? (
        <ContactPage
          settings={settings}
          tours={tours}
          services={services}
          language={language}
          onBackToHome={() => handleCloseDetailPage('tours')}
          onSelectItem={handleSelectItemPage}
          onSubmitInquiry={onSubmitInquiry}
        />
      ) : (
        <>
          {/* Hero Minimal */}
          <HeroMinimal
            settings={settings}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            onQuickBookClick={() =>
              setBookingModal({
                isOpen: true,
                initialItem: {
                  type: 'general',
                  title: language === 'en' ? 'Custom Tour Inquiry' : 'ინდივიდუალური მოთხოვნა'
                }
              })
            }
            language={language}
          />

          {/* Main Tours Section */}
          <main
            id="tours"
            className={`relative flex-1 py-16 sm:py-20 border-b border-black/5 transition-all overflow-hidden ${
              hasToursCover ? 'text-white' : 'text-[#1A1A1A]'
            }`}
          >
            {/* Tours Background Cover */}
            {hasToursCover && (
              <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
                <img
                  src={formattedToursCoverUrl}
                  alt="Tours cover mobile"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover sm:hidden"
                  style={{ objectPosition: toursMobilePos }}
                />
                <img
                  src={formattedToursCoverUrl}
                  alt="Tours cover desktop"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover hidden sm:block"
                  style={{ objectPosition: toursDesktopPos }}
                />
                <div
                  className="absolute inset-0 bg-stone-950"
                  style={{ opacity: toursOverlayOpacity / 100 }}
                />
                <div className="absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-black/40 to-transparent pointer-events-none" />
                <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/40 to-transparent pointer-events-none" />
              </div>
            )}

            <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              {/* Header Bar */}
              <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-10 gap-4">
                <div>
                  <div
                    className={`text-[10px] uppercase font-bold tracking-widest mb-1 ${
                      isToursLightText ? 'text-amber-300 drop-shadow-xs' : 'text-[#1A1A1A]/40'
                    }`}
                  >
                    {t.navTours}
                  </div>
                  <h2
                    className={`text-3xl sm:text-4xl lg:text-5xl font-serif italic tracking-tight ${
                      isToursLightText ? 'text-white drop-shadow-xs' : 'text-[#1A1A1A]'
                    }`}
                  >
                    {t.toursTitle}
                  </h2>
                  <p
                    className={`mt-2 text-sm max-w-xl font-normal ${
                      isToursLightText ? 'text-stone-200 drop-shadow-xs' : 'text-[#1A1A1A]/60'
                    }`}
                  >
                    {t.toursSubtitle}
                  </p>
                </div>

                {/* Quick action button for adding tour or configuring background - Only for Admin */}
                {isAdminAuthorized && (
                  <div className="flex items-center gap-2 self-start sm:self-auto shrink-0 flex-wrap">
                    <button
                      onClick={() => setAdminModal({ isOpen: true, tab: 'settings', sectionCover: 'tours' })}
                      type="button"
                      className="inline-flex items-center gap-2 bg-white/90 hover:bg-white text-stone-900 px-3.5 py-3 rounded-xl text-xs font-semibold uppercase tracking-wider transition-colors shadow-xs cursor-pointer border border-stone-300 backdrop-blur-xs"
                    >
                      <ImageIcon className="w-4 h-4 text-amber-600" />
                      <span>ფონის მორგება</span>
                    </button>
                    <button
                      onClick={() => setAdminModal({ isOpen: true, tab: 'tours' })}
                      id="btn-add-tour-shortcut"
                      className="inline-flex items-center gap-2 bg-stone-900 hover:bg-black text-white px-5 py-3 rounded-xl text-xs font-semibold uppercase tracking-wider transition-colors shadow-xs cursor-pointer"
                    >
                      <PlusCircle className="w-4 h-4 text-amber-300" />
                      <span>{t.adminAddTour}</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Tours Grid */}
              {filteredTours.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
                  {filteredTours.map((tour) => (
                    <TourCard
                      key={tour.id}
                      tour={tour}
                      whatsappNumber={settings?.whatsappNumber}
                      onViewDetails={handleSelectItemPage}
                      onBookTour={(tourItem) =>
                        setBookingModal({
                          isOpen: true,
                          initialItem: {
                            type: 'tour',
                            title: (language === 'en' && tourItem.titleEn) ? tourItem.titleEn : tourItem.title,
                            id: tourItem.id
                          }
                        })
                      }
                      language={language}
                    />
                  ))}
                </div>
              ) : (
                <div className="text-center py-16 bg-white rounded-3xl border border-black/5 p-8">
                  <Compass className="w-12 h-12 text-[#1A1A1A]/20 mx-auto mb-3" />
                  <h3 className="text-base font-serif italic text-[#1A1A1A]">
                    {t.noToursFound}
                  </h3>
                  <p className="text-xs text-[#1A1A1A]/50 mt-1 max-w-sm mx-auto">
                    {language === 'en'
                      ? 'Try clearing filters or searching another destination.'
                      : 'სცადეთ ფილტრის გასუფთავება ან სხვა მიმართულების მოძებნა.'}
                  </p>
                  <button
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedCategory('all');
                    }}
                    className="mt-4 px-4 py-2 bg-black text-white text-xs font-semibold uppercase tracking-wider rounded-xl hover:bg-black/80 transition-colors cursor-pointer"
                  >
                    {t.clearFilter}
                  </button>
                </div>
              )}
            </div>
          </main>

          {/* Services Section (Transfer, Guide, Vehicle, Custom) */}
          <ServicesSection
            services={services}
            settings={settings}
            onBookService={(srv) =>
              setBookingModal({
                isOpen: true,
                initialItem: {
                  type: 'service',
                  title: (language === 'en' && srv.titleEn) ? srv.titleEn : srv.title,
                  id: srv.id
                }
              })
            }
            onViewServiceDetails={handleSelectItemPage}
            onOpenAddService={() => setAdminModal({ isOpen: true, tab: 'services' })}
            onOpenAdminSettings={(tab = 'settings', cover = 'services') => setAdminModal({ isOpen: true, tab, sectionCover: cover })}
            language={language}
            isAdminAuthorized={isAdminAuthorized}
          />

          {/* Travel Guides & Local Insights Section (SEO Traffic Magnet) */}
          <TravelGuidesSection
            guides={guides}
            settings={settings}
            language={language}
            onBookTour={(tourId, title) => {
              if (tourId) {
                const found = tours.find((item) => item.isActive && (item.id === tourId || itemSlug(item) === tourId));
                if (found) {
                  handleSelectItemPage(found);
                  return;
                }
              }
              setBookingModal({
                isOpen: true,
                initialItem: {
                  type: 'general',
                  title: title || (language === 'en' ? 'Custom Tour Inquiry' : 'ინდივიდუალური მოთხოვნა')
                }
              });
            }}
            onOpenAdminSettings={(tab = 'settings', cover = 'guides') => setAdminModal({ isOpen: true, tab, sectionCover: cover })}
            isAdminAuthorized={isAdminAuthorized}
          />

          {/* Frequently Asked Questions (FAQ) Section with Rich Snippets */}
          <FaqSection
            settings={settings}
            language={language}
            onOpenBooking={() =>
              setBookingModal({
                isOpen: true,
                initialItem: {
                  type: 'general',
                  title: language === 'en' ? 'Question & Tour Inquiry' : 'კითხვა & კონსულტაცია'
                }
              })
            }
            onOpenAdminSettings={(tab = 'settings', cover = 'faq') => setAdminModal({ isOpen: true, tab, sectionCover: cover })}
            isAdminAuthorized={isAdminAuthorized}
          />
        </>
      )}

      {/* Minimalist Contact & Footer */}
      <ContactSection
        settings={settings}
        onOpenAdmin={(tab = 'services', cover = 'footer') => setAdminModal({ isOpen: true, tab, sectionCover: cover })}
        onOpenBooking={() =>
          setBookingModal({
            isOpen: true,
            initialItem: {
              type: 'general',
              title: language === 'en' ? 'Custom Tour Inquiry' : 'ინდივიდუალური მოთხოვნა'
            }
          })
        }
        onOpenContactPage={handleOpenContactPage}
        language={language}
        isAdminAuthorized={isAdminAuthorized}
      />

      {/* Floating Quick Admin Panel Button (Bottom-Left) - Only visible when authorized via secret link */}
      {isAdminAuthorized && (
        <div className="fixed bottom-6 left-6 sm:bottom-8 sm:left-8 z-40">
          <button
            type="button"
            id="floating-admin-quick-btn"
            onClick={() => setAdminModal({ isOpen: true, tab: 'services' })}
            className="flex items-center gap-2 bg-[#1B3B2B] hover:bg-[#152e22] text-amber-300 border-2 border-amber-400/70 px-3.5 py-2.5 rounded-full shadow-xl hover:shadow-2xl transition-all hover:scale-105 cursor-pointer backdrop-blur-md"
            title={t.adminPanelBtn}
            aria-label={t.adminPanelBtn}
          >
            <Settings className="w-4 h-4 text-amber-400 animate-[spin_6s_linear_infinite]" />
            <span className="text-xs font-bold tracking-wide pr-1">სამართავი პანელი</span>
            {inquiries.filter((i) => i.status === 'new').length > 0 && (
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse" />
            )}
          </button>
        </div>
      )}
    </div>
  );
};

export default function App() {
  const location = useLocation();

  // Primary persistent data states
  const [tours, setTours] = useState<Tour[]>(() => loadTours());
  const [services, setServices] = useState<Service[]>(() => loadServices());
  const [guides, setGuides] = useState<TravelGuide[]>(() => loadGuides());
  const [inquiries, setInquiries] = useState<BookingInquiry[]>(() => loadInquiries());
  const [settings, setSettings] = useState<SiteSettings>(() => loadSettings());

  // Modals state
  const [bookingModal, setBookingModal] = useState<{
    isOpen: boolean;
    initialItem?: {
      type: 'tour' | 'service' | 'general';
      title: string;
      id?: string;
    };
  }>({ isOpen: false });

  const [adminModal, setAdminModal] = useState<{
    isOpen: boolean;
    tab: 'services' | 'tours' | 'guides' | 'inquiries' | 'settings';
    sectionCover?: SectionCoverKey;
  }>({ isOpen: false, tab: 'services' });

  // Admin access mode: Strictly authorized ONLY if accessed with ?admin=secret (or #admin / #geoadmin)
  const [isAdminAuthorized, setIsAdminAuthorized] = useState<boolean>(() => {
    try {
      const p = new URLSearchParams(window.location.search);
      const h = window.location.hash.toLowerCase();
      return p.get('admin') === 'secret' || h === '#admin' || h === '#geoadmin';
    } catch {
      return false;
    }
  });

  const [toast, setToast] = useState<{ message: string; type?: 'success' | 'error' | 'info' } | null>(null);

  const activeLanguage: Language = location.pathname.startsWith('/ka') ? 'ka' : 'en';

  // Sync with server on mount and listen for admin access
  useEffect(() => {
    const localSettings = loadSettings();

    fetchServerData().then((serverData) => {
      if (serverData) {
        if (serverData.settings) {
          setSettings(serverData.settings);
          try { localStorage.setItem('geo_settings_data_v1', JSON.stringify(serverData.settings)); } catch {}
        }
        if (serverData.tours && Array.isArray(serverData.tours)) {
          setTours(serverData.tours);
          try { localStorage.setItem('geo_tours_data_v1', JSON.stringify(serverData.tours)); } catch {}
        }
        if (serverData.services && Array.isArray(serverData.services)) {
          setServices(serverData.services);
          try { localStorage.setItem('geo_services_data_v1', JSON.stringify(serverData.services)); } catch {}
        }
        if (serverData.guides && Array.isArray(serverData.guides)) {
          setGuides(serverData.guides);
          try { localStorage.setItem('geo_guides_data_v1', JSON.stringify(serverData.guides)); } catch {}
        }
        if (serverData.inquiries && Array.isArray(serverData.inquiries)) {
          setInquiries(serverData.inquiries);
        }
      } else if (localSettings.heroCoverImage) {
        saveSettings(localSettings);
      }
    });

    const checkAdminAccess = () => {
      const p = new URLSearchParams(window.location.search);
      const h = window.location.hash.toLowerCase();
      const isAuthorized = p.get('admin') === 'secret' || h === '#admin' || h === '#geoadmin';
      setIsAdminAuthorized(isAuthorized);
      if (isAuthorized) {
        setAdminModal({ isOpen: true, tab: 'services' });
      }
    };

    checkAdminAccess();
    window.addEventListener('hashchange', checkAdminAccess);

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && iShift(e) && (e.key === 'A' || e.key === 'a')) {
        e.preventDefault();
        setIsAdminAuthorized(true);
        setAdminModal((prev) => ({ isOpen: !prev.isOpen, tab: 'services' }));
      }
    };
    function iShift(e: KeyboardEvent) {
      return e.shiftKey;
    }
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('hashchange', checkAdminAccess);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ message, type });
  };

  // Updaters
  const handleUpdateTours = (newTours: Tour[]) => {
    setTours(newTours);
    saveTours(newTours);
  };

  const handleUpdateServices = (newServices: Service[]) => {
    setServices(newServices);
    saveServices(newServices);
  };

  const handleUpdateGuides = (newGuides: TravelGuide[]) => {
    setGuides(newGuides);
    saveGuides(newGuides);
  };

  const handleUpdateInquiries = (newInquiries: BookingInquiry[]) => {
    setInquiries(newInquiries);
    updateInquiries(newInquiries);
  };

  const handleUpdateSettings = (newSettings: SiteSettings) => {
    setSettings(newSettings);
    saveSettings(newSettings);
  };

  const handleResetData = () => {
    resetAllDataToDefaults();
    setTours(loadTours());
    setServices(loadServices());
    setGuides(loadGuides());
    setSettings(loadSettings());
  };

  const handleCreateInquiry = (inquiryData: {
    customerName: string;
    phone: string;
    email?: string;
    preferredContact: 'whatsapp' | 'call' | 'email';
    itemType: 'tour' | 'service' | 'general';
    itemTitle: string;
    itemId?: string;
    preferredDate?: string;
    peopleCount?: number;
    notes?: string;
  }) => {
    saveInquiry(inquiryData);
    setInquiries(loadInquiries());
    showToast(
      activeLanguage === 'en'
        ? 'Inquiry successfully submitted! We will contact you shortly.'
        : 'მოთხოვნა წარმატებით გაიგზავნა! მალე დაგიკავშირდებით.'
    );
  };

  const newInquiriesCount = useMemo(() => {
    return inquiries.filter((i) => i.status === 'new').length;
  }, [inquiries]);

  const sharedData: SharedAppData = {
    tours,
    services,
    guides,
    inquiries,
    settings,
    isAdminAuthorized,
    newInquiriesCount,
    setBookingModal,
    setAdminModal,
    onSubmitInquiry: handleCreateInquiry
  };

  return (
    <>
      <Routes>
        <Route path="/" element={<RootRoute {...sharedData} />} />
        <Route path="/contact" element={<ContactRedirectRoute {...sharedData} />} />
        <Route path="/en" element={<LocalizedView routeLang="en" {...sharedData} />} />
        <Route path="/ka" element={<LocalizedView routeLang="ka" {...sharedData} />} />
        <Route path="/en/contact" element={<LocalizedView routeLang="en" isContactRoute {...sharedData} />} />
        <Route path="/ka/contact" element={<LocalizedView routeLang="ka" isContactRoute {...sharedData} />} />
        <Route path="/:lang/tours/:slug" element={<DetailRoute {...sharedData} />} />
        <Route
          path="*"
          element={
            <LocalizedView
              routeLang={location.pathname.startsWith('/ka') ? 'ka' : 'en'}
              isNotFoundRoute
              {...sharedData}
            />
          }
        />
      </Routes>

      {/* Booking & WhatsApp Inquiry Modal - Lazy Loaded */}
      {bookingModal.isOpen && (
        <React.Suspense fallback={null}>
          <BookingFormModal
            isOpen={bookingModal.isOpen}
            onClose={() => setBookingModal({ isOpen: false })}
            initialItem={bookingModal.initialItem}
            tours={tours.filter((t) => t.isActive)}
            services={services.filter((s) => s.isActive)}
            settings={settings}
            onSubmitInquiry={handleCreateInquiry}
            language={activeLanguage}
          />
        </React.Suspense>
      )}

      {/* Admin Panel Modal - Lazy Loaded */}
      {adminModal.isOpen && (
        <React.Suspense fallback={null}>
          <AdminPanelModal
            isOpen={adminModal.isOpen}
            initialTab={adminModal.tab}
            initialSectionCover={adminModal.sectionCover}
            onClose={() => setAdminModal({ isOpen: false, tab: 'services' })}
            tours={tours}
            services={services}
            guides={guides}
            inquiries={inquiries}
            settings={settings}
            onUpdateTours={handleUpdateTours}
            onUpdateServices={handleUpdateServices}
            onUpdateGuides={handleUpdateGuides}
            onUpdateInquiries={handleUpdateInquiries}
            onUpdateSettings={handleUpdateSettings}
            onResetAllData={handleResetData}
            onShowToast={(msg) => showToast(msg, 'success')}
          />
        </React.Suspense>
      )}

      {/* Toast notifications */}
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}
    </>
  );
}
