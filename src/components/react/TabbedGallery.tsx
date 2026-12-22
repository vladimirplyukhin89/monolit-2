import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';

export interface GallerySlideSpec {
  readonly label: string;
  readonly value: string;
}

export interface GallerySlide {
  readonly id: string;
  readonly imageSrc?: string;
  readonly imageAlt?: string;
  readonly title: string;
  readonly location?: string;
  readonly description: string;
  readonly specs?: readonly GallerySlideSpec[];
  readonly author?: string;
  readonly service?: string;
  readonly date?: string;
  readonly source?: string;
  readonly rating?: number;
  readonly resultNote?: string;
  readonly ctaLabel?: string;
  readonly leadSource?: string;
}

export interface GalleryTab {
  readonly id: string;
  readonly number: string;
  readonly label: string;
  readonly slides: readonly GallerySlide[];
}

export interface TabbedGalleryProps {
  readonly tabs: readonly GalleryTab[];
  readonly variant?: 'works' | 'reviews';
  readonly ariaLabel?: string;
  readonly ctaLabel?: string;
  readonly leadSource?: string;
}

const AUTOPLAY_MS = 5000;

function formatIndex(value: number): string {
  return String(value).padStart(2, '0');
}

function nextAutoplayPosition(
  tabs: readonly GalleryTab[],
  tabIndex: number,
  slideIndex: number,
): { readonly tabIndex: number; readonly slideIndex: number } {
  const currentCount = tabs[tabIndex]?.slides.length ?? 0;
  if (slideIndex + 1 < currentCount) {
    return { tabIndex, slideIndex: slideIndex + 1 };
  }

  if (tabs.length <= 1) {
    return { tabIndex, slideIndex: 0 };
  }

  for (let step = 1; step <= tabs.length; step += 1) {
    const nextTabIndex = (tabIndex + step) % tabs.length;
    if ((tabs[nextTabIndex]?.slides.length ?? 0) > 0) {
      return { tabIndex: nextTabIndex, slideIndex: 0 };
    }
  }

  return { tabIndex, slideIndex: 0 };
}

const SLIDE_FADE_CLASS =
  'motion-reduce:transition-none transition-opacity duration-300 ease-[var(--ease-editorial)]';

function GalleryPhotoFrame({
  slides,
  activeIndex,
  aspectClassName,
  frameClassName,
  badge,
  gradientClassName,
  showArrows,
  onPrev,
  onNext,
}: {
  readonly slides: readonly GallerySlide[];
  readonly activeIndex: number;
  readonly aspectClassName: string;
  readonly frameClassName: string;
  readonly badge?: { readonly number: string; readonly label: string };
  readonly gradientClassName: string;
  readonly showArrows: boolean;
  readonly onPrev: () => void;
  readonly onNext: () => void;
}) {
  return (
    <div className={`relative ${frameClassName}`}>
      {/* Минимальная пропорция кадра; на широком экране колонка растягивается до текста */}
      <div aria-hidden="true" className={`w-full ${aspectClassName}`} />
      <div className="absolute inset-0 overflow-hidden">
        {slides.map((slide, index) => {
          const isActive = index === activeIndex;
          return (
            <div
              key={slide.id}
              inert={!isActive}
              aria-hidden={!isActive}
              className={`absolute inset-0 ${SLIDE_FADE_CLASS} ${
                isActive ? 'z-10 opacity-100' : 'pointer-events-none opacity-0'
              }`}
            >
              {slide.imageSrc && (
                <img
                  src={slide.imageSrc}
                  alt={slide.imageAlt ?? slide.title}
                  width={1280}
                  height={800}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover object-center"
                />
              )}
            </div>
          );
        })}
        <div aria-hidden="true" className={gradientClassName} />
        {badge && (
          <span className="pointer-events-none absolute top-4 left-4 z-10 inline-flex cursor-default items-center gap-2 border border-border-subtle bg-bg-primary/85 px-3 py-1.5 text-[11px] font-medium uppercase leading-none tracking-[0.18em] text-text-secondary backdrop-blur-sm select-none">
            <span className="font-serif text-xs italic text-accent" aria-hidden="true">
              {badge.number}
            </span>
            <span>{badge.label}</span>
          </span>
        )}
        {showArrows && <SlideArrows onPrev={onPrev} onNext={onNext} />}
      </div>
    </div>
  );
}

