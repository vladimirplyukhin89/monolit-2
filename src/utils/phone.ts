/**
 * Маска и проверка российского номера: `+7 (919) 950-77-22`.
 * Один модуль для React-форм и для обычного скрипта в Portfolio.astro.
 */

const NATIONAL_LENGTH = 10;
/** Длина «+7 (»: левее этой позиции цифр номера нет. */
const PREFIX_LENGTH = 4;

export const PHONE_PLACEHOLDER = '+7 (900) 000-00-00';

export interface PhoneEdit {
  readonly value: string;
  readonly caret: number;
}

function digitsOf(value: string): string {
  return value.replace(/\D/g, '');
}

function hasCountryCode(value: string): boolean {
  return value.trimStart().startsWith('+7');
}

/** Цифры после кода страны. Первая 7 или 8 — это код, а не часть номера. Длину не обрезает. */
export function getNationalDigits(value: string): string {
  const digits = digitsOf(value);
  return /^[78]/.test(digits) ? digits.slice(1) : digits;
}

function formatNational(national: string): string {
  const digits = national.slice(0, NATIONAL_LENGTH);
  let result = `+7 (${digits.slice(0, 3)}`;
  if (digits.length > 3) {
    result += `) ${digits.slice(3, 6)}`;
  }
  if (digits.length > 6) {
    result += `-${digits.slice(6, 8)}`;
  }
  if (digits.length > 8) {
    result += `-${digits.slice(8)}`;
  }
  return result;
}

/** Приводит строку целиком к маске. Без цифр возвращает пустую строку. */
export function formatPhone(value: string): string {
  return digitsOf(value) === '' ? '' : formatNational(getNationalDigits(value));
}

export function isPhoneComplete(value: string): boolean {
  return getNationalDigits(value).length === NATIONAL_LENGTH;
}

/** `+7XXXXXXXXXX` для отправки или null, если номер неполный. */
export function toE164Phone(value: string): string | null {
  return isPhoneComplete(value) ? `+7${getNationalDigits(value)}` : null;
}

/** Позиция курсора сразу после digitCount цифр номера. */
function caretAfterDigits(formatted: string, digitCount: number): number {
  let position = Math.min(PREFIX_LENGTH, formatted.length);
  let seen = 0;
  while (seen < digitCount && position < formatted.length) {
    if (/\d/.test(formatted[position])) {
      seen += 1;
    }
    position += 1;
  }
  return position;
}

function commonPrefixLength(a: string, b: string, limit: number): number {
  let index = 0;
  while (index < limit && a[index] === b[index]) {
    index += 1;
  }
  return index;
}

/**
 * Применяет правку к полю с маской.
 * Сравнивает прежнее значение с сырым, чтобы отличить набор одной цифры от вставки
 * целого номера и удалить соседнюю цифру, если стёрли только скобку или дефис.
 */
export function applyPhoneEdit(
  previous: string,
  raw: string,
  rawCaret: number,
  inputType = '',
): PhoneEdit {
  if (raw === '') {
    return { value: '', caret: 0 };
  }

  if (inputType.startsWith('history')) {
    const value = formatPhone(raw);
    return { value, caret: value.length };
  }

  // Хвост после курсора не менялся. Если это не так, значение заменили целиком (автозаполнение).
  const isLocalEdit = previous.endsWith(raw.slice(rawCaret));
  const caret = isLocalEdit ? rawCaret : raw.length;
  const removedEnd = previous.length - (raw.length - caret);
  const start = commonPrefixLength(previous, raw, Math.min(caret, removedEnd));

  const inserted = raw.slice(start, caret);
  const removed = previous.slice(start, removedEnd);
  let before = digitsOf(previous.slice(PREFIX_LENGTH, Math.max(PREFIX_LENGTH, start)));
  let after = digitsOf(previous.slice(Math.max(PREFIX_LENGTH, removedEnd)));

  if (inserted === '') {
    const removedDigits = digitsOf(
      previous.slice(Math.max(PREFIX_LENGTH, start), Math.max(PREFIX_LENGTH, removedEnd)),
    );
    if (removed !== '' && removedDigits === '') {
      if (inputType.endsWith('Forward')) {
        after = after.slice(1);
      } else {
        before = before.slice(0, -1);
      }
    }
    if (before + after === '') {
      return { value: '', caret: 0 };
    }
    const value = formatNational(before + after);
    return { value, caret: caretAfterDigits(value, before.length) };
  }

  const insertedDigits = digitsOf(inserted);
  // Код страны уже стоит в поле и не был выделен под замену.
  const keepsPrefix = hasCountryCode(previous) && start >= 2;

  if (insertedDigits === '') {
    if (before + after === '' && !keepsPrefix) {
      // «+» оставляем: следующая 7 должна стать кодом страны, а не цифрой номера.
      const value = raw.includes('+') ? '+' : '';
      return { value, caret: value.length };
    }
    const value = before + after === '' ? previous : formatNational(before + after);
    return { value, caret: caretAfterDigits(value, before.length) };
  }

  const startsWithCode = /^[78]/.test(insertedDigits);
  const hasExtraCode =
    startsWithCode &&
    (!keepsPrefix ||
      hasCountryCode(inserted) ||
      insertedDigits.length > NATIONAL_LENGTH);
  const chunk = hasExtraCode ? insertedDigits.slice(1) : insertedDigits;

  // Вставили целый номер: он заменяет всё, что было в поле.
  if (chunk.length >= NATIONAL_LENGTH) {
    const value = formatNational(chunk);
    return { value, caret: value.length };
  }

  // В заполненный номер лишние цифры не попадают.
  const accepted = chunk.slice(0, NATIONAL_LENGTH - before.length - after.length);
  const value = formatNational(before + accepted + after);
  return {
    value,
    caret: caretAfterDigits(value, before.length + accepted.length),
  };
}

/**
 * Обрабатывает событие input: пишет маску и позицию курсора прямо в поле.
 * Возвращает значение, которое нужно запомнить как предыдущее.
 */
export function syncPhoneInput(
  input: HTMLInputElement,
  previous: string,
  inputType?: string,
): string {
  const edit = applyPhoneEdit(
    previous,
    input.value,
    input.selectionStart ?? input.value.length,
    inputType,
  );

  if (input.value !== edit.value) {
    input.value = edit.value;
  }
  if (document.activeElement === input) {
    input.setSelectionRange(edit.caret, edit.caret);
  }

  return edit.value;
}
