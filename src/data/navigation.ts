import { PAGE_META, SITE } from './site';

export interface NavItem {
  readonly label: string;
  readonly href: string;
  readonly number: string;
}

export interface SecondaryNavItem {
  readonly label: string;
  readonly href: string;
}

export type MessengerId = 'telegram' | 'whatsapp' | 'max';

export interface MessengerLink {
  readonly id: MessengerId;
  readonly label: string;
  readonly shortLabel: string;
  readonly href: string;
}

export type SocialChannelId = 'phone' | 'email' | 'telegram' | 'whatsapp' | 'max';

export interface SocialLinkItem {
  readonly id: SocialChannelId;
  readonly href: string;
  readonly ariaLabel: string;
  readonly title?: string;
  readonly external?: boolean;
}

export interface CompanySocialLinksConfig {
  readonly phoneHref: string;
  readonly emailHref: string;
  readonly telegramHref: string;
  readonly whatsappHref: string;
  readonly maxHref: string;
}

export interface ScheduleRow {
  readonly days: string;
  readonly hours: string;
}

export interface LegalLink {
  readonly label: string;
  readonly href: string;
}

export interface CompanyContacts {
  readonly brandName: string;
  readonly phoneDisplay: string;
  readonly phoneHref: string;
  readonly email: string;
  readonly emailHref: string;
  readonly address: string;
  readonly requisites: string;
  readonly schedule: readonly ScheduleRow[];
  readonly scheduleNote: string;
  readonly mapEmbedUrl: string;
  readonly mapExternalUrl: string;
  readonly messengers: readonly MessengerLink[];
  readonly socialLinks: CompanySocialLinksConfig;
}

export interface SiteConfig extends CompanyContacts {
  readonly brandSubtitle: string;
  readonly regionMeta: string;
  readonly defaultTitle: string;
  readonly defaultDescription: string;
  readonly legalLinks: readonly LegalLink[];
}

export type PageSwitchId = 'hub' | 'repair' | 'landscaping';

export interface PageSwitchItem {
  readonly id: PageSwitchId;
  readonly label: string;
  readonly shortLabel: string;
  readonly href: string;
  readonly description: string;
}

export interface HubDirectionCard {
  readonly id: 'remont' | 'blagoustrojstvo';
  readonly href: string;
  readonly eyebrow: string;
  readonly titlePrefix: string;
  readonly titleAccent: string;
  readonly works: readonly string[];
  readonly actionLabel: string;
  readonly imagePath: string;
  readonly imageAlt: string;
}

export interface HubConfig {
  readonly title: string;
  readonly description: string;
  readonly subtitle: string;
  readonly phoneDisplay: string;
  readonly phoneHref: string;
  readonly email: string;
  readonly emailHref: string;
  readonly address: string;
  readonly keyFact: string;
  readonly requisites: string;
  readonly privacyLink: LegalLink;
  readonly messengers: readonly MessengerLink[];
  readonly cards: readonly HubDirectionCard[];
}

export const DIRECTION_PAGES: readonly PageSwitchItem[] = [
  {
    id: 'hub',
    label: 'Главная',
    shortLabel: 'Главная',
    href: '/',
    description: 'Выбор направления компании МОНОЛИТ',
  },
  {
    id: 'repair',
    label: 'Ремонт квартир',
    shortLabel: 'Ремонт',
    href: '/remont/',
    description: 'Дизайн-проекты и комплексный ремонт квартир под ключ',
  },
  {
    id: 'landscaping',
    label: 'Благоустройство',
    shortLabel: 'Благоустройство',
    href: '/blagoustrojstvo/',
    description: 'Асфальтирование, брусчатка, отмостка и дренаж участков',
  },
] as const;

export const MAIN_NAV_ITEMS: readonly NavItem[] = [
  { label: 'Услуги', href: '/remont/#services', number: '01' },
  { label: 'Наши работы', href: '/remont/#portfolio', number: '02' },
  { label: 'Отзывы', href: '/remont/#reviews', number: '03' },
  { label: 'О компании', href: '/remont/#about', number: '04' },
] as const;

export const SECONDARY_NAV_ITEMS: readonly SecondaryNavItem[] = [
  { label: 'Цены и услуги', href: '/remont/#services' },
  { label: 'Портфолио объектов', href: '/remont/#portfolio' },
  { label: 'Заявка на расчёт', href: '/remont/#contact-form' },
  { label: 'Частые вопросы', href: '/remont/#faq' },
  { label: 'Обсудить проект', href: '/remont/#contact-form' },
] as const;

