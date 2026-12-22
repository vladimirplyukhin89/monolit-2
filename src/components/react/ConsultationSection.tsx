import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  CONSULTATION_STEPS,
  LEAD_FORM_DISCOUNT_NOTE,
  PREFERRED_CONTACT_CHANNELS,
  getPreferredChannelLabel,
  validateLeadContact,
  type PreferredContactChannelId,
  type PreferredContactChannelOption,
} from '../../data/lead';
import { SITE_CONFIG } from '../../data/navigation';
import { selectedLeadContext } from '../../stores/lead';
import {
  LeadCaptchaContainer,
  LeadCaptchaNotice,
  LeadContactFallback,
  LeadFormAlert,
  LeadHoneypotField,
  isLeadSendingEnabled,
  useInvisibleLeadCaptcha,
} from './LeadProtection';
import {
  LEAD_ERROR_SEND,
  canEnableLeadSubmit,
  createLeadId,
  getLeadPagePath,
  sendLead,
} from '../../utils/sendLead';

export interface ConsultationStepItem {
  readonly number: string;
  readonly text: string;
}

export interface ConsultationContactInfo {
  readonly eyebrow?: string;
  readonly phoneDisplay: string;
  readonly phoneHref: string;
  readonly email: string;
  readonly address: string;
  readonly scheduleNote: string;
  readonly requisites?: string;
}

export interface ConsultationSectionProps {
  readonly eyebrow?: string;
  readonly description?: string;
  readonly steps?: readonly ConsultationStepItem[];
  readonly channels?: readonly PreferredContactChannelOption[];
  readonly contactInfo?: ConsultationContactInfo;
  readonly leadSource?: string;
  readonly children?: ReactNode;
}

interface ConsultationFormState {
  readonly channel: PreferredContactChannelId;
  readonly name: string;
  readonly phone: string;
  readonly acceptPrivacy: boolean;
  readonly acceptPersonalData: boolean;
}

const DEFAULT_CONTACT_INFO: ConsultationContactInfo = {
  eyebrow: 'Прямая связь с офисом',
  phoneDisplay: SITE_CONFIG.phoneDisplay,
  phoneHref: SITE_CONFIG.phoneHref,
  email: SITE_CONFIG.email,
  address: SITE_CONFIG.address,
  scheduleNote: SITE_CONFIG.scheduleNote,
  requisites: SITE_CONFIG.requisites,
};

function createInitialForm(): ConsultationFormState {
  return {
    channel: 'phone',
    name: '',
    phone: '',
    acceptPrivacy: false,
    acceptPersonalData: false,
  };
}