function SlideArrows({
  onPrev,
  onNext,
}: {
  readonly onPrev: () => void;
  readonly onNext: () => void;
}) {
  const buttonClass =
    'absolute top-1/2 z-20 inline-flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-sm bg-bg-primary/65 text-white backdrop-blur-sm transition-colors duration-[300ms] ease-[var(--ease-editorial)] hover:bg-accent hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent';

  return (
    <>
      <button
        type="button"
        onClick={onPrev}
        aria-label="Назад"
        className={`${buttonClass} left-3 sm:left-4`}
      >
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
          <path d="m15 18-6-6 6-6" />
        </svg>
      </button>
      <button
        type="button"
        onClick={onNext}
        aria-label="Вперёд"
        className={`${buttonClass} right-3 sm:right-4`}
      >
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
          <path d="m9 18 6-6-6-6" />
        </svg>
      </button>
    </>
  );
}

export default function TabbedGallery({
  tabs,
  variant = 'works',
  ariaLabel = 'Галерея',
  ctaLabel = 'Рассчитать похожий объект',
  leadSource = 'landscaping-gallery',
}: TabbedGalleryProps) {
  const instanceId = useId();
  const tabListRef = useRef<HTMLDivElement>(null);
  const [activeTabIndex, setActiveTabIndex] = useState<number>(0);
  const [activeSlideIndex, setActiveSlideIndex] = useState<number>(0);
  const [hoverPaused, setHoverPaused] = useState(false);
  const [autoplayEpoch, setAutoplayEpoch] = useState(0);

  const safeTabIndex =
    tabs.length > 0 ? Math.min(activeTabIndex, tabs.length - 1) : 0;
  const activeTab = tabs[safeTabIndex];
  const slides = activeTab?.slides ?? [];
  const totalSlides = slides.length;
  const safeSlideIndex =
    totalSlides > 0 ? Math.min(activeSlideIndex, totalSlides - 1) : 0;
  const currentSlide = slides[safeSlideIndex];

  const handleTabChange = useCallback((nextTabIndex: number) => {
    setActiveTabIndex(nextTabIndex);
    setActiveSlideIndex(0);
  }, []);

  const handlePrevSlide = useCallback(() => {
    if (totalSlides <= 1) {
      return;
    }
    setActiveSlideIndex((prev) => (prev - 1 + totalSlides) % totalSlides);
    setAutoplayEpoch((value) => value + 1);
  }, [totalSlides]);

  const handleNextSlide = useCallback(() => {
    if (totalSlides <= 1) {
      return;
    }
    setActiveSlideIndex((prev) => (prev + 1) % totalSlides);
    setAutoplayEpoch((value) => value + 1);
  }, [totalSlides]);

  const handleRegionKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        handlePrevSlide();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        handleNextSlide();
      }
    },
    [handleNextSlide, handlePrevSlide],
  );

  const positionRef = useRef({
    tabIndex: safeTabIndex,
    slideIndex: safeSlideIndex,
  });
  positionRef.current = { tabIndex: safeTabIndex, slideIndex: safeSlideIndex };

  useEffect(() => {
    const slideCount = tabs[safeTabIndex]?.slides.length ?? 0;
    if (hoverPaused || (tabs.length <= 1 && slideCount <= 1)) {
      return;
    }

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    const timerId = window.setInterval(() => {
      const next = nextAutoplayPosition(
        tabs,
        positionRef.current.tabIndex,
        positionRef.current.slideIndex,
      );
      setActiveTabIndex(next.tabIndex);
      setActiveSlideIndex(next.slideIndex);
    }, AUTOPLAY_MS);

    return () => {
      window.clearInterval(timerId);
    };
  }, [autoplayEpoch, hoverPaused, safeTabIndex, tabs]);

  useEffect(() => {
    const list = tabListRef.current;
    const selected = list?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!list || !selected) {
      return;
    }

    const listRect = list.getBoundingClientRect();
    const tabRect = selected.getBoundingClientRect();
    const overflowLeft = tabRect.left - listRect.left;
    const overflowRight = tabRect.right - listRect.right;
    if (overflowLeft < 0) {
      list.scrollBy({ left: overflowLeft - 8, behavior: 'smooth' });
    } else if (overflowRight > 0) {
      list.scrollBy({ left: overflowRight + 8, behavior: 'smooth' });
    }
  }, [safeTabIndex]);

  if (!activeTab || !currentSlide) {
    return null;
  }

  const showTabs = tabs.length > 1;
  const panelId = `${instanceId}-panel-${activeTab.id}`;

  return (
    <div
      aria-label={ariaLabel}
      onKeyDown={handleRegionKeyDown}
      onMouseEnter={() => setHoverPaused(true)}
      onMouseLeave={() => setHoverPaused(false)}
      className="border border-border-subtle bg-bg-secondary"
    >
      <p className="sr-only" aria-live="polite">
        {showTabs ? `${activeTab.label}. ` : ''}
        Слайд {formatIndex(safeSlideIndex + 1)} из {formatIndex(totalSlides)}
      </p>
      {/* Верхняя панель: табы категорий или подпись блока */}
      <div className="border-b border-border-subtle bg-bg-elevated px-5 py-4 sm:px-6 lg:px-8">
        {showTabs ? (
          <div
            ref={tabListRef}
            role="tablist"
            aria-label="Категории работ"
            className="flex w-full min-w-0 max-w-full snap-x snap-mandatory items-center gap-2 overflow-x-auto overscroll-x-contain pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] sm:flex-wrap sm:overflow-visible [&::-webkit-scrollbar]:hidden"
          >
            {tabs.map((tab, index) => {
              const isSelected = index === safeTabIndex;
              return (
                <button
                  key={tab.id}
                  id={`${instanceId}-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-controls={`${instanceId}-panel-${tab.id}`}
                  onClick={() => handleTabChange(index)}
                  className={`inline-flex min-h-11 shrink-0 snap-start cursor-pointer items-center gap-2 rounded-sm border px-3.5 py-2 text-xs font-medium transition-colors duration-[300ms] ease-[var(--ease-editorial)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent sm:px-4 sm:text-sm ${
                    isSelected
                      ? 'border-border-accent bg-accent-muted text-accent'
                      : 'border-border-subtle bg-bg-secondary text-text-secondary hover:border-border-accent hover:text-text-primary'
                  }`}
                >
                  <span
                    className="font-serif text-sm italic leading-none text-accent"
                    aria-hidden="true"
                  >
                    {tab.number}
                  </span>
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="flex cursor-default items-center gap-3">
            <span className="font-serif text-base italic leading-none text-accent">
              {activeTab.number}
            </span>
            <span className="h-3.5 w-px bg-border-subtle" aria-hidden="true" />
            <span className="text-xs uppercase tracking-[0.18em] text-text-muted">
              {activeTab.label}
            </span>
          </div>
        )}
      </div>

      {/* Тело слайда: фото заполняет колонку, стрелки живут в одном кадре */}
      <div
        id={panelId}
        role={showTabs ? 'tabpanel' : undefined}
        aria-labelledby={
          showTabs ? `${instanceId}-tab-${activeTab.id}` : undefined
        }
      >
        <div className="grid grid-cols-1 items-stretch lg:grid-cols-12">
          <GalleryPhotoFrame
            slides={slides}
            activeIndex={safeSlideIndex}
            aspectClassName={
              variant === 'works' ? 'aspect-[16/11]' : 'aspect-[16/10]'
            }
            frameClassName={
              variant === 'works'
                ? 'border-b border-border-subtle bg-bg-primary lg:col-span-7 lg:col-start-1 lg:row-start-1 lg:border-b-0'
                : 'order-2 bg-bg-primary lg:order-none lg:col-span-5 lg:col-start-8 lg:row-start-1'
            }
            badge={
              variant === 'works'
                ? { number: activeTab.number, label: activeTab.label }
                : undefined
            }
            gradientClassName={
              variant === 'works'
                ? 'pointer-events-none absolute inset-x-0 top-0 z-10 h-24 bg-gradient-to-b from-bg-primary/65 via-bg-primary/20 to-transparent'
                : 'pointer-events-none absolute inset-x-0 bottom-0 z-10 h-24 bg-gradient-to-t from-bg-primary/80 via-bg-primary/25 to-transparent'
            }
            showArrows={totalSlides > 1}
            onPrev={handlePrevSlide}
            onNext={handleNextSlide}
          />

          <div
            className={
              variant === 'works'
                ? 'lg:col-span-5 lg:col-start-8 lg:row-start-1 lg:border-l lg:border-border-subtle'
                : 'order-1 border-b border-border-subtle lg:order-none lg:col-span-7 lg:col-start-1 lg:row-start-1 lg:border-r lg:border-b-0'
            }
          >
            <div className="grid h-full">
              {variant === 'works'
                ? slides.map((slide, index) => {
                    const isActive = index === safeSlideIndex;
                    return (
                      <div
                        key={`${activeTab.id}-${slide.id}`}
                        inert={!isActive}
                        aria-hidden={!isActive}
                        className={`col-start-1 row-start-1 flex h-full cursor-default flex-col justify-between p-6 sm:p-8 lg:p-10 ${SLIDE_FADE_CLASS} ${
                          isActive
                            ? 'z-10 opacity-100'
                            : 'pointer-events-none opacity-0'
                        }`}
                      >
                        <div>
                          {slide.location && (
                            <p className="text-[11px] uppercase tracking-[0.2em] text-text-muted">
                              {slide.location}
                            </p>
                          )}

                          <h3 className="mt-3 text-2xl font-normal leading-[1.2] tracking-tight text-text-primary sm:text-[1.7rem]">
                            {slide.title}
                          </h3>

                          <p className="mt-4 text-sm leading-relaxed text-text-secondary">
                            {slide.description}
                          </p>

                          {slide.specs && slide.specs.length > 0 && (
                            <dl className="mt-6 grid grid-cols-2 gap-px border border-border-subtle bg-border-subtle">
                              {slide.specs.map((spec) => (
                                <div
                                  key={spec.label}
                                  className="bg-bg-elevated px-4 py-3"
                                >
                                  <dt className="text-[11px] uppercase tracking-[0.16em] text-text-muted">
                                    {spec.label}
                                  </dt>
                                  <dd className="mt-1 text-sm font-medium text-text-primary">
                                    {spec.value}
                                  </dd>
                                </div>
                              ))}
                            </dl>
                          )}
                        </div>

                        <div className="mt-7 border-t border-border-subtle pt-6">
                          <button
                            type="button"
                            data-lead-trigger={slide.leadSource ?? leadSource}
                            className="inline-flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-sm bg-accent px-6 py-3.5 text-sm font-semibold text-white transition-colors duration-[350ms] ease-[var(--ease-editorial)] hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg-secondary sm:w-auto"
                          >
                            <span>{slide.ctaLabel ?? ctaLabel}</span>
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
                        </div>
                      </div>
                    );
                  })
                : slides.map((slide, index) => {
                    const isActive = index === safeSlideIndex;
                    return (
                      <div
                        key={`${activeTab.id}-${slide.id}`}
                        inert={!isActive}
                        aria-hidden={!isActive}
                        className={`col-start-1 row-start-1 flex h-full cursor-default flex-col justify-between p-6 sm:p-8 lg:p-10 ${SLIDE_FADE_CLASS} ${
                          isActive
                            ? 'z-10 opacity-100'
                            : 'pointer-events-none opacity-0'
                        }`}
                      >
                        <div>
                          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
                            <div className="flex items-center gap-2.5">
                              <span className="inline-flex items-center bg-accent-muted px-2.5 py-1 text-[11px] font-medium uppercase leading-none tracking-[0.16em] text-accent select-none">
                                {slide.source ?? 'Проверенный отзыв'}
                              </span>
                              {slide.date && (
                                <span className="text-xs text-text-muted">
                                  {slide.date}
                                </span>
                              )}
                            </div>

                            {typeof slide.rating === 'number' && (
                              <div
                                className="inline-flex items-center gap-1 text-accent"
                                aria-label={`Оценка ${slide.rating} из 5`}
                              >
                                {Array.from({ length: slide.rating }).map(
                                  (_, starIdx) => (
                                    <svg
                                      key={starIdx}
                                      className="h-3.5 w-3.5 fill-current"
                                      viewBox="0 0 20 20"
                                      aria-hidden="true"
                                    >
                                      <path d="M10 1.5l2.47 5.01 5.53.8-4 3.9.94 5.51L10 14.12l-4.94 2.6.94-5.51-4-3.9 5.53-.8L10 1.5z" />
                                    </svg>
                                  ),
                                )}
                              </div>
                            )}
                          </div>

                          <figure className="mt-6">
                            <blockquote className="font-serif text-2xl italic leading-snug text-text-primary sm:text-[1.75rem]">
                              «{slide.description}»
                            </blockquote>

                            <figcaption className="mt-6 flex flex-wrap items-baseline justify-between gap-3 border-t border-border-subtle pt-5">
                              <div>
                                <p className="text-base font-medium text-text-primary">
                                  {slide.author ?? slide.title}
                                </p>
                                {slide.location && (
                                  <p className="mt-0.5 text-xs text-text-muted">
                                    {slide.location}
                                  </p>
                                )}
                              </div>

                              {slide.service && (
                                <p className="text-xs text-text-secondary">
                                  {slide.service}
                                </p>
                              )}
                            </figcaption>
                          </figure>
                        </div>

                        {slide.resultNote && (
                          <p className="mt-6 inline-flex items-center gap-2.5 border-l border-border-accent pl-3.5 text-xs leading-relaxed text-text-primary">
                            <span>{slide.resultNote}</span>
                          </p>
                        )}
                      </div>
                    );
                  })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
