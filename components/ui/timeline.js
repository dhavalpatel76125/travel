"use client";

// Adapted from the Aceternity UI "Timeline": one entry per item, a sticky title with a dot on the
// left (md and up), and a line on the left that fills with the action colour as you scroll.
// No heading of its own: the section around it renders its h2.

import { useRef, useSyncExternalStore } from "react";
import { motion, useReducedMotion, useScroll } from "motion/react";
import { cn } from "@/lib/utils";

const noopSubscribe = () => () => {};

/**
 * @param {{ data: { id?: string, title: React.ReactNode, content: React.ReactNode }[], className?: string }} props
 */
export function Timeline({ data, className }) {
  const containerRef = useRef(null);
  const reduceMotion = useReducedMotion();
  // false on the server and during hydration, true after: the first client render matches the HTML.
  const hydrated = useSyncExternalStore(noopSubscribe, () => true, () => false);
  // The tip of the line follows the middle of the screen through the list.
  const { scrollYProgress } = useScroll({ target: containerRef, offset: ["start center", "end center"] });
  const still = hydrated && reduceMotion;

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      {/* Track and progress line. Both are sized by CSS (top/bottom), so they follow any change in the
          list's height (resize, fonts, images) with no measuring. With reduced motion, a full static line
          covers the moving one: the CSS variant applies before hydration, the hook after. */}
      <div aria-hidden="true" className="absolute bottom-0 left-[19px] top-5 w-0.5 overflow-hidden rounded-full bg-line">
        <motion.div className="absolute inset-0 origin-top rounded-full bg-action" style={{ scaleY: scrollYProgress }} />
        <div className={cn("absolute inset-0 hidden rounded-full bg-action motion-reduce:block", still && "block")} />
      </div>

      <ol className="relative">
        {data.map((item, index) => (
          <li key={item.id ?? index} className="relative pt-10 first:pt-0 md:flex md:gap-10 md:pt-12">
            <div className="flex items-center gap-4 md:sticky md:top-24 md:w-60 md:shrink-0 md:self-start xl:w-80">
              <span aria-hidden="true" className="relative grid h-10 w-10 shrink-0 place-items-center rounded-full bg-bg">
                <span className="h-3.5 w-3.5 rounded-full border-2 border-action bg-paper" />
              </span>
              <h3 className="h3 text-[26px] font-normal leading-[1.1] tracking-[-0.03em] text-ink md:text-[32px] lg:text-[40px]">
                {item.title}
              </h3>
            </div>
            <div className="mt-4 pl-14 md:mt-0 md:min-w-0 md:flex-1 md:pl-0">{item.content}</div>
          </li>
        ))}
      </ol>
    </div>
  );
}
