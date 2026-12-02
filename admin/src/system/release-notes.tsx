import type { ReactNode } from 'react';

interface Section {
  title: string | null;
  items: string[];
  paragraphs: string[];
}

/** Reads the changelog subset we publish: "### Heading", "- item" and plain lines. */
export function parseNotes(notes: string): Section[] {
  const sections: Section[] = [];
  let current: Section | null = null;
  const section = () => {
    if (!current) sections.push((current = { title: null, items: [], paragraphs: [] }));
    return current;
  };

  for (const raw of notes.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const heading = /^#{1,6}\s+(.*)$/.exec(line);
    if (heading) {
      sections.push((current = { title: heading[1] ?? null, items: [], paragraphs: [] }));
    } else if (/^[-*]\s+/.test(line)) {
      section().items.push(line.replace(/^[-*]\s+/, ''));
    } else if (/^\s/.test(raw) && section().items.length > 0) {
      const items = section().items;
      items[items.length - 1] += ` ${line}`;
    } else {
      section().paragraphs.push(line);
    }
  }
  return sections;
}

export const countChanges = (notes: string) => parseNotes(notes).reduce((n, s) => n + s.items.length, 0);

/** Notes come from outside the site, so they become text nodes only, never HTML. */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/).map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={i} className="font-semibold text-foreground">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={i} className="rounded bg-surface-200 px-1 text-12">
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

export function ReleaseNotes({ notes }: { notes: string }) {
  const sections = parseNotes(notes);
  if (sections.length === 0) return <p className="text-13 text-muted-foreground">No release notes were published.</p>;

  return (
    <div className="space-y-3 break-words text-13 text-foreground">
      {sections.map((s, i) => (
        <section key={i} className="space-y-1.5">
          {s.title ? <h3 className="text-13 font-semibold">{s.title}</h3> : null}
          {s.paragraphs.map((p, j) => (
            <p key={j}>{inline(p)}</p>
          ))}
          {s.items.length > 0 ? (
            <ul className="list-disc space-y-1 pl-5">
              {s.items.map((item, j) => (
                <li key={j}>{inline(item)}</li>
              ))}
            </ul>
          ) : null}
        </section>
      ))}
    </div>
  );
}
