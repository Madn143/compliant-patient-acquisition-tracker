import type { ReactNode } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';

type HeadingEntry = { id: string; label: string; level: number };

function headingSlug(value: string) {
  return (
    value
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^\p{L}\p{N}\s-]/gu, '')
      .trim()
      .replace(/\s+/g, '-') || 'section'
  );
}

function plainText(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(plainText).join('');
  return '';
}

function collectHeadings(markdown: string): HeadingEntry[] {
  const ids = new Map<string, number>();
  return markdown
    .split(/\r?\n/)
    .flatMap((line) => {
      const match = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line);
      if (!match) return [];
      const label = match[2]
        .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/[`*_~]/g, '')
        .trim();
      const base = headingSlug(label);
      const count = ids.get(base) ?? 0;
      ids.set(base, count + 1);
      return [{ id: count ? `${base}-${count + 1}` : base, label, level: match[1].length }];
    });
}

export function ArticleBody({ markdown }: { markdown: string }) {
  const headings = collectHeadings(markdown);
  let headingIndex = 0;

  function renderHeading(level: number, children: ReactNode) {
    const heading = headings[headingIndex++];
    const label = plainText(children);
    const id = heading?.id ?? headingSlug(label);
    const className = 'scroll-mt-24 font-display font-semibold text-foreground';
    if (level <= 2) {
      return (
        <h2 className={`${className} mt-10 text-2xl`} id={id}>
          {children}
        </h2>
      );
    }
    if (level === 3) {
      return (
        <h3 className={`${className} mt-7 text-xl`} id={id}>
          {children}
        </h3>
      );
    }
    if (level === 4) {
      return (
        <h4 className={`${className} mt-6 text-lg`} id={id}>
          {children}
        </h4>
      );
    }
    if (level === 5) {
      return (
        <h5 className={`${className} mt-5 text-base`} id={id}>
          {children}
        </h5>
      );
    }
    return (
      <h6 className={`${className} mt-4 text-sm`} id={id}>
        {children}
      </h6>
    );
  }

  const components: Components = {
    h1: ({ children }) => renderHeading(1, children),
    h2: ({ children }) => renderHeading(2, children),
    h3: ({ children }) => renderHeading(3, children),
    h4: ({ children }) => renderHeading(4, children),
    h5: ({ children }) => renderHeading(5, children),
    h6: ({ children }) => renderHeading(6, children),
    p: ({ children }) => <p className="my-5 leading-7 text-foreground/90">{children}</p>,
    ul: ({ children }) => <ul className="my-5 list-disc space-y-2 pl-6">{children}</ul>,
    ol: ({ children }) => <ol className="my-5 list-decimal space-y-2 pl-6">{children}</ol>,
    blockquote: ({ children }) => (
      <blockquote className="my-6 border-l-4 border-primary pl-4 text-muted-foreground">
        {children}
      </blockquote>
    ),
    a: ({ children, href }) => (
      <a className="font-medium underline underline-offset-4" href={href}>
        {children}
      </a>
    ),
    code: ({ children }) => (
      <code className="rounded bg-muted px-1.5 py-0.5 text-sm">{children}</code>
    ),
    table: ({ children }) => (
      <div className="my-6 overflow-x-auto rounded-lg border">
        <table className="min-w-full text-left text-sm">{children}</table>
      </div>
    ),
  };

  return (
    <div className="article-markdown">
      <ReactMarkdown skipHtml remarkPlugins={[remarkGfm]} components={components}>
        {markdown}
      </ReactMarkdown>
    </div>
  );
}

export function ArticleTableOfContents({ markdown }: { markdown: string }) {
  const headings = collectHeadings(markdown).filter((heading) => heading.level === 2 || heading.level === 3);
  if (headings.length === 0) return null;

  return (
    <nav aria-label="On this page" className="rounded-xl border bg-card p-5">
      <h2 className="font-semibold">On this page</h2>
      <ol className="mt-3 grid gap-2 text-sm">
        {headings.map((heading) => (
          <li className={heading.level === 3 ? 'pl-4' : ''} key={heading.id}>
            <a className="text-muted-foreground hover:text-primary" href={`#${heading.id}`}>
              {heading.label}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
