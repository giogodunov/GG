import React, { useState } from 'react';
import {
  ArrowLeft,
  Phone,
  Mail,
  MapPin,
  Clock,
  MessageCircle,
  Send,
  CheckCircle2,
  User,
  Calendar,
  Users
} from 'lucide-react';
import { SiteSettings, Language, Tour, Service } from '../types';
import { translations } from '../utils/translations';
import { itemSlug } from '../data/slugs';

interface ContactPageProps {
  settings: SiteSettings;
  tours: Tour[];
  services: Service[];
  language: Language;
  onBackToHome: () => void;
  onSelectItem: (item: Tour | Service) => void;
  onSubmitInquiry: (inquiry: {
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

export const ContactPage: React.FC<ContactPageProps> = ({
  settings,
  tours,
  services,
  language,
  onBackToHome,
  onSelectItem,
  onSubmitInquiry
}) => {
  const isEn = language === 'en';
  const t = translations[language];

  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [preferredContact, setPreferredContact] = useState<'whatsapp' | 'call' | 'email'>('whatsapp');
  const [subject, setSubject] = useState('');
  const [preferredDate, setPreferredDate] = useState('');
  const [peopleCount, setPeopleCount] = useState<number>(2);
  const [notes, setNotes] = useState('');
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const cleanWhatsApp = (settings?.whatsappNumber || '+995595017390').replace(/[^0-9]/g, '');
  const whatsAppMsg = isEn
    ? 'Hello! I am contacting you from your website contact page regarding tours and transfers in Georgia.'
    : 'გამარჯობა! გიკავშირდებით საიტის კონტაქტის გვერდიდან ტურებთან და ტრანსფერებთან დაკავშირებით.';
  const directWhatsAppUrl = `https://wa.me/${cleanWhatsApp}?text=${encodeURIComponent(whatsAppMsg)}`;

  const displayPhone = settings?.displayPhone || settings?.phone || '+995 595 01 73 90';
  const telHref = `tel:${displayPhone.replace(/[^0-9+]/g, '')}`;
  const officialEmail =
    settings?.email && settings.email !== 'info@ingeorgiatours.ge'
      ? settings.email
      : 'info.ingeorgiatours@gmail.com';

  const addressText = isEn
    ? settings?.locationEn &&
      settings.locationEn !== 'Tbilisi, Georgia' &&
      settings.locationEn !== 'Kutaisi, Georgia'
      ? settings.locationEn
      : '137 Baratashvili Street, Kutaisi, 4600, Georgia'
    : settings?.location &&
        settings.location !== 'თბილისი, საქართველო' &&
        settings.location !== 'ქუთაისი, საქართველო'
      ? settings.location
      : 'ბარათაშვილის ქ. 137, ქუთაისი 4600, საქართველო';

  const workHoursText = isEn
    ? settings?.workHoursEn || settings?.workHours || settings?.workingHours || 'Everyday: 09:00 - 21:00 (GMT+4)'
    : settings?.workHours || settings?.workingHours || 'ყოველდღე: 09:00 - 21:00';

  const googleUrl = settings?.googleBusinessUrl || 'https://share.google/ljHaCKoL7bDPdtIg3';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim()) {
      setErrorMsg(t.formValidationName);
      return;
    }
    if (!phone.trim()) {
      setErrorMsg(t.formValidationPhone);
      return;
    }

    onSubmitInquiry({
      customerName: customerName.trim(),
      phone: phone.trim(),
      email: email.trim() || undefined,
      preferredContact,
      itemType: 'general',
      itemTitle: subject.trim() || (isEn ? 'Contact Page Inquiry' : 'კონტაქტის გვერდიდან შეტყობინება'),
      preferredDate: preferredDate || undefined,
      peopleCount: Number(peopleCount) || 1,
      notes: notes.trim() || undefined
    });

    setIsSubmitted(true);
    setCustomerName('');
    setPhone('');
    setEmail('');
    setSubject('');
    setPreferredDate('');
    setNotes('');
  };

  const popularLinks = [...tours.filter((x) => x.isActive).slice(0, 3), ...services.filter((x) => x.isActive).slice(0, 1)];

  return (
    <main id="contact-page" className="flex-1 py-10 sm:py-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Top Breadcrumb */}
        <div>
          <a
            href={`/${language}/`}
            onClick={(e) => {
              e.preventDefault();
              onBackToHome();
            }}
            id="btn-contact-back-home"
            className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#1B3B2B] hover:text-black bg-white border border-black/10 hover:border-black/25 px-4 py-2.5 rounded-xl transition-all shadow-2xs"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isEn ? 'Back to Home' : 'მთავარ გვერდზე დაბრუნება'}</span>
          </a>
        </div>

        {/* Hero Heading */}
        <header className="max-w-3xl space-y-3">
          <div className="text-[10px] uppercase font-bold tracking-widest text-[#1B3B2B]/70">
            {t.contactBadge}
          </div>
          <h1 className="text-3xl sm:text-5xl font-serif italic text-[#1A1A1A] tracking-tight leading-tight">
            {isEn ? 'Contact InGeorgiaTours' : 'დაგვიკავშირდით — InGeorgiaTours'}
          </h1>
          <p className="text-sm sm:text-base text-[#1A1A1A]/70 leading-relaxed">
            {isEn
              ? 'Plan your tailor-made private tour across Georgia or book a reliable 24/7 airport transfer in Kutaisi, Tbilisi, or Batumi. Reach us directly by phone, WhatsApp, email, or the inquiry form below.'
              : 'დაგეგმეთ ინდივიდუალური ტური საქართველოში ან დაჯავშნეთ 24/7 აეროპორტის ტრანსფერი ქუთაისში, თბილისსა და ბათუმში. დაგვიკავშირდით ტელეფონით, WhatsApp-ით, ელ-ფოსტით ან ქვემოთ მოცემული ფორმით.'}
          </p>
        </header>

        {/* Main 2-Column Contact Details & Form */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Official Contact Channels */}
          <section aria-label={t.footerContact} className="lg:col-span-5 space-y-4">
            <div className="bg-white rounded-3xl border border-black/5 p-6 sm:p-8 shadow-2xs space-y-6">
              <h2 className="text-xl font-serif italic text-[#1A1A1A]">
                {isEn ? 'Official Contact Details' : 'საკონტაქტო ინფორმაცია'}
              </h2>

              <ul className="space-y-5 text-sm text-[#1A1A1A]/85">
                <li>
                  <a href={telHref} className="flex items-start gap-3.5 group">
                    <div className="w-10 h-10 rounded-2xl bg-[#F9F7F2] border border-black/5 flex items-center justify-center shrink-0 group-hover:bg-[#1B3B2B] group-hover:text-white transition-colors">
                      <Phone className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-[10px] uppercase font-bold tracking-wider text-[#1A1A1A]/45">
                        {isEn ? 'Phone' : 'ტელეფონი'}
                      </div>
                      <div className="font-semibold group-hover:text-[#1B3B2B]">{displayPhone}</div>
                    </div>
                  </a>
                </li>

                <li>
                  <a
                    href={directWhatsAppUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-start gap-3.5 group"
                  >
                    <div className="w-10 h-10 rounded-2xl bg-[#25D366]/10 border border-[#25D366]/20 flex items-center justify-center shrink-0 text-[#128C7E] group-hover:bg-[#25D366] group-hover:text-white transition-colors">
                      <MessageCircle className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-[10px] uppercase font-bold tracking-wider text-[#1A1A1A]/45">
                        WhatsApp
                      </div>
                      <div className="font-semibold group-hover:text-[#128C7E]">{displayPhone}</div>
                      <div className="text-xs text-[#1A1A1A]/55">
                        {isEn ? 'Fast replies in English, Georgian & Russian' : 'სწრაფი პასუხი ქართულ, ინგლისურ და რუსულ ენებზე'}
                      </div>
                    </div>
                  </a>
                </li>

                <li>
                  <a href={`mailto:${officialEmail}`} className="flex items-start gap-3.5 group">
                    <div className="w-10 h-10 rounded-2xl bg-[#F9F7F2] border border-black/5 flex items-center justify-center shrink-0 group-hover:bg-[#1B3B2B] group-hover:text-white transition-colors">
                      <Mail className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-[10px] uppercase font-bold tracking-wider text-[#1A1A1A]/45">
                        Email
                      </div>
                      <div className="font-semibold group-hover:text-[#1B3B2B]">{officialEmail}</div>
                    </div>
                  </a>
                </li>

                <li className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-2xl bg-[#F9F7F2] border border-black/5 flex items-center justify-center shrink-0">
                    <MapPin className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-[10px] uppercase font-bold tracking-wider text-[#1A1A1A]/45">
                      {isEn ? 'Office Address' : 'მისამართი'}
                    </div>
                    <div className="font-medium">{addressText}</div>
                  </div>
                </li>

                <li className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-2xl bg-[#F9F7F2] border border-black/5 flex items-center justify-center shrink-0">
                    <Clock className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-[10px] uppercase font-bold tracking-wider text-[#1A1A1A]/45">
                      {t.footerHours}
                    </div>
                    <div className="font-medium">{workHoursText}</div>
                    <div className="text-xs text-[#1A1A1A]/55">{t.footerResponseTime}</div>
                  </div>
                </li>
              </ul>

              <div className="pt-4 border-t border-black/5 flex flex-wrap gap-2.5">
                <a
                  href={directWhatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-2 bg-[#25D366] hover:opacity-90 text-white py-3 px-4 rounded-xl text-xs font-bold uppercase tracking-wider transition-opacity"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>{isEn ? 'Chat on WhatsApp' : 'WhatsApp ჩატი'}</span>
                </a>
                <a
                  href={googleUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 bg-[#F9F7F2] hover:bg-stone-100 border border-black/10 text-[#1A1A1A] py-3 px-4 rounded-xl text-xs font-semibold transition-colors"
                >
                  <span className="text-amber-500">★★★★★</span>
                  <span>{isEn ? 'Google Reviews' : 'Google შეფასებები'}</span>
                </a>
              </div>
            </div>
          </section>

          {/* Right: Direct Inquiry Form */}
          <section aria-label={t.formModalTitle} className="lg:col-span-7">
            <div className="bg-white rounded-3xl border border-black/5 p-6 sm:p-8 shadow-2xs">
              {isSubmitted ? (
                <div className="py-12 text-center space-y-4">
                  <CheckCircle2 className="w-14 h-14 text-[#25D366] mx-auto" />
                  <h2 className="text-2xl font-serif italic text-[#1A1A1A]">{t.formSuccessTitle}</h2>
                  <p className="text-xs sm:text-sm text-[#1A1A1A]/65 max-w-md mx-auto leading-relaxed">
                    {t.formSuccessSubtitle}
                  </p>
                  <button
                    type="button"
                    onClick={() => setIsSubmitted(false)}
                    className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#1B3B2B] text-white text-xs font-semibold uppercase tracking-wider cursor-pointer hover:bg-[#152e22] transition-colors"
                  >
                    {isEn ? 'Send Another Message' : 'ახალი შეტყობინების გაგზავნა'}
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4 text-xs text-[#1A1A1A]">
                  <div>
                    <div className="text-[10px] uppercase font-bold tracking-widest text-[#1A1A1A]/45 mb-1">
                      {t.formModalBadge}
                    </div>
                    <h2 className="text-2xl font-serif italic text-[#1A1A1A]">
                      {isEn ? 'Send Us a Direct Message' : 'მოგვწერეთ შეტყობინება'}
                    </h2>
                  </div>

                  {errorMsg && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
                      {errorMsg}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="block text-[11px] font-medium text-[#1A1A1A] mb-1">
                        {t.formFullName} <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <User className="w-3.5 h-3.5 text-[#1A1A1A]/30 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          required
                          value={customerName}
                          onChange={(e) => {
                            setCustomerName(e.target.value);
                            setErrorMsg('');
                          }}
                          placeholder={isEn ? 'Name Surname' : 'სახელი გვარი'}
                          className="w-full pl-9 pr-3 py-2.5 bg-[#F9F7F2] border border-black/5 rounded-xl text-xs text-[#1A1A1A] focus:outline-none focus:ring-1 ring-black/15"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-[#1A1A1A] mb-1">
                        {t.formPhone} <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <Phone className="w-3.5 h-3.5 text-[#1A1A1A]/30 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="tel"
                          required
                          value={phone}
                          onChange={(e) => {
                            setPhone(e.target.value);
                            setErrorMsg('');
                          }}
                          placeholder="+995 5xx xx xx xx"
                          className="w-full pl-9 pr-3 py-2.5 bg-[#F9F7F2] border border-black/5 rounded-xl text-xs text-[#1A1A1A] focus:outline-none focus:ring-1 ring-black/15"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] text-[#1A1A1A]/65 mb-1">{t.formTopicSubject}</label>
                    <input
                      type="text"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder={
                        isEn
                          ? 'e.g. Kutaisi Airport transfer or Kazbegi private tour'
                          : 'მაგ: ქუთაისის აეროპორტის ტრანსფერი ან ყაზბეგის ტური'
                      }
                      className="w-full px-3.5 py-2.5 bg-[#F9F7F2] border border-black/5 rounded-xl text-xs text-[#1A1A1A] focus:outline-none focus:ring-1 ring-black/15"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-[#1A1A1A]/65 mb-1">{t.formDesiredDate}</label>
                      <div className="relative">
                        <Calendar className="w-3.5 h-3.5 text-[#1A1A1A]/30 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="date"
                          value={preferredDate}
                          onChange={(e) => setPreferredDate(e.target.value)}
                          className="w-full pl-9 pr-3 py-2.5 bg-[#F9F7F2] border border-black/5 rounded-xl text-xs text-[#1A1A1A] focus:outline-none focus:ring-1 ring-black/15"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] text-[#1A1A1A]/65 mb-1">{t.formTravelersCount}</label>
                      <div className="relative">
                        <Users className="w-3.5 h-3.5 text-[#1A1A1A]/30 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="number"
                          min="1"
                          max="50"
                          value={peopleCount}
                          onChange={(e) => setPeopleCount(parseInt(e.target.value, 10) || 1)}
                          className="w-full pl-9 pr-3 py-2.5 bg-[#F9F7F2] border border-black/5 rounded-xl text-xs text-[#1A1A1A] focus:outline-none focus:ring-1 ring-black/15"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-[#1A1A1A]/60 mb-1.5">
                      {t.formPreferredContact}
                    </label>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setPreferredContact('whatsapp')}
                        className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border text-xs font-medium transition-all cursor-pointer ${
                          preferredContact === 'whatsapp'
                            ? 'bg-[#25D366] text-white border-[#25D366]'
                            : 'bg-black/5 border-black/5 text-[#1A1A1A]'
                        }`}
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>WhatsApp</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreferredContact('call')}
                        className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border text-xs font-medium transition-all cursor-pointer ${
                          preferredContact === 'call'
                            ? 'bg-black text-white border-black'
                            : 'bg-black/5 border-black/5 text-[#1A1A1A]'
                        }`}
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>{t.formOptionPhoneCall}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreferredContact('email')}
                        className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border text-xs font-medium transition-all cursor-pointer ${
                          preferredContact === 'email'
                            ? 'bg-black text-white border-black'
                            : 'bg-black/5 border-black/5 text-[#1A1A1A]'
                        }`}
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>Email</span>
                      </button>
                    </div>
                  </div>

                  {preferredContact === 'email' && (
                    <div>
                      <label className="block text-[11px] font-medium text-[#1A1A1A] mb-1">
                        Email <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="name@example.com"
                        className="w-full px-3.5 py-2.5 bg-[#F9F7F2] border border-black/5 rounded-xl text-xs text-[#1A1A1A] focus:outline-none focus:ring-1 ring-black/15"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-[11px] text-[#1A1A1A]/65 mb-1">{t.formWishesNotes}</label>
                    <textarea
                      rows={4}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder={t.formWishesPlaceholder}
                      className="w-full px-3.5 py-2.5 bg-[#F9F7F2] border border-black/5 rounded-xl text-xs text-[#1A1A1A] focus:outline-none focus:ring-1 ring-black/15 resize-none"
                    />
                  </div>

                  <button
                    type="submit"
                    id="btn-submit-contact-page-form"
                    className="w-full flex items-center justify-center gap-2 bg-[#1B3B2B] hover:bg-[#152e22] text-white py-3.5 px-4 rounded-xl text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    <span>{t.formSubmitBtn}</span>
                  </button>
                </form>
              )}
            </div>
          </section>
        </div>

        {/* Popular Tours & Transfers Links */}
        {popularLinks.length > 0 && (
          <section className="pt-2">
            <h2 className="text-xl sm:text-2xl font-serif italic text-[#1A1A1A] mb-4">
              {isEn ? 'Popular Georgia Tours & Transfers' : 'პოპულარული ტურები და ტრანსფერები'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {popularLinks.map((item) => {
                const itemTitle = isEn && item.titleEn ? item.titleEn : item.title;
                const itemPrice = isEn && item.priceInfoEn ? item.priceInfoEn : item.priceInfo;
                const href = `/${language}/tours/${itemSlug(item)}`;
                return (
                  <a
                    key={item.id}
                    href={href}
                    onClick={(e) => {
                      e.preventDefault();
                      onSelectItem(item);
                    }}
                    className="group bg-white rounded-2xl border border-black/5 hover:border-black/20 p-3.5 flex items-center gap-3 transition-all shadow-2xs"
                  >
                    {item.imageUrl && (
                      <img
                        src={item.imageUrl}
                        alt={itemTitle}
                        referrerPolicy="no-referrer"
                        className="w-14 h-14 rounded-xl object-cover shrink-0"
                        loading="lazy"
                      />
                    )}
                    <div className="min-w-0">
                      <h3 className="text-xs font-serif italic text-[#1A1A1A] group-hover:text-[#1B3B2B] line-clamp-2">
                        {itemTitle}
                      </h3>
                      <p className="text-[11px] text-[#1A1A1A]/60 mt-0.5">{itemPrice}</p>
                    </div>
                  </a>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </main>
  );
};
