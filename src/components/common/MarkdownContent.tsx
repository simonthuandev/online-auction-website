import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

export interface MarkdownContentProps {
  content: string;
  compact?: boolean;
  className?: string;
}

function isSafeHttpUrl(rawHref?: string): boolean {
  if (!rawHref) return false;
  try {
    const parsed = new URL(rawHref);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export const MarkdownContent: React.FC<MarkdownContentProps> = ({
  content,
  compact = false,
  className = '',
}) => {
  const normalized = content?.trim() ?? '';

  if (!normalized) {
    return (
      <p className="text-sm text-muted">Chưa có mô tả cho sản phẩm này.</p>
    );
  }

  return (
    <div
      className={`${
        compact
          ? 'relative max-h-[5.25rem] overflow-hidden text-sm sm:text-[15px] text-ink leading-relaxed'
          : 'text-sm sm:text-[15px] text-ink leading-relaxed space-y-3'
      } ${className}`}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h3
              className={
                compact
                  ? 'font-semibold text-ink'
                  : 'text-base sm:text-lg font-bold text-ink mt-3 first:mt-0'
              }
            >
              {children}
            </h3>
          ),
          h2: ({ children }) => (
            <h4
              className={
                compact
                  ? 'font-semibold text-ink'
                  : 'text-sm sm:text-base font-bold text-ink mt-2.5 first:mt-0'
              }
            >
              {children}
            </h4>
          ),
          h3: ({ children }) => (
            <h5
              className={
                compact
                  ? 'font-semibold text-ink'
                  : 'text-sm font-semibold text-ink mt-2 first:mt-0'
              }
            >
              {children}
            </h5>
          ),
          p: ({ children }) => (
            <p className={compact ? 'mb-1 last:mb-0' : 'leading-relaxed'}>
              {children}
            </p>
          ),
          ul: ({ children }) => (
            <ul
              className={
                compact
                  ? 'list-disc pl-4 space-y-0.5'
                  : 'list-disc pl-5 space-y-1'
              }
            >
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol
              className={
                compact
                  ? 'list-decimal pl-4 space-y-0.5'
                  : 'list-decimal pl-5 space-y-1'
              }
            >
              {children}
            </ol>
          ),
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          blockquote: ({ children }) => (
            <blockquote className="border-l-2 border-primary/60 pl-3 py-0.5 text-muted italic bg-surface-low/80 rounded-r">
              {children}
            </blockquote>
          ),
          code: ({ children }) => (
            <code className="px-1.5 py-0.5 rounded bg-surface-low border border-hairline font-mono text-xs text-ink">
              {children}
            </code>
          ),
          strong: ({ children }) => (
            <strong className="font-semibold text-ink">{children}</strong>
          ),
          a: ({ href, children }) => {
            if (!isSafeHttpUrl(href)) {
              return <span className="underline text-muted">{children}</span>;
            }
            return (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline hover:text-primary-hover break-all"
              >
                {children}
              </a>
            );
          },
          table: ({ children }) => (
            <div className="overflow-x-auto my-2 border border-hairline rounded-lg">
              <table className="w-full text-xs sm:text-sm text-left border-collapse">
                {children}
              </table>
            </div>
          ),
          th: ({ children }) => (
            <th className="px-3 py-2 bg-surface-low border-b border-hairline font-semibold text-ink">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="px-3 py-1.5 border-b border-hairline text-ink">
              {children}
            </td>
          ),
        }}
      >
        {normalized}
      </ReactMarkdown>

      {compact && (
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-5 bg-gradient-to-t from-surface to-transparent"
          aria-hidden="true"
        />
      )}
    </div>
  );
};
