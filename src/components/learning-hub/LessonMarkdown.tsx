'use client';

import { Children, isValidElement, useCallback, useRef, useState } from 'react';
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
  systemverilog: 'SystemVerilog / Verilog',
  sv: 'SystemVerilog / Verilog',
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
      languages: { bash, c, makefile, perl, python, tcl, verilog, systemverilog: verilog, sv: verilog },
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

/** Interactive quiz state (kept local to the lesson view; server sync via API optional). */
function useQuiz(initialQuestions: QuizQuestion[]) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answered, setAnswered] = useState<Record<string, string>>({});
  const [score, setScore] = useState(0);
  const [showResult, setShowResult] = useState(false);
  const [completedCount, setCompletedCount] = useState(0);

  const question = initialQuestions[currentIndex];
  const total = initialQuestions.length;

  const selectAnswer = useCallback((answer: string | number) => {
    setAnswered(prev => ({ ...prev, [question.id]: String(answer) }));
    if (typeof question.answer === 'number') {
      setScore(prev => prev + (String(question.answer) === String(answer) ? 1 : 0));
    } else {
      setScore(prev => prev + (question.answer.toLowerCase() === String(answer).trim().toLowerCase() ? 1 : 0));
    }
    setShowResult(true);
  }, [question]);

  const next = useCallback(() => {
    setShowResult(false);
    setCurrentIndex(prev => {
      if (prev >= total - 1) {
        setCompletedCount(prev => prev + 1);
        return prev;
      }
      return prev + 1;
    });
  }, [total]);

  const prev = useCallback(() => {
    setShowResult(false);
    setCurrentIndex(prev => Math.max(0, prev - 1));
  }, [total]);

  return {
    question, currentIndex, total, answered, score, showResult,
    completedCount, selectAnswer, next, prev,
  };
}

/** Render a single interactive quiz question with options. */
function QuizQuestionUI({ question }: { question: QuizQuestion; onSelect?: (ans: string | number) => void; onNext?: () => void; onPrev?: () => void }) {
  const { question: q, currentIndex, total, answered, score, showResult, completedCount, selectAnswer, next, prev } = useQuiz([question]);
  const [draft, setDraft] = useState('');

  if (showResult) {
    const isCorrect = answered[q.id] !== undefined && (
      typeof q.answer === 'number'
        ? String(q.answer) === String(answered[q.id])
        : q.answer.toLowerCase() === String(answered[q.id]).trim().toLowerCase()
    );
    return (
      <div className="my-8 p-6 rounded-xl border border-white/10 bg-[#0b1220]">
        <p className="mb-4 text-lg text-white">
          {q.question}
        </p>
        <p className="text-xl font-bold text-green-400">
          Score: {score} / {total}
        </p>
        <p className="text-white">
          {isCorrect
            ? 'Correct ✓' : 'Incorrect ✗ — The correct answer is: ' + (typeof q.answer === 'number' ? `#${q.answer}` : q.answer)}
        </p>
        {!isCorrect && q.explanation && (
          <p className="mt-3 text-sm text-gray-400">{q.explanation}</p>
        )}
        <button
          onClick={next}
          className="mt-4 rounded-lg border border-white/10 px-4 py-2 text-sm font-medium text-blue-300 hover:bg-white/5 hover:text-blue-400 transition-all"
        >
          {completedCount < total - 1 ? 'Next question' : 'Completed'}
        </button>
      </div>
    );
  }

  // MCQ rendering
  if (q.type === 'mcq' && q.options && q.options.length > 0) {
    return (
      <div className="my-6 p-5 rounded-xl border border-white/10 bg-[#0b1220]">
        <p className="mb-4 text-lg text-white">{q.question}</p>
        {q.options.map((option, idx) => (
          <div
            key={idx}
            className={`flex items-center gap-3 p-3 rounded-lg ${
              answered[q.id] === String(idx)
                ? 'border-green-500/40 bg-green-500/10'
                : 'border-white/10 bg-white/5'}
              hover:border-blue-500/40 hover:bg-blue-500/5 transition-all cursor-pointer`}
            onClick={() => selectAnswer(String(idx))}
            role="button"
            aria-label={`Answer ${String.fromCharCode(65 + idx)}`}
          >
            <div className="w-8 h-8 rounded-full border border-white/20 flex items-center justify-center text-xs font-bold text-white">
              {String.fromCharCode(65 + idx)}
            </div>
            <span className="text-sm text-gray-300">{option}</span>
          </div>
        ))}
      </div>
    );
  }

  // True/False
  if (q.type === 'true-false') {
    return (
      <div className="my-6 p-5 rounded-xl border border-white/10 bg-[#0b1220]">
        <p className="mb-4 text-lg text-white">{q.question}</p>
        <div className="grid grid-cols-2 gap-3">
          <button
            className={`rounded-lg border border-white/10 px-4 py-2 text-sm font-medium text-white transition-all ${
              answered[q.id] === 'true'
                ? 'bg-green-500/20 text-green-300 border-green-500/30'
                : 'border-white/10 text-gray-300'}
              hover:bg-green-500/20 hover:text-green-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400`}
            onClick={() => selectAnswer('true')}
            role="button"
            aria-label="True"
          >
            True
          </button>
          <button
            className={`rounded-lg border border-white/10 px-4 py-2 text-sm font-medium text-white transition-all ${
              answered[q.id] === 'false'
                ? 'bg-green-500/20 text-green-300 border-green-500/30'
                : 'border-white/10 text-gray-300'}
              hover:bg-green-500/20 hover:text-green-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400`}
            onClick={() => selectAnswer('false')}
            role="button"
            aria-label="False"
          >
            False
          </button>
        </div>
      </div>
    );
  }

  // Short answer
  return (
    <div className="my-6 p-5 rounded-xl border border-white/10 bg-[#0b1220]">
      <p className="mb-4 text-lg text-white">{q.question}</p>
      <div className="flex gap-3">
        <input
          type="text"
          value={draft}
          onChange={e => setDraft(e.target.value)}
          className="w-full rounded-xl border border-white/10 bg-navy-800 px-4 py-3 text-sm text-white outline-none focus:border-blue-500/60 focus:ring-2 focus:ring-blue-500"
          aria-label="Your answer"
          placeholder="Type your answer..."
        />
        <button
          onClick={() => selectAnswer(draft)}
          className="shrink-0 rounded-lg border border-white/10 px-4 py-2 text-sm font-medium text-blue-300 hover:bg-white/5 hover:text-blue-400 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
        >
          Check
        </button>
      </div>
    </div>
  );
}

