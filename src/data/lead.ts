import { getNationalDigits, isPhoneComplete } from '../utils/phone';

export type ConsultationTopicId =
  | 'repair'
  | 'design'
  | 'package'
  | 'estimate'
  | 'supervision'
  | 'asphalt'
  | 'paving'
  | 'blind-area'
  | 'complex'
  | 'visit-discount';

export type PreferredContactChannelId =
  | 'phone'
  | 'telegram'
  | 'whatsapp'
  | 'max'
  | 'meeting';

export interface ConsultationTopicOption {
  readonly id: ConsultationTopicId;
  readonly number: string;
  readonly label: string;
  readonly hint: string;
}

export interface PreferredContactChannelOption {
  readonly id: PreferredContactChannelId;
  readonly label: string;
  readonly hint: string;
}

export interface LeadModalPreset {
  readonly eyebrow: string;
  readonly titlePrefix: string;
  readonly titleAccent: string;
  readonly subtitle: string;
  readonly submitLabel: string;
  readonly defaultTopic?: ConsultationTopicId;
}

export const CONSULTATION_TOPICS: readonly ConsultationTopicOption[] = [
  {
    id: 'repair',
    number: '01',
    label: 'Ремонт под ключ',
    hint: 'Новостройка, вторичка или дом',
  },
  {
    id: 'design',
    number: '02',
    label: 'Дизайн-проект',
    hint: 'Планировка, 3D и рабочие чертежи',
  },
  {
    id: 'package',
    number: '03',
    label: 'Пакет «Всё включено»',
    hint: 'Фиксированная ставка 40 000 ₽/м²',
  },
  {
    id: 'estimate',
    number: '04',
    label: 'Замер и смета за 24 ч',
    hint: 'Бесплатный выезд инженера на объект',
  },
  {
    id: 'supervision',
    number: '05',
    label: 'Надзор и комплектация',
    hint: 'Контроль стройки и подбор материалов',
  },
] as const;

export const PREFERRED_CONTACT_CHANNELS: readonly PreferredContactChannelOption[] =
  [
    {
      id: 'phone',
      label: 'Звонок',
      hint: 'Перезвоним за 15 мин',
    },
    {
      id: 'max',
      label: 'Max',
      hint: 'Быстро в мессенджере',
    },
    {
      id: 'telegram',
      label: 'Telegram',
      hint: 'Спокойно в чате',
    },
    {
      id: 'whatsapp',
      label: 'WhatsApp',
      hint: 'Быстро в чате',
    },
    {
      id: 'meeting',
      label: 'Встреча в офисе',
      hint: 'Ул. Депутатская, 129',
    },
  ] as const;

/** Единый вводный текст всех форм заявки. */
export const LEAD_FORM_INTRO =
  'Проконсультируем, сориентируем по срокам выполнения работ, предварительно рассчитаем стоимость и согласуем бесплатный выезд специалиста на объект.';

export const LEAD_FORM_DISCOUNT_NOTE =
  'Скидка 10% на работы при оставлении заявки с сайта';

export const CONSULTATION_STEPS = [
  {
    number: '01',
    text: 'Разберём задачу, планировку и ориентир бюджета в выбранном вами формате связи.',
  },
  {
    number: '02',
    text: 'При необходимости согласуем бесплатный выезд инженера для точных лазерных замеров.',
  },
  {
    number: '03',
    text: 'Подготовим детализированную смету и календарный график работ за 24 часа.',
  },
] as const;

