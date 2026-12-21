'use client';

import { Children, isValidElement, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import type { Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import bash from 'highlight.js/lib/languages/bash';
import c from 'highlight.js/lib/languages/c';
import makefile from 'highlight.js/lib/languages/makefile';
import perl from 'highlight.js/lib/languages/perl';
import python from 'highlight.js/lib/languages/python';
import tcl from 'highlight.js/lib/languages/tcl';
import verilog from 'highlight.js/lib/languages/verilog';

const LANGUAGE_LABELS: Record<string, string> = {
  verilog: 'SystemVerilog / Verilog',
  tcl: 'Tcl',
  bash: 'Bash',
  python: 'Python',
  perl: 'Perl',
  makefile: 'Makefile',
  c: 'C',
  text: 'Diagram / Notes',
};

const REHYPE_PLUGINS: any[] = [
  [
    rehypeHighlight,
    {
      plainText: ['text'],
      languages: { bash, c, makefile, perl, python, tcl, verilog },
    },
  ],
];

function CodeBlock({ children }: { children?: ReactNode }) {
  const preRef = useRef<HTMLPreElement>(null);
  const [copied, setCopied] = useState(false);

  const child = Children.toArray(children)[0];
  const childClassName =
    isValidElement(child) && typeof (child.props as any)?.className === 'string'
      ? ((child.props as any).className as string)
      : '';
  const langMatch = /language-([\w-]+)/.exec(childClassName);
  const lang = langMatch ? langMatch[1].toLowerCase() : '';
  const label = LANGUAGE_LABELS[lang] ?? (lang ? lang.toUpperCase() : 'Code');

  const handleCopy = async () => {
    const text = preRef.current?.innerText ?? '';
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable (e.g., insecure context) — ignore silently.
    }
  };

  return (
    <div className="my-5 rounded-xl border border-white/10 bg-[#0b1220] overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-4 py-2 bg-white/[0.04] border-b border-white/10">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
          {label}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          aria-label="Copy code"
          className="text-xs font-medium text-gray-300 hover:text-white px-2 py-1 rounded-md hover:bg-white/10 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
        >
          {copied ? 'Copied!' : 'Copy'}
        </button>
      </div>
      <pre ref={preRef} className="overflow-x-auto p-4 text-gray-200">
        {children}
      </pre>
    </div>
  );
}

const components: Components = {
  h1: ({ node, ...props }: any) => (
    <h2 className="mt-8 mb-3 text-2xl font-bold text-white first:mt-0" {...props} />
  ),
  h2: ({ node, ...props }: any) => (
    <h3 className="mt-8 mb-3 text-xl font-bold text-white first:mt-0" {...props} />
  ),
  h3: ({ node, ...props }: any) => (
    <h4 className="mt-6 mb-2 text-base font-semibold text-white" {...props} />
  ),
  h4: ({ node, ...props }: any) => (
    <h5 className="mt-5 mb-2 text-sm font-semibold uppercase tracking-wide text-gray-300" {...props} />
  ),
  p: ({ node, ...props }: any) => (
    <p className="my-3 text-[15px] leading-7 text-gray-300" {...props} />
  ),
  ul: ({ node, ...props }: any) => (
    <ul className="my-3 pl-5 list-disc space-y-1.5 text-[15px] leading-7 text-gray-300 marker:text-blue-400" {...props} />
  ),
  ol: ({ node, ...props }: any) => (
    <ol className="my-3 pl-5 list-decimal space-y-1.5 text-[15px] leading-7 text-gray-300 marker:text-blue-400" {...props} />
  ),
  li: ({ node, ...props }: any) => <li className="pl-1" {...props} />,
  strong: ({ node, ...props }: any) => <strong className="font-semibold text-white" {...props} />,
  em: ({ node, ...props }: any) => <em className="italic text-gray-200" {...props} />,
  a: ({ node, ...props }: any) => (
    <a
      className="text-blue-400 underline underline-offset-2 hover:text-blue-300"
      target="_blank"
      rel="noopener noreferrer"
      {...props}
    />
  ),
  blockquote: ({ node, ...props }: any) => (
    <blockquote
      className="my-4 border-l-2 border-blue-500/60 bg-blue-500/5 py-2 pl-4 pr-3 text-[15px] text-gray-300 rounded-r-lg"
      {...props}
    />
  ),
  hr: () => <hr className="my-6 border-white/10" />,
  table: ({ node, ...props }: any) => (
    <div className="my-5 overflow-x-auto rounded-xl border border-white/10">
      <table className="w-full border-collapse text-left text-sm" {...props} />
    </div>
  ),
  thead: ({ node, ...props }: any) => <thead className="bg-white/[0.05] text-gray-200" {...props} />,
  tbody: ({ node, ...props }: any) => <tbody className="divide-y divide-white/10" {...props} />,
  tr: ({ node, ...props }: any) => <tr {...props} />,
  th: ({ node, ...props }: any) => (
    <th className="px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-gray-300 whitespace-nowrap" {...props} />
  ),
  td: ({ node, ...props }: any) => (
    <td className="px-4 py-2.5 align-top text-gray-300" {...props} />
  ),
  pre: ({ children }: any) => <CodeBlock>{children}</CodeBlock>,
  code: ({ node, className, children, ...props }: any) => {
    const isBlock = typeof className === 'string' && /(language-|hljs)/.test(className);
    if (isBlock) {
      return (
        <code
          className={`${className} block font-mono text-[13px] leading-relaxed`}
          {...props}
        >
          {children}
        </code>
      );
    }
    return (
      <code
        className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[0.85em] text-blue-200"
        {...props}
      >
        {children}
      </code>
    );
  },
};

export function LessonMarkdown({ markdown }: { markdown: string }) {
  return (
    <div className="lesson-prose" data-testid="lesson-markdown">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={REHYPE_PLUGINS}
        components={components}
      >
        {markdown}
      </ReactMarkdown>
    </div>
  );
}