/** Render the quiz navigation (Prev / Next / Complete) */
function QuizNav({ total, currentIndex, completedCount, onPrev, onNext }: { total: number; currentIndex: number; completedCount: number; onPrev: () => void; onNext: () => void }) {
  return (
    <div className="my-6 flex gap-3">
      {currentIndex > 0 && (
        <button
          onClick={onPrev}
          className="flex-1 rounded-lg border border-white/10 px-4 py-2 text-sm font-medium text-gray-300 hover:bg-white/5 hover:text-blue-300 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
        >
          Prev
        </button>
      )}
      {completedCount >= total - 1 ? (
        <button
          onClick={onNext}
          className="flex-1 rounded-lg border border-white/10 px-4 py-2 text-sm font-medium text-green-400 bg-green-500/20 hover:bg-green-500/25 transition-all"
        >
          ✓ Completed
        </button>
      ) : currentIndex < total - 1 ? (
        <button
          onClick={onNext}
          className="flex-1 rounded-lg border border-white/10 px-4 py-2 text-sm font-medium text-blue-300 hover:bg-white/5 hover:text-blue-300 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
        >
          Next →
        </button>
      ) : null}
    </div>
  );
}

/** Render a single lab exercise card. */
function LabExerciseUI({ lab }: { lab: LabExercise }) {
  return (
    <div className="my-8 p-6 rounded-xl border border-white/10 bg-[#0b1220]">
      <h4 className="mb-3 text-lg text-white">{lab.title}</h4>
      <p className="mb-4 text-sm text-gray-300">{lab.prompt}</p>
      <details>
        <summary className="text-sm text-blue-400 hover:underline">Solution outline</summary>
        <p className="mt-2 text-gray-300">{lab.solutionOutline}</p>
      </details>
      <details>
        <summary className="text-sm text-blue-400 hover:underline">Rubric</summary>
        <table className="w-full border-collapse text-left text-sm mb-4">
          {lab.rubric.map((c, i) => (
            <tr key={i}>
              <td className="px-4 py-2 font-semibold text-gray-300">{c.criterion}</td>
              <td className="px-4 py-2 text-gray-400">{c.weight}%</td>
            </tr>
          ))}
        </table>
        <p className="mt-2 text-xs text-gray-500">Expected outcome: {lab.expectedOutcome}</p>
      </details>
      {lab.starter && (
        <p className="mt-3 text-xs text-gray-500">Starter file: <a href={lab.starter} target="_blank" className="text-blue-400 underline underline-offset-2">Download</a></p>
      )}
    </div>
  );
}

