import { useState, type ReactNode, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import {
  LEAD_FORM_ERROR_SUMMARY,
  getFirstLeadErrorField,
  getLeadFieldError,
  validateLeadContact,
  type LeadContactValues,
  type LeadFieldErrors,
  type LeadFieldName,
} from '../../data/lead';
import {
  PHONE_PLACEHOLDER,
  getNationalDigits,
  isPhoneComplete,
  syncPhoneInput,
} from '../../utils/phone';
import { LeadFormAlert } from './LeadProtection';

/* Классы общие с #portfolio-lead-dialog: состояние ошибки включает aria-invalid. */
export const LEAD_LABEL_CLASS =
  'block text-xs uppercase tracking-[0.16em] text-text-muted';
export const LEAD_INPUT_CLASS =
  'mt-2 w-full rounded-sm border border-border-subtle bg-bg-primary px-4 py-3 text-base text-text-primary placeholder:text-text-muted transition-colors duration-[300ms] ease-[var(--ease-editorial)] focus-visible:border-border-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent aria-[invalid=true]:border-border-danger aria-[invalid=true]:focus-visible:border-border-danger aria-[invalid=true]:focus-visible:ring-danger sm:text-sm';
export const LEAD_FIELD_ERROR_CLASS =
  'mt-1.5 text-xs font-medium leading-5 text-danger';
export const LEAD_CONSENT_CLASS =
  '-mx-3 rounded-sm border border-transparent px-3 py-1.5 transition-colors duration-[300ms] ease-[var(--ease-editorial)] has-[[aria-invalid=true]]:border-border-danger has-[[aria-invalid=true]]:bg-danger-muted';
export const LEAD_CONSENT_LABEL_CLASS =
  'flex cursor-pointer items-start gap-3 text-xs leading-relaxed text-text-secondary';
export const LEAD_CHECKBOX_CLASS =
  'mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-accent';
const CONSENT_LINK_CLASS =
  'underline decoration-border-subtle underline-offset-4 transition-colors duration-[300ms] hover:text-text-primary';

interface LeadErrorState {
  readonly errors: LeadFieldErrors;
  /** Плашка над кнопкой: появляется только после неудачной отправки. */
  readonly isSummaryVisible: boolean;
}

interface LeadSendFailure {
  readonly message: string;
  readonly showPhone: boolean;
}

const NO_ERRORS: LeadErrorState = { errors: {}, isSummaryVisible: false };

function withFieldError(
  state: LeadErrorState,
  field: LeadFieldName,
  message: string | null,
): LeadErrorState {
  if ((state.errors[field] ?? null) === message) {
    return state;
  }
  const errors: LeadFieldErrors = { ...state.errors };
  if (message) {
    errors[field] = message;
  } else {
    delete errors[field];
  }
  return {
    errors,
    isSummaryVisible: state.isSummaryVisible && Object.keys(errors).length > 0,
  };
}

/** Ошибки полей и отправки. Поля ищет по id вида `${idPrefix}-${field}`. */
export function useLeadFormErrors(idPrefix: string) {
  const [state, setState] = useState<LeadErrorState>(NO_ERRORS);
  const [sendFailure, setSendFailure] = useState<LeadSendFailure | null>(null);

  const reset = (): void => {
    setState(NO_ERRORS);
    setSendFailure(null);
  };

  /** Уже показанную ошибку пересчитывает на лету, новую при вводе не создаёт. */
  const handleChange = (
    field: LeadFieldName,
    nextValues: LeadContactValues,
  ): void => {
    setSendFailure(null);
    setState((prev) =>
      prev.errors[field]
        ? withFieldError(prev, field, getLeadFieldError(field, nextValues))
        : prev,
    );
  };

  const handlePhoneIncomplete = (values: LeadContactValues): void => {
    setState((prev) =>
      withFieldError(prev, 'phone', getLeadFieldError('phone', values)),
    );
  };

  /** Показывает все ошибки сразу и ставит фокус на первое поле с ошибкой. */
  const validate = (values: LeadContactValues): boolean => {
    const errors = validateLeadContact(values);
    const firstField = getFirstLeadErrorField(errors);
    if (!firstField) {
      reset();
      return true;
    }

    // Сначала aria-атрибуты, потом фокус: скринридер прочитает поле вместе с ошибкой.
    flushSync(() => {
      setSendFailure(null);
      setState({ errors, isSummaryVisible: true });
    });
    document.getElementById(`${idPrefix}-${firstField}`)?.focus();
    return false;
  };

  const alert: ReactNode = sendFailure ? (
    <LeadFormAlert
      message={sendFailure.message}
      showPhone={sendFailure.showPhone}
    />
  ) : state.isSummaryVisible ? (
    <LeadFormAlert message={LEAD_FORM_ERROR_SUMMARY} />
  ) : null;

  return {
    errors: state.errors,
    alert,
    handleChange,
    handlePhoneIncomplete,
    validate,
    failSend: (message: string, showPhone = true): void =>
      setSendFailure({ message, showPhone }),
    reset,
  };
}

export function LeadNameField({
  id,
  value,
  error,
  placeholder,
  inputRef,
  onChange,
}: {
  readonly id: string;
  readonly value: string;
  readonly error?: string;
  readonly placeholder: string;
  readonly inputRef?: RefObject<HTMLInputElement | null>;
  readonly onChange: (value: string) => void;
}) {
  const errorId = `${id}-error`;

  return (
    <div>
      <label htmlFor={id} className={LEAD_LABEL_CLASS}>
        Ваше имя
      </label>
      <input
        ref={inputRef}
        id={id}
        name="name"
        type="text"
        required
        autoComplete="name"
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className={LEAD_INPUT_CLASS}
      />
      {error && (
        <p id={errorId} className={LEAD_FIELD_ERROR_CLASS}>
          {error}
        </p>
      )}
    </div>
  );
}

export function LeadPhoneField({
  id,
  value,
  error,
  errorSpaceClass = 'min-h-10',
  onChange,
  onIncomplete,
}: {
  readonly id: string;
  readonly value: string;
  readonly error?: string;
  /** Место под текст ошибки: форма не должна сдвигаться при уходе из поля. */
  readonly errorSpaceClass?: string;
  readonly onChange: (value: string) => void;
  readonly onIncomplete: () => void;
}) {
  const errorId = `${id}-error`;

  const handleBlur = (): void => {
    if (getNationalDigits(value) === '') {
      // Остался один код страны: номер не начат, показываем подсказку поля.
      if (value !== '') {
        onChange('');
      }
      return;
    }
    if (!isPhoneComplete(value)) {
      onIncomplete();
    }
  };

  return (
    <div>
      <label htmlFor={id} className={LEAD_LABEL_CLASS}>
        Номер телефона
      </label>
      <input
        id={id}
        name="phone"
        type="tel"
        inputMode="tel"
        required
        autoComplete="tel"
        enterKeyHint="send"
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        value={value}
        onChange={(event) => {
          const { inputType } = event.nativeEvent as InputEvent;
          onChange(syncPhoneInput(event.currentTarget, value, inputType));
        }}
        onBlur={handleBlur}
        placeholder={PHONE_PLACEHOLDER}
        className={LEAD_INPUT_CLASS}
      />
      <p
        id={errorId}
        aria-live="polite"
        className={`${LEAD_FIELD_ERROR_CLASS} ${errorSpaceClass}`}
      >
        {error}
      </p>
    </div>
  );
}

function LeadConsentField({
  id,
  checked,
  error,
  onChange,
  children,
}: {
  readonly id: string;
  readonly checked: boolean;
  readonly error?: string;
  readonly onChange: (checked: boolean) => void;
  readonly children: ReactNode;
}) {
  const errorId = `${id}-error`;

  return (
    <div className={LEAD_CONSENT_CLASS}>
      <label className={LEAD_CONSENT_LABEL_CLASS}>
        <input
          id={id}
          type="checkbox"
          required
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          className={LEAD_CHECKBOX_CLASS}
        />
        <span>{children}</span>
      </label>
      {error && (
        <p id={errorId} className="pb-1 pl-7 text-xs font-medium leading-5 text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

/** Два обязательных согласия: политика и обработка персональных данных. */
export function LeadConsentFields({
  idPrefix,
  values,
  errors,
  onChange,
}: {
  readonly idPrefix: string;
  readonly values: LeadContactValues;
  readonly errors: LeadFieldErrors;
  readonly onChange: (
    field: 'acceptPrivacy' | 'acceptPersonalData',
    checked: boolean,
  ) => void;
}) {
  return (
    <div className="space-y-1">
      <LeadConsentField
        id={`${idPrefix}-acceptPrivacy`}
        checked={values.acceptPrivacy}
        error={errors.acceptPrivacy}
        onChange={(checked) => onChange('acceptPrivacy', checked)}
      >
        Согласен с{' '}
        <a href="/privacy/" className={CONSENT_LINK_CLASS}>
          политикой конфиденциальности
        </a>
      </LeadConsentField>

      <LeadConsentField
        id={`${idPrefix}-acceptPersonalData`}
        checked={values.acceptPersonalData}
        error={errors.acceptPersonalData}
        onChange={(checked) => onChange('acceptPersonalData', checked)}
      >
        Даю{' '}
        <a href="/personal-data/" className={CONSENT_LINK_CLASS}>
          согласие на обработку персональных данных
        </a>
      </LeadConsentField>
    </div>
  );
}