export const COMPANY_SOCIAL_LINKS: CompanySocialLinksConfig = {
  phoneHref: SITE.phoneHref,
  emailHref: SITE.emailHref,
  telegramHref: SITE.messengers.telegramHref,
  whatsappHref: SITE.messengers.whatsappHref,
  maxHref: SITE.messengers.maxHref,
} as const;

export const MESSENGER_LINKS: readonly MessengerLink[] = [
  {
    id: 'max',
    label: 'Написать в Max',
    shortLabel: 'Max',
    href: COMPANY_SOCIAL_LINKS.maxHref,
  },
  {
    id: 'whatsapp',
    label: 'Написать в WhatsApp',
    shortLabel: 'WhatsApp',
    href: COMPANY_SOCIAL_LINKS.whatsappHref,
  },
  {
    id: 'telegram',
    label: 'Написать в Telegram',
    shortLabel: 'Telegram',
    href: COMPANY_SOCIAL_LINKS.telegramHref,
  },
] as const;

export const COMPANY_CONTACTS: CompanyContacts = {
  brandName: SITE.name,
  phoneDisplay: SITE.phoneDisplay,
  phoneHref: SITE.phoneHref,
  email: SITE.email,
  emailHref: SITE.emailHref,
  address: SITE.address,
  requisites: SITE.requisites,
  schedule: SITE.schedule,
  scheduleNote: SITE.scheduleNote,
  mapEmbedUrl: SITE.mapEmbedUrl,
  mapExternalUrl: SITE.mapExternalUrl,
  messengers: MESSENGER_LINKS,
  socialLinks: COMPANY_SOCIAL_LINKS,
} as const;

export const HUB_CONFIG: HubConfig = {
  title: PAGE_META.home.title,
  description: PAGE_META.home.description,
  subtitle: 'Тюмень · С 2020 года',
  phoneDisplay: COMPANY_CONTACTS.phoneDisplay,
  phoneHref: COMPANY_CONTACTS.phoneHref,
  email: COMPANY_CONTACTS.email,
  emailHref: COMPANY_CONTACTS.emailHref,
  address: COMPANY_CONTACTS.address,
  keyFact: 'Более 450 успешно сданных объектов',
  requisites: COMPANY_CONTACTS.requisites,
  privacyLink: {
    label: 'Политика обработки ПД',
    href: PAGE_META.privacy.path,
  },
  messengers: COMPANY_CONTACTS.messengers,
  cards: [
    {
      id: 'blagoustrojstvo',
      href: '/blagoustrojstvo/',
      eyebrow: 'Территория',
      titlePrefix: 'Комплексное благоустройство ',
      titleAccent: 'частных и\u00A0коммерческих территорий',
      works: [
        'Асфальтирование',
        'Укладка брусчатки и тротуарной плитки',
        'Установка бордюров',
        'Водоотведение и дренаж',
        'Устройство отмосток',
      ],
      actionLabel: 'Перейти к благоустройству',
      imagePath: 'hub/landscaping-card',
      imageAlt:
        'Благоустроенный загородный участок с брусчаткой, отмосткой и газоном в Тюмени',
    },
    {
      id: 'remont',
      href: '/remont/',
      eyebrow: 'Интерьеры',
      titlePrefix: 'Ремонт жилых и\u00A0коммерческих помещений ',
      titleAccent: 'под\u00A0ключ',
      works: [
        'Разработка дизайн-проекта',
        'Монтаж инженерных систем',
        'Черновые и чистовые работы',
        'Финальное оснащение объекта',
      ],
      actionLabel: 'Перейти к ремонту',
      imagePath: 'hub/remont-card-2',
      imageAlt:
        'Тёплая гостиная со столовой зоной, диваном и подвесными светильниками после ремонта под ключ',
    },
  ],
} as const;

export const SITE_CONFIG: SiteConfig = {
  ...COMPANY_CONTACTS,
  brandSubtitle: 'Дизайн и ремонт под ключ',
  regionMeta: 'Тюмень · Сезон 2026',
  defaultTitle: PAGE_META.repair.title,
  defaultDescription: PAGE_META.repair.description,
  legalLinks: [
    { label: 'Политика конфиденциальности', href: PAGE_META.privacy.path },
    { label: 'Согласие на обработку ПД', href: PAGE_META.personalData.path },
  ],
} as const;
