import { FAQ_ITEMS } from '../data/faq';
import { SERVICE_ITEMS } from '../data/home';
import {
  LANDSCAPING_FAQ_ITEMS,
  LANDSCAPING_SERVICES,
  LANDSCAPING_REVIEWS,
} from '../data/landscaping';
import { REPAIR_REVIEWS } from '../data/portfolio';
import { PAGE_META, SITE, type SitePageId } from '../data/site';

const MONTHS: Record<string, string> = {
  январь: '01',
  февраль: '02',
  март: '03',
  апрель: '04',
  май: '05',
  июнь: '06',
  июль: '07',
  август: '08',
  сентябрь: '09',
  октябрь: '10',
  ноябрь: '11',
  декабрь: '12',
};

export function toIsoDate(label: string): string {
  const [monthRaw, year] = label.trim().split(/\s+/);
  const month = MONTHS[monthRaw?.toLowerCase() ?? ''];

  if (!month || !year || !/^\d{4}$/.test(year)) {
    throw new Error(`Не удалось привести дату отзыва к ISO: ${label}`);
  }

  return `${year}-${month}-01`;
}

export function absoluteUrl(path: string, base: URL | string = SITE.url): string {
  return new URL(path, base).href;
}

interface ParsedPrice {
  readonly amount?: number;
  readonly minPrice?: number;
  readonly unitText?: string;
  readonly unitCode?: string;
  readonly description?: string;
}

function parsePriceLabel(label: string): ParsedPrice {
  const normalized = label.replace(/\u00A0/g, ' ').trim();
  const match = normalized.match(
    /^(от\s+)?(\d[\d\s]*)\s*₽(?:\s*\/\s*(м²|м2|м))?$/i,
  );

  if (!match) {
    return { description: normalized };
  }

  const amount = Number(match[2].replace(/\s+/g, ''));
  const unit = match[3];
  const unitText = unit === 'м2' ? 'м²' : unit;
  const unitCode = unitText === 'м²' ? 'MTK' : unitText === 'м' ? 'MTR' : undefined;
  const isFrom = Boolean(match[1]);

  return {
    ...(isFrom ? { minPrice: amount } : { amount }),
    unitText,
    unitCode,
  };
}

function buildOffer(priceLabel: string, url: string) {
  const parsed = parsePriceLabel(priceLabel);

  if (parsed.description) {
    return {
      '@type': 'Offer',
      priceCurrency: 'RUB',
      description: parsed.description,
      url,
      availability: 'https://schema.org/InStock',
    };
  }

  const priceSpecification: Record<string, unknown> = {
    '@type': 'UnitPriceSpecification',
    priceCurrency: 'RUB',
  };

  if (parsed.minPrice !== undefined) {
    priceSpecification.minPrice = parsed.minPrice;
  }

  if (parsed.amount !== undefined) {
    priceSpecification.price = parsed.amount;
  }

  if (parsed.unitText) {
    priceSpecification.unitText = parsed.unitText;
  }

  if (parsed.unitCode) {
    priceSpecification.unitCode = parsed.unitCode;
  }

  return {
    '@type': 'Offer',
    priceCurrency: 'RUB',
    ...(parsed.amount !== undefined ? { price: parsed.amount } : {}),
    ...(parsed.minPrice !== undefined ? { minPrice: parsed.minPrice } : {}),
    priceSpecification,
    url,
    availability: 'https://schema.org/InStock',
  };
}

function organizationId(): string {
  return `${SITE.url}/#organization`;
}

function websiteId(): string {
  return `${SITE.url}/#website`;
}

function buildOrganization(options?: {
  readonly reviews?: readonly {
    readonly author: string;
    readonly date: string;
    readonly quote: string;
    readonly rating: number;
  }[];
}) {
  const imageUrl = absoluteUrl(SITE.ogImage.path);
  const reviews = options?.reviews ?? [];
  const reviewCount = reviews.length;
  const ratingValue =
    reviewCount === 0
      ? undefined
      : Number(
          (
            reviews.reduce((sum, review) => sum + review.rating, 0) / reviewCount
          ).toFixed(1),
        );

  return {
    '@type': 'HomeAndConstructionBusiness',
    '@id': organizationId(),
    name: SITE.name,
    url: `${SITE.url}/`,
    telephone: SITE.telephone,
    email: SITE.email,
    image: imageUrl,
    priceRange: SITE.priceRange,
    address: {
      '@type': 'PostalAddress',
      streetAddress: SITE.postalAddress.streetAddress,
      addressLocality: SITE.postalAddress.addressLocality,
      addressRegion: SITE.postalAddress.addressRegion,
      addressCountry: SITE.postalAddress.addressCountry,
    },
    geo: {
      '@type': 'GeoCoordinates',
      latitude: SITE.geo.latitude,
      longitude: SITE.geo.longitude,
    },
    openingHoursSpecification: SITE.openingHoursSpecification.map((item) => ({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: item.dayOfWeek,
      opens: item.opens,
      closes: item.closes,
    })),
    ...(reviewCount > 0 && ratingValue !== undefined
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue,
            reviewCount,
            bestRating: 5,
            worstRating: 1,
          },
          review: reviews.map((review) => ({
            '@type': 'Review',
            author: {
              '@type': 'Person',
              name: review.author,
            },
            datePublished: toIsoDate(review.date),
            reviewBody: review.quote,
            reviewRating: {
              '@type': 'Rating',
              ratingValue: review.rating,
              bestRating: 5,
              worstRating: 1,
            },
          })),
        }
      : {}),
  };
}

