import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { useReducedMotion } from "../lib/site";

/**
 * Rotating professional titles. All titles are stacked in one grid cell so the box is
 * always sized by the longest one — no layout jump. ~3s per title; paused for reduced motion
 * (then the first, emphasised title is shown and the rest are listed for screen readers).
 */
// Emphasised title (AI Engineer) is the largest and widest; others are a step smaller and narrower
// so even the longest fits on two lines — keeps the reserved box compact.
const EMPH = "text-[2.6rem] md:text-6xl";
const REG = "text-[1.7rem] md:text-[2.5rem] [font-stretch:108%]";

export function RotatingTitle({ titles }: { titles: { text: string; emphasis: boolean }[] }) {
  const reduced = useReducedMotion();
  const [i, setI] = useState(0);
  useEffect(() => {
    if (reduced || titles.length < 2) return;
    const id = window.setInterval(() => setI((n) => (n + 1) % titles.length), 3000);
    return () => window.clearInterval(id);
  }, [reduced, titles.length]);

  if (!titles.length) return null;
  const current = titles[reduced ? 0 : i];

  return (
    <div className="relative">
      <span className="sr-only">{titles.map((t) => t.text).join(", ")}</span>
      <div aria-hidden="true" className="grid">
        {!reduced &&
          titles.map((t) => (
            <span key={t.text} className={`invisible col-start-1 row-start-1 display leading-[1.08] ${t.emphasis ? EMPH : REG}`}>
              {t.text}
            </span>
          ))}
        <span className="col-start-1 row-start-1 flex items-start overflow-hidden pb-1">
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={current.text}
              initial={reduced ? false : { y: "45%", opacity: 0 }}
              animate={{ y: 0, opacity: 1, transition: { duration: 0.38, ease: [0.2, 0.8, 0.2, 1] } }}
              exit={reduced ? undefined : { y: "-35%", opacity: 0, transition: { duration: 0.2, ease: "easeIn" } }}
              className={`display block leading-[1.08] ${current.emphasis ? `${EMPH} text-brand-ink` : `${REG} text-ink`}`}
            >
              {current.text}
            </motion.span>
          </AnimatePresence>
        </span>
      </div>
      {titles.length > 1 && !reduced && (
        <div className="mt-4 flex gap-1.5" aria-hidden="true">
          {titles.map((t, n) => (
            <span key={t.text} className={`h-1.5 rounded-sm transition-all duration-300 ${n === i ? "w-6 bg-accent" : "w-1.5 bg-line"}`} />
          ))}
        </div>
      )}
    </div>
  );
}
