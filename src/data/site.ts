/**
 * Единый источник контактов и SEO-полей компании «МОНОЛИТ».
 *
 * `SITE_URL` — боевой HTTPS-домен для canonical, Open Graph, JSON-LD и sitemap.
 */
export const SITE_URL = 'https://monolit-tyumen.ru';

export interface SiteGeo {
  readonly latitude: number;
  readonly longitude: number;
}

export interface SitePostalAddress {
  readonly streetAddress: string;
  readonly addressLocality: string;
  readonly addressRegion: string;
  readonly addressCountry: string;
}

export interface SiteScheduleRow {
  readonly days: string;
  readonly hours: string;
}

export interface SiteOpeningHours {
  readonly dayOfWeek: readonly string[];
  readonly opens: string;
  readonly closes: string;
}

export interface SiteOgImage {
  readonly path: string;
  readonly width: number;
  readonly height: number;
  readonly alt: string;
  readonly type: 'image/jpeg';
}

export interface SitePageMeta {
  readonly title: string;
  readonly description: string;
  readonly path: string;
}

const GEO: SiteGeo = {
  latitude: 57.122166,
  longitude: 65.548027,
} as const;

const MAP_POINT = `${GEO.longitude},${GEO.latitude}`;

export const SITE = {
  name: 'МОНОЛИТ',
  legalName: 'ИП Ерамасов В.Н.',
  url: SITE_URL,
  locale: 'ru_RU',
  language: 'ru',
  phoneDisplay: '8 (919) 950-77-22',
  phoneHref: 'tel:+79199507722',
  telephone: '+79199507722',
  email: 'monolittmn@mail.ru',
  emailHref: 'mailto:monolittmn@mail.ru',
  address: 'г. Тюмень, ул. Депутатская, 129',
  postalAddress: {
    streetAddress: 'ул. Депутатская, 129',
    addressLocality: 'Тюмень',
    addressRegion: 'Тюменская область',
    addressCountry: 'RU',
  } satisfies SitePostalAddress,
  geo: GEO,
  requisites: 'ИП Ерамасов В.Н. · ИНН 723011554086 · ОГРНИП 323723200019722',
  schedule: [
    { days: 'Пн — Пт', hours: '08:00 — 20:00' },
    { days: 'Суббота', hours: '09:00 — 18:00' },
    { days: 'Воскресенье', hours: 'Выезд по записи' },
  ] as const satisfies readonly SiteScheduleRow[],
  scheduleNote: 'Пн — Пт: 08:00 — 20:00 · Сб: 09:00 — 18:00',
  openingHoursSpecification: [
    {
      dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
      opens: '08:00',
      closes: '20:00',
    },
    {
      dayOfWeek: ['Saturday'],
      opens: '09:00',
      closes: '18:00',
    },
  ] as const satisfies readonly SiteOpeningHours[],
  /**
   * Нижняя опубликованная ставка среди направлений:
   * комплексное благоустройство — от 350 ₽/м².
   */
  priceRange: 'от 350 ₽/м²',
  ogImage: {
    path: '/og-image.jpg',
    width: 1200,
    height: 630,
    alt: 'МОНОЛИТ — ремонт квартир под ключ и благоустройство участков в Тюмени',
    type: 'image/jpeg',
  } satisfies SiteOgImage,
  mapEmbedUrl: `https://yandex.ru/map-widget/v1/?ll=${GEO.longitude}%2C${GEO.latitude}&z=16&pt=${GEO.longitude}%2C${GEO.latitude}%2Cpm2orm`,
  mapExternalUrl: `https://yandex.ru/maps/?pt=${MAP_POINT}&z=16&l=map`,
  messengers: {
    telegramHref: 'https://t.me/+79199507722',
    whatsappHref: 'https://wa.me/79199507722',
    maxHref: 'https://max.ru',
  },
} as const;

export const PAGE_META = {
  home: {
    title: 'МОНОЛИТ — ремонт и благоустройство в Тюмени',
    description:
      'Компания МОНОЛИТ в Тюмени: ремонт квартир под ключ и благоустройство участков. Дизайн-проект, отделка, брусчатка, асфальтирование и дренаж.',
    path: '/',
  },
  repair: {
    title: 'Ремонт квартир под ключ в Тюмени — МОНОЛИТ',
    description:
      'Один договор, одна смета и одна команда для комплексного ремонта и дизайн-проектов квартир под ключ в Тюмени. Фиксированная стоимость и гарантия 2 года.',
    path: '/remont/',
  },
  landscaping: {
    title: 'Благоустройство участков в Тюмени — МОНОЛИТ',
    description:
      'Асфальтирование, брусчатка, отмостка и дренаж участков под ключ в Тюмени и области. Бесплатный выезд инженера, смета и гарантия до 5 лет.',
    path: '/blagoustrojstvo/',
  },
  privacy: {
    title: 'Политика конфиденциальности — МОНОЛИТ',
    description:
      'Политика конфиденциальности МОНОЛИТ в Тюмени: какие данные собираем через формы заявки и cookie, как храним обращения и как связаться с оператором.',
    path: '/privacy/',
  },
  personalData: {
    title: 'Согласие на обработку данных — МОНОЛИТ',
    description:
      'Согласие на обработку персональных данных для заявок в компанию МОНОЛИТ в Тюмени: цели, состав сведений, срок хранения и порядок отзыва согласия.',
    path: '/personal-data/',
  },
} as const satisfies Record<string, SitePageMeta>;

export type SitePageId = keyof typeof PAGE_META;