function buildWebsite() {
  return {
    '@type': 'WebSite',
    '@id': websiteId(),
    name: SITE.name,
    url: `${SITE.url}/`,
    inLanguage: 'ru-RU',
    publisher: { '@id': organizationId() },
  };
}

function buildWebPage(pageId: SitePageId, canonical: string) {
  const meta = PAGE_META[pageId];

  return {
    '@type': 'WebPage',
    '@id': `${canonical}#webpage`,
    url: canonical,
    name: meta.title,
    description: meta.description,
    inLanguage: 'ru-RU',
    isPartOf: { '@id': websiteId() },
    about: { '@id': organizationId() },
  };
}

function buildBreadcrumbs(
  canonical: string,
  currentName: string,
): Record<string, unknown> {
  return {
    '@type': 'BreadcrumbList',
    '@id': `${canonical}#breadcrumb`,
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Главная',
        item: `${SITE.url}/`,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: currentName,
        item: canonical,
      },
    ],
  };
}

function buildFaqPage(
  canonical: string,
  items: readonly { readonly question: string; readonly answer: string }[],
) {
  return {
    '@type': 'FAQPage',
    '@id': `${canonical}#faq`,
    url: canonical,
    mainEntity: items.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer,
      },
    })),
  };
}

function buildServices(
  canonical: string,
  items: readonly {
    readonly title: string;
    readonly description: string;
    readonly priceLabel: string;
  }[],
) {
  return items.map((item, index) => ({
    '@type': 'Service',
    '@id': `${canonical}#service-${index + 1}`,
    name: item.title,
    description: item.description,
    url: canonical,
    provider: { '@id': organizationId() },
    areaServed: {
      '@type': 'City',
      name: SITE.postalAddress.addressLocality,
    },
    offers: buildOffer(item.priceLabel, canonical),
  }));
}

export function resolvePageId(pathname: string): SitePageId {
  const normalized =
    pathname.length > 1 && pathname.endsWith('/')
      ? pathname
      : pathname === '/'
        ? '/'
        : `${pathname}/`;

  if (normalized === '/remont/') return 'repair';
  if (normalized === '/blagoustrojstvo/') return 'landscaping';
  if (normalized === '/privacy/') return 'privacy';
  if (normalized === '/personal-data/') return 'personalData';
  return 'home';
}

export function buildJsonLdGraph(pathname: string, canonical: string) {
  const pageId = resolvePageId(pathname);
  const graph: Record<string, unknown>[] = [buildWebsite(), buildWebPage(pageId, canonical)];

  if (pageId === 'repair') {
    graph.unshift(
      buildOrganization({
        reviews: REPAIR_REVIEWS,
      }),
    );
    graph.push(buildBreadcrumbs(canonical, 'Ремонт квартир'));
    graph.push(...buildServices(canonical, SERVICE_ITEMS));
    graph.push(buildFaqPage(canonical, FAQ_ITEMS));
    return { '@context': 'https://schema.org', '@graph': graph };
  }

  if (pageId === 'landscaping') {
    graph.unshift(
      buildOrganization({
        reviews: LANDSCAPING_REVIEWS,
      }),
    );
    graph.push(buildBreadcrumbs(canonical, 'Благоустройство участков'));
    graph.push(...buildServices(canonical, LANDSCAPING_SERVICES));
    graph.push(buildFaqPage(canonical, LANDSCAPING_FAQ_ITEMS));
    return { '@context': 'https://schema.org', '@graph': graph };
  }

  graph.unshift(buildOrganization());

  if (pageId === 'privacy') {
    graph.push(buildBreadcrumbs(canonical, 'Политика конфиденциальности'));
  }

  if (pageId === 'personalData') {
    graph.push(buildBreadcrumbs(canonical, 'Согласие на обработку данных'));
  }

  return { '@context': 'https://schema.org', '@graph': graph };
}