export const LEAD_MODAL_PRESETS: Record<string, LeadModalPreset> = {
  'hub-header-cta': {
    eyebrow: 'МОНОЛИТ · Тюмень',
    titlePrefix: 'Начнём ',
    titleAccent: 'с\u00A0разговора',
    subtitle: LEAD_FORM_INTRO,
    submitLabel: 'Отправить заявку',
  },
  'header-cta': {
    eyebrow: 'Личная консультация',
    titlePrefix: 'Начнём ',
    titleAccent: 'с\u00A0разговора',
    subtitle: LEAD_FORM_INTRO,
    submitLabel: 'Отправить заявку',
  },
  'mobile-cta': {
    eyebrow: 'Обсудить проект',
    titlePrefix: 'Начнём ',
    titleAccent: 'с\u00A0разговора',
    subtitle: LEAD_FORM_INTRO,
    submitLabel: 'Обсудить проект',
  },
  'hero-cta': {
    eyebrow: 'Расчёт сметы · 24 часа',
    titlePrefix: 'Рассчитаем ',
    titleAccent: 'ваш проект',
    subtitle: LEAD_FORM_INTRO,
    submitLabel: 'Получить расчёт сметы',
    defaultTopic: 'estimate',
  },
  'services-offer': {
    eyebrow: 'Специальные условия · −10%',
    titlePrefix: 'Запись на ',
    titleAccent: 'бесплатный выезд',
    subtitle: LEAD_FORM_INTRO,
    submitLabel: 'Записаться на выезд',
    defaultTopic: 'estimate',
  },
  'portfolio-want-same': {
    eyebrow: 'Ориентир из портфолио',
    titlePrefix: 'Смета в стиле ',
    titleAccent: 'выбранного проекта',
    subtitle: LEAD_FORM_INTRO,
    submitLabel: 'Рассчитать под мой объект',
    defaultTopic: 'repair',
  },
  'footer-cta': {
    eyebrow: 'Диалог со студией',
    titlePrefix: 'Начнём ',
    titleAccent: 'с\u00A0разговора',
    subtitle: LEAD_FORM_INTRO,
    submitLabel: 'Отправить заявку',
  },
  'landscaping-header-cta': {
    eyebrow: 'Благоустройство · Консультация',
    titlePrefix: 'Обсудим ',
    titleAccent: 'ваш участок',
    subtitle: LEAD_FORM_INTRO,
    submitLabel: 'Заказать консультацию',
  },
  'landscaping-hero-cta': {
    eyebrow: 'Бесплатный выезд инженера',
    titlePrefix: 'Рассчитаем ',
    titleAccent: 'благоустройство',
    subtitle: LEAD_FORM_INTRO,
    submitLabel: 'Получить расчёт сметы',
    defaultTopic: 'visit-discount',
  },
  'landscaping-offer': {
    eyebrow: 'Специальные условия · −10%',
    titlePrefix: 'Выезд на участок и ',
    titleAccent: 'скидка\u00A010%',
    subtitle: LEAD_FORM_INTRO,
    submitLabel: 'Закрепить скидку 10%',
    defaultTopic: 'visit-discount',
  },
  'landscaping-before-after': {
    eyebrow: 'Ориентир «До / После»',
    titlePrefix: 'Рассчитаем похожий ',
    titleAccent: 'проект участка',
    subtitle: LEAD_FORM_INTRO,
    submitLabel: 'Рассчитать под мой участок',
    defaultTopic: 'complex',
  },
  'landscaping-gallery': {
    eyebrow: 'Ориентир из галереи работ',
    titlePrefix: 'Смета на похожее ',
    titleAccent: 'решение',
    subtitle: LEAD_FORM_INTRO,
    submitLabel: 'Получить расчёт',
    defaultTopic: 'paving',
  },
  'landscaping-footer-cta': {
    eyebrow: 'Благоустройство · Монолит',
    titlePrefix: 'Начнём ',
    titleAccent: 'с\u00A0разговора',
    subtitle: LEAD_FORM_INTRO,
    submitLabel: 'Отправить заявку',
  },
  'remont-service': {
    eyebrow: 'Ремонт · Выбранная услуга',
    titlePrefix: 'Заявка на ',
    titleAccent: 'выбранную услугу',
    subtitle: LEAD_FORM_INTRO,
    submitLabel: 'Отправить заявку',
  },
  'landscaping-service': {
    eyebrow: 'Благоустройство · Выбранная услуга',
    titlePrefix: 'Заявка на ',
    titleAccent: 'выбранную услугу',
    subtitle: LEAD_FORM_INTRO,
    submitLabel: 'Отправить заявку',
  },
};

export const DEFAULT_LEAD_MODAL_PRESET: LeadModalPreset =
  LEAD_MODAL_PRESETS['header-cta'];

export function getLeadModalPreset(source?: string): LeadModalPreset {
  if (!source) {
    return DEFAULT_LEAD_MODAL_PRESET;
  }
  return LEAD_MODAL_PRESETS[source] ?? DEFAULT_LEAD_MODAL_PRESET;
}

export function getConsultationTopicLabel(
  id: ConsultationTopicId,
  topics: readonly ConsultationTopicOption[] = CONSULTATION_TOPICS,
): string {
  return (
    topics.find((topic) => topic.id === id)?.label ??
    CONSULTATION_TOPICS.find((topic) => topic.id === id)?.label ??
    'Консультация'
  );
}

export function getPreferredChannelLabel(
  id: PreferredContactChannelId,
  channels: readonly PreferredContactChannelOption[] = PREFERRED_CONTACT_CHANNELS,
): string {
  const found =
    channels.find((channel) => channel.id === id) ??
    PREFERRED_CONTACT_CHANNELS.find((channel) => channel.id === id);

  return found?.label ?? 'Звонок';
}

export interface LeadContactValues {
  readonly name: string;
  readonly phone: string;
  readonly acceptPrivacy: boolean;
  readonly acceptPersonalData: boolean;
}

export type LeadFieldName = keyof LeadContactValues;
export type LeadFieldErrors = Partial<Record<LeadFieldName, string>>;

/** Порядок полей на экране: по нему ищем первое поле с ошибкой. */
export const LEAD_FIELD_ORDER: readonly LeadFieldName[] = [
  'name',
  'phone',
  'acceptPrivacy',
  'acceptPersonalData',
] as const;

export const LEAD_FORM_ERROR_SUMMARY =
  'Заявка не отправлена. Проверьте поля, выделенные красным.';

export function getLeadFieldError(
  field: LeadFieldName,
  values: LeadContactValues,
): string | null {
  switch (field) {
    case 'name':
      return values.name.trim().length < 2 ? 'Укажите ваше имя.' : null;
    case 'phone':
      if (isPhoneComplete(values.phone)) {
        return null;
      }
      return getNationalDigits(values.phone) === ''
        ? 'Введите номер телефона.'
        : 'Номер введён не полностью. Проверьте, все ли цифры указаны.';
    case 'acceptPrivacy':
      return values.acceptPrivacy
        ? null
        : 'Подтвердите согласие с политикой конфиденциальности.';
    case 'acceptPersonalData':
      return values.acceptPersonalData
        ? null
        : 'Подтвердите согласие на обработку персональных данных.';
  }
}

/** Проверяет все поля сразу. Пустой объект — ошибок нет. */
export function validateLeadContact(values: LeadContactValues): LeadFieldErrors {
  const errors: LeadFieldErrors = {};
  for (const field of LEAD_FIELD_ORDER) {
    const message = getLeadFieldError(field, values);
    if (message) {
      errors[field] = message;
    }
  }
  return errors;
}

export function getFirstLeadErrorField(
  errors: LeadFieldErrors,
): LeadFieldName | null {
  return LEAD_FIELD_ORDER.find((field) => errors[field]) ?? null;
}