/** Render glossary terms as a clickable/tappable list with tooltip definitions. */
function GlossaryUI({ terms }: { terms: GlossaryTerm[] }) {
  return (
    <div className="my-6 p-5 rounded-xl border border-white/10 bg-[#0b1220]">
      <h4 className="mb-3 text-lg text-white">Key terms</h4>
      <div className="grid grid-cols-2 gap-2">
        {terms.map((t, i) => (
          <div
            key={i}
            className="rounded-xl border border-blue-500/25 bg-blue-500/10 p-2 text-xs text-blue-300"
            title={t.definition}
          >
            <span className="font-medium">{t.term}</span>: {t.definition.split('.')[0]}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Render a single code example with its metadata. */
function CodeExampleUI({ example }: { example: CodeExampleMeta }) {
  return (
    <div className="my-8 p-5 rounded-xl border border-white/10 bg-[#0b1220]">
      <h4 className="mb-3 text-lg text-white">{example.title}</h4>
      {/* Tool command block */}
      {example.compileWith && example.compileWith.length > 0 && (
        <details>
          <summary className="text-sm text-blue-400 hover:underline">Compile command</summary>
          <pre className="mt-2 text-xs text-gray-300 overflow-x-auto">{example.compileWith.map(c => '```\n' + c + '\n```').join('\n')}</pre>
        </details>
      )}
      {example.runWith && (
        <details>
          <summary className="text-sm text-blue-400 hover:underline">Run command</summary>
          <pre className="mt-2 text-xs text-gray-300 overflow-x-auto">{example.runWith.map(r => '```\n' + r + '\n```').join('\n')}</pre>
        </details>
      )}
      {/* Expected output */}
      {example.expectedOutput && (
        <details>
          <summary className="text-sm text-blue-400 hover:underline">Expected output</summary>
          <pre className="mt-2 text-xs text-gray-300 overflow-x-auto">{example.expectedOutput}</pre>
        </details>
      )}
      {/* Copy code button — rendered via CodeBlock */}
      <CodeBlock
        className="language-systemverilog"
        onCopy={() => {}}
      >
        {example.sourceFile ? `// Source: ${example.sourceFile}` : ''}
      </CodeBlock>
    </div>
  );
}

export function LessonMarkdown({ markdown, academic }: { markdown: string; academic?: TopicAcademicMeta }) {
  return (
    <div className="lesson-prose" data-testid="lesson-markdown">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={REHYPE_PLUGINS}
        components={components}
      >
        {markdown}
      </ReactMarkdown>

      {/* Post-render additions */}
      {academic && (
        <div className="mt-8 p-6 rounded-xl border border-white/10 bg-[#0b1220]">
          {academic.glossary && academic.glossary.length > 0 && <GlossaryUI terms={academic.glossary} />}
          {academic.quiz && academic.quiz.length > 0 && (
            <div>
              <h4 className="mb-4 text-lg text-white">Quiz</h4>
              <QuizNav
                total={academic.quiz.length}
                currentIndex={0}
                completedCount={0}
                onPrev={() => {}}
                onNext={() => {}}
              />
              {academic.quiz.map((q, i) => (
                <QuizQuestionUI key={q.id} question={q} onSelect={() => {}} onNext={() => {}} onPrev={() => {}} />
              ))}
              <QuizNav
                total={academic.quiz.length}
                currentIndex={academic.quiz.length}
                completedCount={academic.quiz.length}
                onPrev={() => {}}
                onNext={() => {}}
              />
            </div>
          )}
          {academic.labs && academic.labs.length > 0 && (
            <div>
              <h4 className="mb-4 text-lg text-white">Labs</h4>
              {academic.labs.map((lab, i) => (
                <LabExerciseUI key={lab.id} lab={lab} />
              ))}
            </div>
          )}
          {academic.examples && academic.examples.length > 0 && (
            <div>
              <h4 className="mb-4 text-lg text-white">Code examples</h4>
              {academic.examples.map((ex, i) => (
                <CodeExampleUI key={ex.id} example={ex} />
              ))}
            </div>
          )}
          {academic.references && academic.references.length > 0 && (
            <div>
              <h4 className="mb-4 text-lg text-white">References</h4>
              <ul className="space-y-2 text-sm text-gray-300 marker:text-blue-400">
                {academic.references.map((ref, i) => (
                  <li key={i}>
                    <span className="font-medium">{ref.title}</span>
                    {ref.url && (
                      <span className="ml-2">
                        <a
                          href={ref.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-400 underline underline-offset-2"
                        >
                          {ref.url}
                        </a>
                      </span>
                    )}
                    {ref.clause && (
                      <span className="ml-2 text-xs text-gray-500">(IEEE 1800-2023 {ref.clause})</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
