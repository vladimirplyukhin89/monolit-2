import { useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { SITE } from '../../data/site';
import { MESSENGER_LINKS } from '../../data/navigation';
import {
  getSmartCaptchaSiteKey,
  isLeadSendingEnabled,
  renderInvisibleCaptcha,
  type InvisibleCaptchaHandle,
} from '../../utils/smartCaptcha';
import { LEAD_ERROR_SEND } from '../../utils/sendLead';

export { isLeadSendingEnabled };

export const LEAD_ALERT_CLASS =
  'flex animate-fade-in cursor-default items-start gap-3 border border-border-danger bg-danger-muted px-4 py-3 text-sm font-semibold leading-relaxed text-danger';

const NOTICE_HREF = 'https://yandex.ru/legal/smartcaptcha_notice/';

export function LeadCaptchaNotice() {
  return (
    <p className="cursor-default text-[11px] leading-relaxed text-text-muted">
      Форма защищена Yandex SmartCaptcha. Сервис обрабатывает технические данные
      по{' '}
      <a
        href={NOTICE_HREF}
        target="_blank"
        rel="noopener noreferrer"
        className="underline decoration-border-subtle underline-offset-4 transition-colors duration-[300ms] hover:text-text-primary"
      >
        уведомлению Яндекса
      </a>
      .
    </p>
  );
}

export function LeadHoneypotField({
  id,
  value,
  onChange,
}: {
  readonly id: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
}) {
  return (
    <div className="absolute -left-[10000px] h-px w-px overflow-hidden" aria-hidden="true">
      <label htmlFor={id}>Не заполняйте это поле</label>
      <input
        id={id}
        type="text"
        name="honeypot"
        tabIndex={-1}
        autoComplete="off"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

export function LeadCaptchaContainer({
  containerRef,
}: {
  readonly containerRef: RefObject<HTMLDivElement | null>;
}) {
  return <div ref={containerRef} className="h-0 overflow-hidden" />;
}

export function LeadContactFallback({
  intro = 'Онлайн-заявка сейчас недоступна. Позвоните или напишите в мессенджер — данные формы туда не передаются.',
}: {
  readonly intro?: string;
}) {
  return (
    <div className="space-y-3 border border-border-subtle bg-bg-elevated px-4 py-3.5">
      <p className="cursor-default text-sm leading-relaxed text-text-secondary">
        {intro}
      </p>
      <a
        href={SITE.phoneHref}
        className="inline-flex text-base font-medium text-text-primary transition-colors duration-[300ms] hover:text-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent"
      >
        {SITE.phoneDisplay}
      </a>
      <div className="flex flex-wrap gap-2">
        {MESSENGER_LINKS.map((messenger) => (
          <a
            key={messenger.id}
            href={messenger.href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center rounded-sm border border-border-subtle bg-bg-primary px-3.5 py-2 text-xs font-medium text-text-secondary transition-colors duration-[300ms] hover:border-border-accent hover:text-text-primary focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent"
          >
            {messenger.shortLabel}
          </a>
        ))}
      </div>
    </div>
  );
}

export function LeadFormAlert({
  message,
  showPhone = false,
}: {
  readonly message: string;
  /** Только для сбоев отправки: рядом с ошибкой ввода телефон компании сбивает с толку. */
  readonly showPhone?: boolean;
}): ReactNode {
  return (
    <div role="alert" className={LEAD_ALERT_CLASS}>
      <svg
        className="mt-0.5 h-5 w-5 shrink-0"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7.5v5" />
        <path d="M12 16.2v.1" />
      </svg>
      <p>
        {message}
        {showPhone && (
          <>
            {' '}
            <a
              href={SITE.phoneHref}
              className="whitespace-nowrap underline underline-offset-4"
            >
              {SITE.phoneDisplay}
            </a>
          </>
        )}
      </p>
    </div>
  );
}

export function useInvisibleLeadCaptcha() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const handleRef = useRef<InvisibleCaptchaHandle | null>(null);

  useEffect(() => {
    return () => {
      handleRef.current?.destroy();
      handleRef.current = null;
    };
  }, []);

  const execute = async (): Promise<string> => {
    const sitekey = getSmartCaptchaSiteKey();
    const container = containerRef.current;
    if (!sitekey || !container) {
      throw new Error(LEAD_ERROR_SEND);
    }

    if (!handleRef.current) {
      handleRef.current = await renderInvisibleCaptcha(container, sitekey);
    }

    try {
      return await handleRef.current.execute();
    } catch (error) {
      handleRef.current?.destroy();
      handleRef.current = null;
      throw error;
    }
  };

  const reset = (): void => {
    handleRef.current?.reset();
  };

  const destroy = (): void => {
    handleRef.current?.destroy();
    handleRef.current = null;
  };

  return { containerRef, execute, reset, destroy };
}
