import { useRef, useState } from "react";
import { ArrowRight, ChevronLeft, Store } from "lucide-react";
import sceneOne from "../assets/illustrations/onboarding/scene-1.svg";
import sceneTwo from "../assets/illustrations/onboarding/scene-2.svg";
import sceneThree from "../assets/illustrations/onboarding/scene-3.svg";

const STORY_SLIDES = [
  {
    id: "campus-life",
    illustration: sceneOne,
    title: "Campus life moves fast.",
    subtitle: "You plan your meals... then everything changes.",
    ctaLabel: "Next",
    showSkip: true,
  },
  {
    id: "food-falls-through",
    illustration: sceneTwo,
    title: "Some days, food just doesn't happen.",
    subtitle: "Busy schedule. Long queues. Money gone faster than expected.",
    ctaLabel: "Next",
    showSkip: true,
  },
  {
    id: "chopbox-sorted",
    illustration: sceneThree,
    title: "ChopBox keeps your meals sorted.",
    subtitle: "Top up. Order anytime. Your food budget stays on track.",
    ctaLabel: "Get started",
    showSkip: false,
  },
];

export default function MicroStoryIntro({ onDone }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const touchStartXRef = useRef(null);
  const activeSlide = STORY_SLIDES[activeIndex];
  const lastSlide = activeIndex === STORY_SLIDES.length - 1;

  function goToSlide(nextIndex) {
    const boundedIndex = Math.max(0, Math.min(STORY_SLIDES.length - 1, nextIndex));
    setActiveIndex(boundedIndex);
  }

  function handleNext() {
    if (lastSlide) {
      onDone?.();
      return;
    }

    goToSlide(activeIndex + 1);
  }

  function handleTouchStart(event) {
    touchStartXRef.current = event.touches[0]?.clientX ?? null;
  }

  function handleTouchEnd(event) {
    const startX = touchStartXRef.current;
    const endX = event.changedTouches[0]?.clientX ?? null;
    touchStartXRef.current = null;

    if (startX == null || endX == null) {
      return;
    }

    const deltaX = endX - startX;

    if (Math.abs(deltaX) < 40) {
      return;
    }

    if (deltaX < 0) {
      goToSlide(activeIndex + 1);
      return;
    }

    goToSlide(activeIndex - 1);
  }

  return (
    <main className="auth-shell story-shell">
      <section className="auth-card story-card">
        <div className="story-topbar">
          <div className="story-topbar-copy">
            <div className="brand-lockup auth-brand story-brand">
              <div className="brand-mark">
                <Store size={18} strokeWidth={2} />
              </div>
              <div>
                <p className="eyebrow">ChopBox</p>
                <h1>Campus meals, on your terms</h1>
              </div>
            </div>
          </div>

          <div className="story-topbar-actions">
            {activeSlide.showSkip ? (
              <button type="button" className="ghost compact-button story-skip" onClick={onDone}>
                Skip
              </button>
            ) : (
              <span className="story-skip-placeholder" aria-hidden="true" />
            )}
          </div>
        </div>

        <div
          className="story-viewport"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <div
            className="story-track"
            style={{ transform: `translateX(-${activeIndex * 100}%)` }}
          >
            {STORY_SLIDES.map((slide, index) => (
              <article
                className={index === activeIndex ? "story-slide active" : "story-slide"}
                key={slide.id}
                aria-hidden={index !== activeIndex}
              >
                <span className="story-slide-index">0{index + 1}</span>
                <div className="story-illustration-shell" aria-hidden="true">
                  <img className="story-illustration" src={slide.illustration} alt="" />
                </div>
                <div className="story-copy">
                  <h2>{slide.title}</h2>
                  <p>{slide.subtitle}</p>
                </div>
                <div className="story-actions">
                  <button
                    type="button"
                    className="ghost compact-button"
                    onClick={() => goToSlide(activeIndex - 1)}
                    disabled={activeIndex === 0}
                    tabIndex={index === activeIndex ? 0 : -1}
                  >
                    <ChevronLeft size={16} strokeWidth={1.9} />
                    Back
                  </button>

                  <button type="button" onClick={handleNext} tabIndex={index === activeIndex ? 0 : -1}>
                    {slide.ctaLabel}
                    {slide.ctaLabel === "Get started" ? <ArrowRight size={16} strokeWidth={1.9} /> : null}
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>

        <div className="story-footer">
          <div className="story-dots" aria-label="Story progress">
            {STORY_SLIDES.map((slide, index) => (
              <button
                key={slide.id}
                type="button"
                className={index === activeIndex ? "story-dot active" : "story-dot"}
                onClick={() => goToSlide(index)}
                aria-label={`Go to slide ${index + 1}`}
              />
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
