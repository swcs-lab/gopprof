import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { cn } from '../lib/utils';

const CORNER = 6;
const DASH = 'repeating-linear-gradient(to top, transparent 0 2px, currentColor 2px 4px)';

function Rail({
  from = 0,
  y,
  visible,
  className,
}: {
  from?: number;
  y: number | null;
  visible: boolean;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const travel = reduced
    ? { duration: 0 }
    : { type: 'spring' as const, stiffness: 420, damping: 34, mass: 0.7 };

  return (
    <motion.span
      aria-hidden
      initial={false}
      animate={{ opacity: visible && y !== null ? 1 : 0 }}
      transition={reduced ? { duration: 0 } : { duration: 0.2 }}
      className={cn('pointer-events-none absolute inset-0', className)}
    >
      <motion.span
        initial={false}
        animate={{ top: from, height: Math.max(0, (y ?? 0) - CORNER - from) }}
        transition={travel}
        style={{ backgroundImage: DASH }}
        className="absolute left-0.5 w-px"
      />
      <motion.svg
        initial={false}
        animate={{ top: (y ?? 0) - CORNER }}
        transition={travel}
        width="12"
        height="7"
        viewBox="0 0 12 7"
        fill="none"
        className="absolute left-0.5"
      >
        <path d="M0.5 0a6 6 0 0 0 6 6H12" stroke="currentColor" strokeDasharray="2 2" />
      </motion.svg>
    </motion.span>
  );
}

export function HookSidebar({
  items,
  label,
  value,
  onChange,
  className,
}: {
  items: string[];
  label?: string;
  value: number;
  onChange: (index: number) => void;
  className?: string;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [centers, setCenters] = useState<number[]>([]);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [pointerInside, setPointerInside] = useState(false);
  const [focusInside, setFocusInside] = useState(false);

  // biome-ignore lint/correctness/useExhaustiveDependencies: remeasure when the item count changes.
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const measure = () =>
      setCenters(itemRefs.current.map((el) => (el ? el.offsetTop + el.offsetHeight / 2 : 0)));
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    return () => observer.disconnect();
  }, [items.length]);

  const activeY = value < 0 ? null : (centers[value] ?? null);
  const hoverY = hoverIndex === null ? null : (centers[hoverIndex] ?? null);
  // above the active row the accent line already covers the span, so draw only the corner
  const hoverFrom =
    activeY !== null && hoverY !== null && hoverY <= activeY
      ? Math.max(0, hoverY - CORNER)
      : (activeY ?? 0);

  return (
    <nav
      aria-label={label}
      onMouseLeave={() => setPointerInside(false)}
      className={cn('flex flex-col', className)}
    >
      {label && (
        <span className="pb-3 pl-0.5 font-mono text-[12px] tracking-[0.2em] text-neutral-500 uppercase dark:text-neutral-400">
          {label}
        </span>
      )}
      <div ref={listRef} className="relative flex flex-col gap-0.5">
        <Rail
          from={hoverFrom}
          y={hoverY}
          visible={(pointerInside || focusInside) && hoverIndex !== value}
          className="text-neutral-300 dark:text-neutral-600"
        />
        <Rail y={activeY} visible={activeY !== null} className="text-blue-600 dark:text-blue-400" />
        {items.map((text, index) => (
          <button
            key={text}
            ref={(el) => {
              itemRefs.current[index] = el;
            }}
            type="button"
            aria-current={index === value ? 'true' : undefined}
            onMouseEnter={() => {
              setHoverIndex(index);
              setPointerInside(true);
            }}
            onFocus={() => {
              setHoverIndex(index);
              setFocusInside(true);
            }}
            onBlur={() => setFocusInside(false)}
            onClick={() => onChange(index)}
            className={cn(
              'rounded-lg py-1.5 pr-2 pl-5 text-left text-[14px] leading-snug transition-colors duration-200 motion-reduce:transition-none',
              index === value
                ? 'text-neutral-900 dark:text-neutral-100'
                : 'text-neutral-500 hover:text-neutral-800 dark:text-neutral-500 dark:hover:text-neutral-200',
            )}
          >
            {text}
          </button>
        ))}
      </div>
    </nav>
  );
}
