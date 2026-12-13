import { cn } from '../lib/utils';

const steam =
  'transition-[transform,opacity] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] opacity-40 group-hover:-translate-y-[2px] group-hover:opacity-100 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0';

export function CoffeeButton({ className }: { className?: string }) {
  return (
    <a
      href="https://buymeacoffee.com/atharvamhaz"
      className={cn(
        'landing-button group gap-2.5! text-[var(--landing-ink)] no-underline!',
        className,
      )}
    >
      <svg
        viewBox="0 0 24 24"
        width="18"
        height="18"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="shrink-0 overflow-visible text-[var(--landing-accent)]"
      >
        <path d="M6 2v2" className={steam} />
        <path d="M10 2v2" className={cn(steam, 'delay-[40ms]')} />
        <path d="M14 2v2" className={cn(steam, 'delay-[80ms]')} />
        <path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1" />
      </svg>
      <span>Buy me a coffee</span>
    </a>
  );
}
