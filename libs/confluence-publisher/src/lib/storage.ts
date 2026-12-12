/**
 * Markdown to Confluence storage-format (XHTML) conversion.
 *
 * The conversion is hand-rolled on purpose: adding a markdown parser would put
 * a runtime dependency in the publishing path, and the publisher runs in CI
 * where the only thing that matters is that a spec file reaches Confluence
 * byte-for-byte reproducible. Every construct the specs actually use is
 * handled explicitly, and anything unrecognised degrades to a paragraph rather
 * than being dropped.
 *
 * Confluence storage format is XHTML, so all text is escaped. Confluence's
 * parser tolerates unescaped markup in many cases, but unescaped `&` and `<`
 * produce mojibake or swallowed content in the published page, and a spec that
 * documents XML contains both characters by definition.
 */

/** A single paragraph. */
export interface ParagraphBlock {
  readonly kind: 'paragraph';
  readonly text: string;
}

/** Heading depth in markdown/confluence: `#` is 1, `######` is 6. */
export type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;

/** An ATX heading (`#` .. `######`). */
export interface HeadingBlock {
  readonly kind: 'heading';
  /** 1 through 6, clamped: `#` alone with no space is not a heading. */
  readonly level: HeadingLevel;
  readonly text: string;
}

/** A fenced code block, rendered as the Confluence `code` macro. */
export interface CodeBlock {
  readonly kind: 'code';
  /** The info string after the opening fence; empty when absent. */
  readonly language: string;
  readonly code: string;
}

/** One list item. Nesting is expressed by `level`, not by nesting objects. */
export interface ListItem {
  /** Indentation depth, where 0 is a top-level item. */
  readonly level: number;
  readonly text: string;
}

/** A bullet or ordered list, flattened with per-item indent levels. */
export interface ListBlock {
  readonly kind: 'list';
  readonly ordered: boolean;
  readonly items: readonly ListItem[];
}

/** A pipe table. `header` is always present; `rows` may be empty. */
export interface TableBlock {
  readonly kind: 'table';
  readonly header: readonly string[];
  readonly rows: readonly (readonly string[])[];
}

export type StorageBlock = ParagraphBlock | HeadingBlock | CodeBlock | ListBlock | TableBlock;

/** Matches `- `, `* ` and `+ ` bullets. */
const BULLET = /^(\s*)[-*+][ \t]+(.*)$/;

/** Matches `1. ` style ordered markers, capturing the marker width. */
const ORDERED = /^(\s*)(\d+)[.)][ \t]+(.*)$/;

/** Matches the `| --- | :--: |` separator row that introduces a table. */
const TABLE_DIVIDER = /^\s*\|?[\s:|-]*-[\s:|-]*\|?\s*$/;

/** Two spaces of indent per nesting level, the markdown convention in specs. */
const INDENT_STEP = 2;

/**
 * Escapes text for inclusion in XHTML content.
 *
 * Quotes are escaped as well as `&`, `<` and `>` because the result is also
 * used inside attribute values (`href`), and an unescaped quote there closes
 * the attribute and turns the rest of the document into attribute soup.
 */
export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Wraps text in a CDATA section that cannot be terminated from the inside.
 *
 * A fenced block containing `]]>` (a nested CDATA terminator, common in
 * TypeScript generics and XSLT samples) would otherwise end the section early
 * and corrupt the whole page. The `]]]]><![CDATA[>` split is the standard
 * XHTML-idiom escape.
 */
function cdata(text: string): string {
  return `<![CDATA[${text.replace(/]]>/g, ']]]]><![CDATA[>')}]]>`;
}

/**
 * Converts inline markdown within a single line of text.
 *
 * Code spans are extracted first so that markdown characters inside them
 * (`**`, `*`, `[`) survive verbatim instead of being reinterpreted as
 * formatting. Escaping then happens before formatting, so no replacement can
 * ever reintroduce an unescaped `&` or `<`.
 */
export function convertInline(text: string): string {
  const parts: string[] = [];
  const codeSpan = /`([^`]+)`/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = codeSpan.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(formatPlainText(text.slice(lastIndex, match.index)));
    }
    parts.push(`<code>${escapeHtml(match[1])}</code>`);
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < text.length) {
    parts.push(formatPlainText(text.slice(lastIndex)));
  }

  return parts.join('');
}

/**
 * Escapes and then applies the non-code inline formatting.
 *
 * Bold is replaced before italic so that `**bold**` never has its inner
 * asterisks consumed by the italic rule and turned into nested emphasis.
 */
function formatPlainText(raw: string): string {
  return escapeHtml(raw)
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/(^|\s)_([^_]+)_(?=\s|$|[.,;:!?])/g, '$1<em>$2</em>');
}

/** True when a line closes or opens a fenced code block. */
function isFence(line: string): boolean {
  return /^\s*```/.test(line);
}