export default function ConsultationSection({
  eyebrow = 'Диалог со студией · Без навязчивых звонков',
  description = 'Расскажите о вашей квартире, доме или задаче — спокойно обсудим сроки, ориентир бюджета и оптимальный формат работы. Заявку разбирает ведущий инженер, а не колл-центр.',
  steps = CONSULTATION_STEPS,
  channels = PREFERRED_CONTACT_CHANNELS,
  contactInfo = DEFAULT_CONTACT_INFO,
  leadSource = 'consultation-section',
  children,
}: ConsultationSectionProps) {
  const formId = useId();
  const formCardRef = useRef<HTMLDivElement | null>(null);
  const [form, setForm] = useState<ConsultationFormState>(createInitialForm);
  const [honeypot, setHoneypot] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitted, setIsSubmitted] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const leadIdRef = useRef<string>(createLeadId());
  const submittingRef = useRef<boolean>(false);
  const sendingEnabled = isLeadSendingEnabled();
  const captcha = useInvisibleLeadCaptcha();
  const canSubmit = canEnableLeadSubmit(
    form.name,
    form.phone,
    form.acceptPrivacy,
    form.acceptPersonalData,
  );

  const handleSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();

    if (!sendingEnabled || submittingRef.current) {
      return;
    }

    const validationError = validateLeadContact(
      form.name,
      form.phone,
      form.acceptPrivacy,
      form.acceptPersonalData,
    );

    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const token = await captcha.execute();
      const result = await sendLead(
        {
          name: form.name,
          phone: form.phone,
          channel: form.channel,
          acceptPrivacy: form.acceptPrivacy,
          acceptPersonalData: form.acceptPersonalData,
          source: leadSource,
          page: getLeadPagePath(),
          direction: leadSource.startsWith('landscaping-')
            ? 'landscaping'
            : 'repair',
          honeypot,
        },
        token,
        leadIdRef.current,
      );

      if (!result.ok) {
        setErrorMessage(result.message);
        return;
      }

      selectedLeadContext.set({
        source: leadSource,
        projectComplex: 'Заявка с сайта',
      });

      setIsSubmitted(true);

      window.requestAnimationFrame(() => {
        formCardRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
      });
    } catch {
      setErrorMessage(LEAD_ERROR_SEND);
    } finally {
      captcha.reset();
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleReset = (): void => {
    setForm(createInitialForm());
    setHoneypot('');
    setErrorMessage(null);
    setIsSubmitted(false);
    setIsSubmitting(false);
    submittingRef.current = false;
    leadIdRef.current = createLeadId();
    captcha.reset();
  };

  return (
    <section
      id="contact-form"
      aria-label={eyebrow}
      className="border-b border-border-subtle bg-bg-primary py-14 sm:py-16 xl:py-20"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-12">
          <div className="flex flex-col justify-between gap-10 lg:col-span-5">
            <div>
              <p className="mb-4 cursor-default text-xs uppercase tracking-[0.22em] text-text-muted">
                {eyebrow}
              </p>

              <p className="max-w-md cursor-default text-sm leading-relaxed text-text-secondary sm:text-base">
                {description}
              </p>

              <ol className="mt-8 divide-y divide-border-subtle border-y border-border-subtle">
                {steps.map((step) => (
                  <li
                    key={step.number}
                    className="flex cursor-default items-start gap-4 py-4"
                  >
                    <span
                      aria-hidden="true"
                      className="mt-0.5 shrink-0 font-serif text-base italic leading-none text-accent"
                    >
                      {step.number}
                    </span>
                    <span className="text-xs leading-relaxed text-text-secondary sm:text-sm">
                      {step.text}
                    </span>
                  </li>
                ))}
              </ol>
            </div>

            <aside className="cursor-default border border-border-subtle bg-bg-secondary p-6 sm:p-7">
              <p className="text-[11px] uppercase tracking-[0.2em] text-text-muted">
                {contactInfo.eyebrow ?? 'Прямая связь с офисом'}
              </p>

              <div className="mt-4 flex flex-col items-start gap-1.5">
                <a
                  href={contactInfo.phoneHref}
                  className="text-lg font-medium tracking-tight text-text-primary transition-colors duration-[300ms] ease-[var(--ease-editorial)] hover:text-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent sm:text-xl"
                >
                  {contactInfo.phoneDisplay}
                </a>
                <a
                  href={`mailto:${contactInfo.email}`}
                  className="text-sm text-text-secondary transition-colors duration-[300ms] ease-[var(--ease-editorial)] hover:text-text-primary focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent"
                >
                  {contactInfo.email}
                </a>
                {children != null && <div className="mt-4">{children}</div>}
              </div>

              <div className="mt-5 border-t border-border-subtle pt-4 text-xs leading-relaxed text-text-muted">
                <p className="text-text-secondary">{contactInfo.address}</p>
                <p className="mt-1">{contactInfo.scheduleNote}</p>
                {contactInfo.requisites && (
                  <p className="mt-2.5 border-t border-border-subtle pt-2.5 text-[11px] text-text-muted">
                    {contactInfo.requisites}
                  </p>
                )}
              </div>
            </aside>
          </div>

          <div className="lg:col-span-7">
            <div
              ref={formCardRef}
              className="border border-border-subtle bg-bg-secondary p-6 sm:p-8 lg:p-10"
            >
              {!isSubmitted ? (
                <form
                  key="consultation-form"
                  onSubmit={handleSubmit}
                  noValidate
                  className="relative animate-fade-in space-y-7"
                >
                  <LeadHoneypotField
                    id={`${formId}-company`}
                    value={honeypot}
                    onChange={setHoneypot}
                  />
                  <LeadCaptchaContainer containerRef={captcha.containerRef} />
                  <fieldset className="m-0 border-0 p-0">
                    <legend className="cursor-default text-xs uppercase tracking-[0.18em] text-text-muted">
                      <span className="font-serif text-sm italic normal-case tracking-normal text-accent">
                        01
                      </span>
                      {' · Удобный способ связи'}
                    </legend>

                    <div
                      role="radiogroup"
                      aria-label="Удобный способ связи"
                      className="mt-3.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3"
                    >
                      {channels.map((channel) => {
                        const isActive = form.channel === channel.id;

                        return (
                          <button
                            key={channel.id}
                            type="button"
                            role="radio"
                            aria-checked={isActive}
                            onClick={() =>
                              setForm((prev) => ({
                                ...prev,
                                channel: channel.id,
                              }))
                            }
                            className={`flex min-h-11 cursor-pointer flex-col items-start rounded-sm border px-3.5 py-3 text-left transition-colors duration-[300ms] ease-[var(--ease-editorial)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent ${
                              isActive
                                ? 'border-border-accent bg-accent-muted text-text-primary'
                                : 'border-border-subtle bg-bg-primary/70 text-text-secondary hover:border-border-accent hover:text-text-primary'
                            }`}
                          >
                            <span
                              className={`text-xs font-medium ${
                                isActive ? 'text-accent' : 'text-text-primary'
                              }`}
                            >
                              {channel.label}
                            </span>
                            <span className="mt-1 text-[11px] leading-snug text-text-muted">
                              {channel.hint}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>

                  <div className="border-t border-border-subtle pt-6 mt-3.5">
                    <p className="cursor-default text-xs uppercase tracking-[0.18em] text-text-muted">
                      <span className="font-serif text-sm italic normal-case tracking-normal text-accent">
                        02
                      </span>
                      {' · Ваши контакты'}
                    </p>

                    <div className="mt-3.5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor={`${formId}-name`}
                          className="block text-xs uppercase tracking-[0.16em] text-text-muted"
                        >
                          Ваше имя
                        </label>
                        <input
                          id={`${formId}-name`}
                          name="name"
                          type="text"
                          required
                          autoComplete="name"
                          value={form.name}
                          onChange={(event) => {
                            setForm((prev) => ({
                              ...prev,
                              name: event.target.value,
                            }));
                            if (errorMessage) {
                              setErrorMessage(null);
                            }
                          }}
                          placeholder="Например, Елена"
                          className="mt-2 w-full rounded-sm border border-border-subtle bg-bg-primary px-4 py-3 text-base text-text-primary placeholder:text-text-muted transition-colors duration-[300ms] ease-[var(--ease-editorial)] focus-visible:border-border-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent sm:text-sm"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`${formId}-phone`}
                          className="block text-xs uppercase tracking-[0.16em] text-text-muted"
                        >
                          Телефон или мессенджер
                        </label>
                        <input
                          id={`${formId}-phone`}
                          name="phone"
                          type="tel"
                          inputMode="tel"
                          required
                          autoComplete="tel"
                          enterKeyHint="send"
                          value={form.phone}
                          onChange={(event) => {
                            setForm((prev) => ({
                              ...prev,
                              phone: event.target.value,
                            }));
                            if (errorMessage) {
                              setErrorMessage(null);
                            }
                          }}
                          placeholder="+7 (900) 000-00-00"
                          className="mt-2 w-full rounded-sm border border-border-subtle bg-bg-primary px-4 py-3 text-base text-text-primary placeholder:text-text-muted transition-colors duration-[300ms] ease-[var(--ease-editorial)] focus-visible:border-border-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent sm:text-sm"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2.5 border-t border-border-subtle pt-5">
                    <label className="flex cursor-pointer items-start gap-3 text-xs leading-relaxed text-text-secondary">
                      <input
                        type="checkbox"
                        checked={form.acceptPrivacy}
                        onChange={(event) => {
                          setForm((prev) => ({
                            ...prev,
                            acceptPrivacy: event.target.checked,
                          }));
                          if (errorMessage) {
                            setErrorMessage(null);
                          }
                        }}
                        className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-accent"
                      />
                      <span>
                        Согласен с{' '}
                        <a
                          href="/privacy/"
                          className="underline decoration-border-subtle underline-offset-4 transition-colors duration-[300ms] hover:text-text-primary"
                        >
                          политикой конфиденциальности
                        </a>
                      </span>
                    </label>

                    <label className="flex cursor-pointer items-start gap-3 text-xs leading-relaxed text-text-secondary">
                      <input
                        type="checkbox"
                        checked={form.acceptPersonalData}
                        onChange={(event) => {
                          setForm((prev) => ({
                            ...prev,
                            acceptPersonalData: event.target.checked,
                          }));
                          if (errorMessage) {
                            setErrorMessage(null);
                          }
                        }}
                        className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-accent"
                      />
                      <span>
                        Даю{' '}
                        <a
                          href="/personal-data/"
                          className="underline decoration-border-subtle underline-offset-4 transition-colors duration-[300ms] hover:text-text-primary"
                        >
                          согласие на обработку персональных данных
                        </a>
                      </span>
                    </label>
                  </div>

                  {errorMessage && <LeadFormAlert message={errorMessage} />}

                  <p className="cursor-default border border-border-accent bg-accent-muted px-4 py-3 text-sm leading-relaxed text-text-primary">
                    {LEAD_FORM_DISCOUNT_NOTE}
                  </p>

                  {sendingEnabled ? (
                    <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
                      <button
                        type="submit"
                        disabled={!canSubmit || isSubmitting}
                        className={`inline-flex w-full items-center justify-center gap-2.5 rounded-sm px-7 py-4 text-sm font-semibold text-white transition-colors duration-[350ms] ease-[var(--ease-editorial)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg-secondary sm:w-auto ${
                          !canSubmit || isSubmitting
                            ? 'cursor-not-allowed bg-accent/50'
                            : 'cursor-pointer bg-accent hover:bg-accent-hover'
                        }`}
                      >
                        <span>{isSubmitting ? 'Отправляем…' : 'Отправить заявку'}</span>
                        <svg
                          className="h-4 w-4"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M5 12h14" />
                          <path d="m13 6 6 6-6 6" />
                        </svg>
                      </button>

                      <p className="cursor-default text-xs text-text-muted">
                        Ответим в течение 15 минут в рабочее время
                      </p>
                    </div>
                  ) : (
                    <LeadContactFallback />
                  )}

                  {sendingEnabled && <LeadCaptchaNotice />}
                </form>
              ) : (
                <div
                  key="consultation-success"
                  aria-live="polite"
                  className="animate-fade-in cursor-default border border-border-accent bg-bg-elevated p-6 sm:p-8"
                >
                  <span className="inline-flex items-center bg-accent-muted px-3 py-1.5 text-[11px] font-medium uppercase leading-none tracking-[0.18em] text-accent select-none">
                    Обращение принято
                  </span>

                  <h3 className="mt-5 text-2xl font-normal leading-snug tracking-tight text-text-primary sm:text-3xl">
                    Спасибо, {form.name.trim()}.{' '}
                    <span className="font-serif text-[1.12em] font-medium italic">
                      Мы уже получили ваш запрос
                    </span>
                  </h3>

                  <p className="mt-3 max-w-xl text-sm leading-relaxed text-text-secondary">
                    Ведущий инженер свяжется с вами в рабочее время через
                    выбранный канал (
                    {getPreferredChannelLabel(form.channel, channels)}) и
                    подготовит ответы по вашему объекту.
                  </p>

                  <dl className="mt-6 grid grid-cols-1 gap-px border border-border-subtle bg-border-subtle sm:grid-cols-2">
                    <div className="bg-bg-secondary px-4 py-3.5">
                      <dt className="text-[11px] uppercase tracking-[0.16em] text-text-muted">
                        Телефон
                      </dt>
                      <dd className="mt-1 text-sm font-medium text-text-primary">
                        {form.phone.trim()}
                      </dd>
                    </div>
                    <div className="bg-bg-secondary px-4 py-3.5">
                      <dt className="text-[11px] uppercase tracking-[0.16em] text-text-muted">
                        Способ связи
                      </dt>
                      <dd className="mt-1 text-sm font-medium text-text-primary">
                        {getPreferredChannelLabel(form.channel, channels)}
                      </dd>
                    </div>
                  </dl>

                  <div className="mt-7">
                    <button
                      type="button"
                      onClick={handleReset}
                      className="inline-flex cursor-pointer items-center justify-center rounded-sm border border-border-subtle bg-bg-secondary px-5 py-3 text-sm font-normal text-text-primary transition-colors duration-[300ms] ease-[var(--ease-editorial)] hover:border-border-accent hover:text-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent"
                    >
                      Отправить ещё один вопрос
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
