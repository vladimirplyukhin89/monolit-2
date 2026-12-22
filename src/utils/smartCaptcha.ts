const SMARTCAPTCHA_SCRIPT_SRC =
  'https://smartcaptcha.cloud.yandex.ru/captcha.js';
const SCRIPT_LOAD_TIMEOUT_MS = 12_000;
const EXECUTE_TIMEOUT_MS = 90_000;

type SmartCaptchaEvent =
  | 'challenge-visible'
  | 'challenge-hidden'
  | 'network-error'
  | 'javascript-error'
  | 'success'
  | 'token-expired';

interface SmartCaptchaRenderParams {
  readonly sitekey: string;
  readonly callback?: (token: string) => void;
  readonly hl?: 'ru';
  readonly invisible?: boolean;
  readonly hideShield?: boolean;
}

interface SmartCaptchaApi {
  render: (
    container: HTMLElement | string,
    params: SmartCaptchaRenderParams,
  ) => number;
  execute: (widgetId?: number) => void;
  reset: (widgetId?: number) => void;
  destroy: (widgetId?: number) => void;
  getResponse: (widgetId?: number) => string;
  subscribe?: (
    widgetId: number,
    event: SmartCaptchaEvent,
    callback: (...args: unknown[]) => void,
  ) => () => void;
}

declare global {
  interface Window {
    smartCaptcha?: SmartCaptchaApi;
  }
}

export interface InvisibleCaptchaHandle {
  execute: () => Promise<string>;
  reset: () => void;
  destroy: () => void;
}

let scriptLoader: Promise<SmartCaptchaApi> | null = null;

export function getSmartCaptchaSiteKey(): string {
  return (import.meta.env.PUBLIC_SMARTCAPTCHA_SITE_KEY ?? '').trim();
}

export function isLeadSendingEnabled(): boolean {
  return getSmartCaptchaSiteKey() !== '';
}

function getSmartCaptchaApi(): SmartCaptchaApi | null {
  if (typeof window === 'undefined') {
    return null;
  }
  return window.smartCaptcha ?? null;
}

function loadSmartCaptchaScript(): Promise<SmartCaptchaApi> {
  const existing = getSmartCaptchaApi();
  if (existing) {
    return Promise.resolve(existing);
  }

  if (scriptLoader) {
    return scriptLoader;
  }

  scriptLoader = new Promise<SmartCaptchaApi>((resolve, reject) => {
    if (typeof document === 'undefined') {
      reject(new Error('SmartCaptcha is unavailable'));
      return;
    }

    const finish = (): void => {
      const api = getSmartCaptchaApi();
      if (api) {
        resolve(api);
        return;
      }
      scriptLoader = null;
      reject(new Error('SmartCaptcha failed to initialize'));
    };

    const fail = (): void => {
      scriptLoader = null;
      reject(new Error('SmartCaptcha script failed to load'));
    };

    const timeoutId = window.setTimeout(fail, SCRIPT_LOAD_TIMEOUT_MS);
    const currentScript = document.querySelector<HTMLScriptElement>(
      `script[src^="${SMARTCAPTCHA_SCRIPT_SRC}"]`,
    );

    if (currentScript) {
      if (getSmartCaptchaApi()) {
        window.clearTimeout(timeoutId);
        finish();
        return;
      }

      const pollId = window.setInterval(() => {
        if (getSmartCaptchaApi()) {
          window.clearInterval(pollId);
          window.clearTimeout(timeoutId);
          finish();
        }
      }, 50);

      currentScript.addEventListener(
        'load',
        () => {
          window.clearInterval(pollId);
          window.clearTimeout(timeoutId);
          finish();
        },
        { once: true },
      );
      currentScript.addEventListener(
        'error',
        () => {
          window.clearInterval(pollId);
          window.clearTimeout(timeoutId);
          fail();
        },
        { once: true },
      );
      window.setTimeout(() => {
        window.clearInterval(pollId);
      }, SCRIPT_LOAD_TIMEOUT_MS);
      return;
    }

    const script = document.createElement('script');
    script.src = SMARTCAPTCHA_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.addEventListener(
      'load',
      () => {
        window.clearTimeout(timeoutId);
        finish();
      },
      { once: true },
    );
    script.addEventListener(
      'error',
      () => {
        window.clearTimeout(timeoutId);
        fail();
      },
      { once: true },
    );
    document.head.appendChild(script);
  });

  return scriptLoader;
}

export async function renderInvisibleCaptcha(
  container: HTMLElement,
  sitekey: string,
): Promise<InvisibleCaptchaHandle> {
  const api = await loadSmartCaptchaScript();
  let pending:
    | {
        resolve: (token: string) => void;
        reject: (error: Error) => void;
        timeoutId: number;
      }
    | null = null;

  const settle = (callback: () => void): void => {
    if (!pending) {
      return;
    }
    window.clearTimeout(pending.timeoutId);
    pending = null;
    callback();
  };

  const widgetId = api.render(container, {
    sitekey,
    hl: 'ru',
    invisible: true,
    callback: (token: string) => {
      if (!pending) {
        return;
      }
      if (typeof token === 'string' && token.trim() !== '') {
        const resolve = pending.resolve;
        settle(() => resolve(token));
        return;
      }
      const reject = pending.reject;
      settle(() => reject(new Error('SmartCaptcha returned an empty token')));
    },
  });

  const unsubscribers: Array<() => void> = [];
  if (typeof api.subscribe === 'function') {
    unsubscribers.push(
      api.subscribe(widgetId, 'network-error', () => {
        if (!pending) {
          return;
        }
        const reject = pending.reject;
        settle(() => reject(new Error('SmartCaptcha network error')));
      }),
    );
    unsubscribers.push(
      api.subscribe(widgetId, 'javascript-error', () => {
        if (!pending) {
          return;
        }
        const reject = pending.reject;
        settle(() => reject(new Error('SmartCaptcha javascript error')));
      }),
    );
    unsubscribers.push(
      api.subscribe(widgetId, 'challenge-hidden', () => {
        window.setTimeout(() => {
          if (!pending) {
            return;
          }
          const reject = pending.reject;
          settle(() => reject(new Error('SmartCaptcha challenge closed')));
        }, 400);
      }),
    );
  }

  return {
    execute: () =>
      new Promise<string>((resolve, reject) => {
        if (pending) {
          reject(new Error('SmartCaptcha is already running'));
          return;
        }

        api.reset(widgetId);
        pending = {
          resolve,
          reject,
          timeoutId: window.setTimeout(() => {
            if (!pending) {
              return;
            }
            const currentReject = pending.reject;
            settle(() =>
              currentReject(new Error('SmartCaptcha execution timed out')),
            );
          }, EXECUTE_TIMEOUT_MS),
        };

        try {
          api.execute(widgetId);
        } catch (error) {
          const currentReject = pending.reject;
          settle(() =>
            currentReject(
              error instanceof Error
                ? error
                : new Error('SmartCaptcha execute failed'),
            ),
          );
        }
      }),
    reset: () => {
      if (pending) {
        const reject = pending.reject;
        settle(() => reject(new Error('SmartCaptcha reset')));
      }
      api.reset(widgetId);
    },
    destroy: () => {
      if (pending) {
        const reject = pending.reject;
        settle(() => reject(new Error('SmartCaptcha destroyed')));
      }
      unsubscribers.forEach((unsubscribe) => unsubscribe());
      api.destroy(widgetId);
      container.replaceChildren();
    },
  };
}
