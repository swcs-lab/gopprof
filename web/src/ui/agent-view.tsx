import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { cn } from '../lib/utils';

const button =
  'inline-flex min-h-9 items-center rounded-md border px-3 text-[13px] font-medium transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 motion-reduce:transition-none';

export function AgentView() {
  const location = useLocation();
  const navigate = useNavigate();
  const on = new URLSearchParams(location.search).get('view') === 'agent';
  const path = location.pathname.endsWith('/') ? location.pathname.slice(0, -1) : location.pathname;
  const file = path ? `${path}.md` : '/index.md';
  const [markdown, setMarkdown] = useState<string>();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!on) return;
    setMarkdown(undefined);
    fetch(file)
      .then(async (response) => {
        const type = response.headers.get('content-type') ?? '';
        if (!response.ok || type.includes('html')) throw new Error(file);
        setMarkdown(await response.text());
      })
      .catch(() =>
        setMarkdown(
          `# No Markdown version\n\nThis page has no Markdown version. The whole site is summarised at ${window.location.origin}/llms.txt.\n`,
        ),
      );
  }, [on, file]);

  if (!on) return null;
  const copy = async () => {
    if (!markdown) return;
    await navigator.clipboard.writeText(markdown);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };
  return (
    <div
      role="dialog"
      aria-label="Agent view"
      className="fixed inset-0 z-[100] flex flex-col bg-white text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100"
    >
      <header className="flex min-h-14 items-center justify-between gap-3 border-b border-neutral-200 px-4 dark:border-neutral-800">
        <span className="truncate font-mono text-[13px]">
          {file.slice(file.lastIndexOf('/') + 1)}
        </span>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={copy}
            disabled={!markdown}
            className={cn(
              button,
              'border-neutral-300 bg-white text-neutral-800 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200',
            )}
          >
            {copied ? 'Copied' : 'Copy'}
          </button>
          <button
            type="button"
            onClick={() => navigate({ pathname: location.pathname, search: '' })}
            className={cn(button, 'border-blue-700 bg-blue-600 text-white')}
          >
            Back to human
          </button>
        </div>
      </header>
      <pre className="m-0 flex-1 overflow-auto p-4 font-mono text-[13px] leading-[1.9] whitespace-pre-wrap [font-variant-ligatures:none] sm:p-6">
        {markdown ?? 'Loading…'}
      </pre>
    </div>
  );
}