/** Extracts the info string (language) from a fence line. */
function fenceLanguage(line: string): string {
  return line.replace(/^\s*```/, '').trim();
}

/** True when `line` begins a markdown block other than a paragraph. */
function isBlockStart(lines: readonly string[], index: number): boolean {
  const line = lines[index];
  if (line.trim() === '') return false;
  if (isFence(line)) return true;
  if (/^#{1,6}\s+/.test(line)) return true;
  if (BULLET.test(line) || ORDERED.test(line)) return true;
  if (line.includes('|')) {
    const next = index + 1 < lines.length ? lines[index + 1] : '';
    return TABLE_DIVIDER.test(next) && next.includes('-');
  }
  return false;
}

/** Splits a table row into trimmed cells, dropping the empty edge cells. */
function splitRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

/**
 * Groups indented list items into a tree so nested bullets render as nested
 * `<ul>`/`<ol>` elements instead of a flat list with literal whitespace.
 *
 * Deeper items attach to the most recent shallower sibling; an item that jumps
 * more than one level is clamped, because markdown that skips levels is still
 * legal and must not be silently dropped.
 */
function nestListItems(items: readonly ListItem[]): ListNode[] {
  const roots: ListNode[] = [];
  const stack: { readonly node: ListNode; readonly level: number }[] = [];

  for (const item of items) {
    const node: ListNode = { text: item.text, children: [] };
    while (stack.length > 0 && stack[stack.length - 1].level >= item.level) {
      stack.pop();
    }
    const parent = stack[stack.length - 1];
    if (parent === undefined) {
      roots.push(node);
    } else {
      parent.node.children.push(node);
    }
    stack.push({ node, level: item.level });
  }

  return roots;
}

/** Internal recursive shape produced by `nestListItems`. */
interface ListNode {
  text: string;
  children: ListNode[];
}

/** Renders one nested list level. */
function renderListNodes(nodes: readonly ListNode[], ordered: boolean): string {
  const tag = ordered ? 'ol' : 'ul';
  const items = nodes
    .map((node) => {
      const children =
        node.children.length > 0 ? renderListNodes(node.children, ordered) : '';
      return `<li>${convertInline(node.text)}${children}</li>`;
    })
    .join('');
  return `<${tag}>${items}</${tag}>`;
}

/**
 * Parses markdown into a flat list of blocks.
 *
 * Exported and separately tested because every downstream mistake in this file
 * shows up here first: a heading swallowed into a paragraph, or a fenced block
 * that never closes and swallows the rest of the spec.
 */
/** Maps a run of `#` characters (1 to 6, per the heading regex) to its level. */
function toHeadingLevel(hashes: string): HeadingLevel {
  switch (hashes.length) {
    case 1:
      return 1;
    case 2:
      return 2;
    case 3:
      return 3;
    case 4:
      return 4;
    case 5:
      return 5;
    default:
      return 6;
  }
}

export function parseBlocks(markdown: string): StorageBlock[] {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks: StorageBlock[] = [];

  let index = 0;
  while (index < lines.length) {
    const line = lines[index];

    if (line.trim() === '') {
      index += 1;
      continue;
    }

    if (isFence(line)) {
      const language = fenceLanguage(line);
      const body: string[] = [];
      index += 1;
      while (index < lines.length && !isFence(lines[index])) {
        body.push(lines[index]);
        index += 1;
      }
      // Skip the closing fence when there is one; an unclosed fence simply
      // consumes the remainder, which is what a markdown renderer does too.
      if (index < lines.length) index += 1;
      blocks.push({ kind: 'code', language, code: body.join('\n') });
      continue;
    }

    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    if (heading !== null) {
      blocks.push({ kind: 'heading', level: toHeadingLevel(heading[1]), text: heading[2].trim() });
      index += 1;
      continue;
    }

    const bullet = BULLET.exec(line);
    const ordered = ORDERED.exec(line);
    if (bullet !== null || ordered !== null) {
      const isOrdered = bullet === null;
      // Capture group 2 is the text for a bullet (`- x`), group 3 for an
      // ordered marker (`1. x`), so the group index follows the marker kind.
      const indent = (bullet ?? (ordered as RegExpExecArray))[1].replace(/\t/g, '  ').length;
      const text = bullet !== null ? bullet[2] : (ordered as RegExpExecArray)[3];
      const items: ListItem[] = [
        { level: Math.max(0, Math.floor(indent / INDENT_STEP)), text: text.trim() },
      ];
      index += 1;
      while (index < lines.length) {
        const nextBullet = BULLET.exec(lines[index]);
        const nextOrdered = ORDERED.exec(lines[index]);
        const nextIsOrdered = nextBullet === null;
        if (nextBullet === null && nextOrdered === null) break;
        // A bullet list directly followed by an ordered list is two blocks,
        // not one: Confluence would otherwise nest the second inside the first.
        if (nextIsOrdered !== isOrdered) break;
        const match = (nextBullet ?? nextOrdered) as RegExpExecArray;
        items.push({
          level: Math.max(0, Math.floor(match[1].replace(/\t/g, '  ').length / INDENT_STEP)),
          text: match[nextIsOrdered ? 3 : 2].trim(),
        });
        index += 1;
      }
      blocks.push({ kind: 'list', ordered: isOrdered, items });
      continue;
    }

    if (line.includes('|') && index + 1 < lines.length && TABLE_DIVIDER.test(lines[index + 1])) {
      const header = splitRow(line);
      const rows: string[][] = [];
      index += 2;
      while (index < lines.length && lines[index].includes('|') && lines[index].trim() !== '') {
        rows.push(splitRow(lines[index]));
        index += 1;
      }
      blocks.push({ kind: 'table', header, rows });
      continue;
    }

    const paragraph: string[] = [];
    while (index < lines.length && !isBlockStart(lines, index)) {
      paragraph.push(lines[index].trim());
      index += 1;
    }
    blocks.push({ kind: 'paragraph', text: paragraph.join('\n') });
  }

  return blocks;
}

/**
 * Renders one block to Confluence storage format.
 *
 * Headings and code blocks become structured macros rather than raw `<hN>` /
 * `<pre>` tags: those tags are stripped or re-interpreted by the Confluence
 * editor on the next manual save, which silently converts the published page
 * back into editor markup and loses the syntax highlighting parameter.
 */
export function renderBlock(block: StorageBlock): string {
  switch (block.kind) {
    case 'heading':
      return [
        '<ac:structured-macro ac:name="heading">',
        `<ac:parameter ac:name="level">${block.level}</ac:parameter>`,
        `<ac:plain-text-body>${cdata(convertInline(block.text))}</ac:plain-text-body>`,
        '</ac:structured-macro>',
        '<br />',
      ].join('');
    case 'code': {
      const language = block.language.split(/\s+/)[0];
      const parameter =
        language === '' ? '' : `<ac:parameter ac:name="language">${escapeHtml(language)}</ac:parameter>`;
      return [
        '<ac:structured-macro ac:name="code">',
        parameter,
        `<ac:plain-text-body>${cdata(block.code)}</ac:plain-text-body>`,
        '</ac:structured-macro>',
      ].join('');
    }
    case 'list':
      return renderListNodes(nestListItems(block.items), block.ordered);
    case 'table': {
      const head = block.header
        .map((cell) => `<th><p>${convertInline(cell)}</p></th>`)
        .join('');
      const body = block.rows
        .map(
          (row) =>
            `<tr>${row
              // A short row is padded rather than dropped: Confluence rejects a
              // table whose rows have differing cell counts.
              .concat(Array.from({ length: Math.max(0, block.header.length - row.length) }, () => ''))
              .map((cell) => `<td><p>${convertInline(cell)}</p></td>`)
              .join('')}</tr>`,
        )
        .join('');
      return `<table><tbody><tr>${head}</tr>${body}</tbody></table>`;
    }
    case 'paragraph':
      return `<p>${convertInline(block.text)}</p>`;
    default:
      // Exhaustiveness guard: adding a `StorageBlock` variant without a case
      // above fails here at runtime (and at compile time under `strict`, where
      // `block` narrows to `never` and this becomes unreachable but checked).
      throw new Error(`Unsupported storage block kind: ${(block as StorageBlock).kind}`);
  }
}

/**
 * Converts a markdown document to Confluence storage-format XHTML.
 *
 * Newlines separate the blocks because Confluence storage is XHTML, where
 * whitespace between elements is insignificant; without a separator the
 * concatenation of `</p><p>` style output is still valid, but a missing one
 * inside a table or macro body renders as a single run-on paragraph.
 */
export function toConfluenceStorage(markdown: string): string {
  return parseBlocks(markdown).map(renderBlock).join('\n');
}
