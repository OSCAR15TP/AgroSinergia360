import type { ReactNode } from 'react';

function renderInline(text: string): ReactNode[] {
  const parts: ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={key++} className="font-bold text-earth-900 dark:text-zinc-100">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code key={key++} className="rounded bg-earth-100 px-1 py-0.5 text-xs dark:bg-[#24242b] dark:text-zinc-100">
          {token.slice(1, -1)}
        </code>,
      );
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts;
}

export function AiFormattedText({ text, className = '' }: { text: string; className?: string }) {
  const lines = text.split('\n');
  const blocks: ReactNode[] = [];
  let listType: 'ul' | 'ol' | null = null;
  let listItems: string[] = [];
  let key = 0;

  const flushList = () => {
    if (!listType || listItems.length === 0) {
      listType = null;
      listItems = [];
      return;
    }
    if (listType === 'ul') {
      blocks.push(
        <ul key={key++} className="my-1.5 list-disc space-y-1 pl-5">
          {listItems.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ul>,
      );
    } else {
      blocks.push(
        <ol key={key++} className="my-1.5 list-decimal space-y-1 pl-5">
          {listItems.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ol>,
      );
    }
    listType = null;
    listItems = [];
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    const heading = trimmed.match(/^#{1,3}\s+(.+)/);
    const bullet = trimmed.match(/^[-•*]\s+(.+)/);
    const numbered = trimmed.match(/^\d+[.)]\s+(.+)/);

    if (heading) {
      flushList();
      blocks.push(
        <p key={key++} className="mt-2.5 first:mt-0 font-bold text-earth-900 dark:text-zinc-100">
          {renderInline(heading[1])}
        </p>,
      );
    } else if (bullet) {
      if (listType !== 'ul') flushList();
      listType = 'ul';
      listItems.push(bullet[1]);
    } else if (numbered) {
      if (listType !== 'ol') flushList();
      listType = 'ol';
      listItems.push(numbered[1]);
    } else {
      flushList();
      if (trimmed) {
        blocks.push(
          <p key={key++} className="mb-2 last:mb-0">
            {renderInline(trimmed)}
          </p>,
        );
      }
    }
  }
  flushList();

  return (
    <div className={`text-sm leading-relaxed text-earth-800 dark:text-zinc-200 ${className}`}>
      {blocks}
    </div>
  );
}
