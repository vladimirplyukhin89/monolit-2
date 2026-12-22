import { isLeadPhoneValid } from '../data/lead';

export const LEAD_ERROR_FIELDS = 'Проверьте поля';
export const LEAD_ERROR_CONSENTS = 'Подтвердите согласия';
export const LEAD_ERROR_RATE = 'Слишком много попыток';
export const LEAD_ERROR_SEND =
  'Не удалось отправить. Попробуйте позже или позвоните';

const LEAD_ENDPOINT = '/api/lead.php';
const ALLOWED_CHANNELS = new Set([
  'phone',
  'telegram',
  'whatsapp',
  'max',
  'meeting',
]);

export interface LeadPayload {
  readonly name: string;
  readonly phone: string;
  readonly channel: string;
  readonly acceptPrivacy: boolean;
  readonly acceptPersonalData: boolean;
  readonly source: string;
  readonly page: string;
  readonly honeypot?: string;
  readonly projectComplex?: string;
  readonly projectTitle?: string;
  readonly projectArea?: string;
  readonly subject?: string;
  readonly direction?: string;
  readonly quizService?: string;
  readonly quizProperty?: string;
  readonly quizArea?: string;
  readonly quizPrice?: string;
  readonly acceptNewsletter?: boolean;
}

export type LeadSendResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly message: string };

export function createLeadId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }

  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && 'getRandomValues' in crypto) {
    crypto.getRandomValues(bytes);
  } else {
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256);
    }
  }

  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  const hex = Array.from(bytes, (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');

  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function getLeadPagePath(): string {
  if (typeof window === 'undefined') {
    return '/';
  }

  const pathname = window.location.pathname || '/';
  if (pathname === '/') {
    return '/';
  }

  return pathname.endsWith('/') ? pathname : `${pathname}/`;
}

export function inferLeadDirection(
  source: string,
  page: string,
  posted?: string,
): 'repair' | 'landscaping' | '' {
  if (posted === 'repair' || posted === 'landscaping') {
    return posted;
  }
  if (source.startsWith('landscaping-') || page.startsWith('/blagoustrojstvo')) {
    return 'landscaping';
  }
  if (
    source === 'quiz-calculator' ||
    source === 'portfolio-want-same' ||
    source === 'consultation-section' ||
    source === 'remont-service' ||
    source.startsWith('remont-') ||
    page.startsWith('/remont')
  ) {
    return 'repair';
  }
  return '';
}

export function canEnableLeadSubmit(
  name: string,
  phone: string,
  acceptPrivacy: boolean,
  acceptPersonalData: boolean,
): boolean {
  return (
    name.trim().length >= 2 &&
    isLeadPhoneValid(phone) &&
    acceptPrivacy &&
    acceptPersonalData
  );
}

function clip(value: string | undefined, max: number): string {
  return (value ?? '').trim().slice(0, max);
}

function appendIfPresent(
  body: FormData,
  key: string,
  value: string | undefined,
  max: number,
): void {
  const clipped = clip(value, max);
  if (clipped !== '') {
    body.set(key, clipped);
  }
}

function messageForStatus(status: number): string {
  if (status === 422) {
    return LEAD_ERROR_FIELDS;
  }
  if (status === 429) {
    return LEAD_ERROR_RATE;
  }
  return LEAD_ERROR_SEND;
}

export async function sendLead(
  payload: LeadPayload,
  smartToken: string,
  leadId: string,
): Promise<LeadSendResult> {
  const name = payload.name.trim();
  const phone = payload.phone.trim();
  const channel = payload.channel.trim();
  const source = clip(payload.source, 80);
  const page = getLeadPagePath();
  const token = smartToken.trim();

  if (name.length < 2 || !isLeadPhoneValid(phone) || !ALLOWED_CHANNELS.has(channel)) {
    return { ok: false, message: LEAD_ERROR_FIELDS };
  }

  if (!payload.acceptPrivacy || !payload.acceptPersonalData) {
    return { ok: false, message: LEAD_ERROR_CONSENTS };
  }

  if (source === '' || token === '' || leadId.trim() === '') {
    return { ok: false, message: LEAD_ERROR_SEND };
  }

  const body = new FormData();
  body.set('name', name.slice(0, 80));
  body.set('phone', phone.slice(0, 32));
  body.set('channel', channel);
  body.set('acceptPrivacy', 'on');
  body.set('acceptPersonalData', 'on');
  body.set('source', source);
  body.set('page', page);
  body.set('honeypot', payload.honeypot ?? '');
  body.set('smart-token', token);
  body.set('lead-id', leadId.trim());

  appendIfPresent(body, 'projectComplex', payload.projectComplex, 160);
  appendIfPresent(body, 'projectTitle', payload.projectTitle, 200);
  appendIfPresent(body, 'projectArea', payload.projectArea, 80);
  appendIfPresent(body, 'subject', payload.subject, 160);
  appendIfPresent(body, 'quizService', payload.quizService, 120);
  appendIfPresent(body, 'quizProperty', payload.quizProperty, 120);
  appendIfPresent(body, 'quizArea', payload.quizArea, 40);
  appendIfPresent(body, 'quizPrice', payload.quizPrice, 80);

  const direction = inferLeadDirection(source, page, payload.direction);
  if (direction !== '') {
    body.set('direction', direction);
  }

  if (payload.acceptNewsletter) {
    body.set('acceptNewsletter', 'on');
  }

  try {
    const response = await fetch(LEAD_ENDPOINT, {
      method: 'POST',
      body,
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json',
      },
    });

    let data: unknown = null;
    try {
      data = await response.json();
    } catch {
      data = null;
    }

    if (
      response.ok &&
      typeof data === 'object' &&
      data !== null &&
      'ok' in data &&
      (data as { ok: unknown }).ok === true
    ) {
      return { ok: true };
    }

    return { ok: false, message: messageForStatus(response.status) };
  } catch {
    return { ok: false, message: LEAD_ERROR_SEND };
  }
}
