import {
  convertInline,
  escapeHtml,
  parseBlocks,
  renderBlock,
  toConfluenceStorage,
  type CodeBlock,
  type HeadingBlock,
  type ListBlock,
  type ParagraphBlock,
  type TableBlock,
} from './storage';

describe('escapeHtml', () => {
  it('escapes the three XHTML-significant characters', () => {
    expect(escapeHtml('a & b < c > d')).toBe('a &amp; b &lt; c &gt; d');
  });

  it('escapes quotes, because the output is also used inside attributes', () => {
    expect(escapeHtml('say "hi" it\'s fine')).toBe('say &quot;hi&quot; it&#39;s fine');
  });

  it('escapes the ampersand before anything else, so it is not double-escaped', () => {
    expect(escapeHtml('&lt;')).toBe('&amp;lt;');
  });
});

describe('convertInline', () => {
  it('renders bold', () => {
    expect(convertInline('a **strong** word')).toBe('a <strong>strong</strong> word');
  });

  it('renders italic', () => {
    expect(convertInline('a *slanted* word')).toBe('a <em>slanted</em> word');
  });

  it('does not let the italic rule consume the asterisks of bold', () => {
    expect(convertInline('**both**')).toBe('<strong>both</strong>');
  });

  it('renders inline code and leaves its contents unformatted', () => {
    expect(convertInline('call `run(cmd)` now')).toBe('call <code>run(cmd)</code> now');
  });

  it('renders links', () => {
    expect(convertInline('see [the docs](https://example.com/a)')).toBe(
      'see <a href="https://example.com/a">the docs</a>',
    );
  });

  it('escapes text inside a link label', () => {
    expect(convertInline('[a & b](https://example.com)')).toBe(
      '<a href="https://example.com">a &amp; b</a>',
    );
  });

  it('escapes an ampersand inside a URL rather than emitting a bare &', () => {
    expect(convertInline('[q](https://example.com/?a=1&b=2)')).toBe(
      '<a href="https://example.com/?a=1&amp;b=2">q</a>',
    );
  });

  it('escapes a quote that would otherwise close the href attribute', () => {
    expect(convertInline('[x](https://example.com/?q="1&b=2)')).not.toContain('href="https://example.com/?q="1');
    expect(convertInline('[x](https://example.com/?q="1&b=2)')).toContain('&quot;');
  });

  it('never emits raw markdown', () => {
    expect(convertInline('**a** *b* `c` [d](https://e.f)')).not.toMatch(/[*`]|\]\(/);
  });
});

describe('parseBlocks', () => {
  it('parses an empty document into no blocks', () => {
    expect(parseBlocks('')).toEqual([]);
    expect(parseBlocks('\n\n  \n')).toEqual([]);
  });

  it('parses a heading with its level', () => {
    expect(parseBlocks('### Title')).toEqual<HeadingBlock[]>([
      { kind: 'heading', level: 3, text: 'Title' },
    ]);
  });

  it('parses a paragraph', () => {
    expect(parseBlocks('one\ntwo')).toEqual<ParagraphBlock[]>([
      { kind: 'paragraph', text: 'one\ntwo' },
    ]);
  });

  it('parses a fenced code block with its language', () => {
    const blocks = parseBlocks('```typescript\nconst a = 1;\n```');
    expect(blocks).toEqual<CodeBlock[]>([{ kind: 'code', language: 'typescript', code: 'const a = 1;' }]);
  });

  it('parses a fenced block with no language as an empty language', () => {
    expect(parseBlocks('```\nplain\n```')).toEqual<CodeBlock[]>([
      { kind: 'code', language: '', code: 'plain' },
    ]);
  });

  it('does not close a fenced block on a tilde fence', () => {
    expect(parseBlocks('```\na\n~~~\nb\n```')).toEqual<CodeBlock[]>([
      { kind: 'code', language: '', code: 'a\n~~~\nb' },
    ]);
  });

  it('parses a bullet list with indent levels', () => {
    const blocks = parseBlocks('- a\n- b\n  - b1\n- c');
    expect(blocks).toEqual<ListBlock[]>([
      {
        kind: 'list',
        ordered: false,
        items: [
          { level: 0, text: 'a' },
          { level: 0, text: 'b' },
          { level: 1, text: 'b1' },
          { level: 0, text: 'c' },
        ],
      },
    ]);
  });

  it('parses an ordered list and remembers that it is ordered', () => {
    const blocks = parseBlocks('1. first\n2. second');
    expect(blocks).toEqual<ListBlock[]>([
      {
        kind: 'list',
        ordered: true,
        items: [
          { level: 0, text: 'first' },
          { level: 0, text: 'second' },
        ],
      },
    ]);
  });

  it('treats a bullet list followed by an ordered list as two blocks', () => {
    const blocks = parseBlocks('- a\n1. b');
    expect(blocks).toHaveLength(2);
    expect(blocks[0]).toEqual(expect.objectContaining({ kind: 'list', ordered: false }));
    expect(blocks[1]).toEqual(expect.objectContaining({ kind: 'list', ordered: true }));
  });

  it('parses a table with a header and rows, dropping the divider row', () => {
    const blocks = parseBlocks('| a | b |\n| --- | --- |\n| 1 | 2 |\n| 3 | 4 |');
    expect(blocks).toEqual<TableBlock[]>([
      { kind: 'table', header: ['a', 'b'], rows: [['1', '2'], ['3', '4']] },
    ]);
  });

  it('does not read a paragraph that merely contains a pipe as a table', () => {
    const blocks = parseBlocks('use a | b for or');
    expect(blocks[0].kind).toBe('paragraph');
  });

  it('keeps a heading from being swallowed by the preceding paragraph', () => {
    const blocks = parseBlocks('intro text\n# Title\nafter');
    expect(blocks.map((block) => block.kind)).toEqual(['paragraph', 'heading', 'paragraph']);
  });
});

describe('renderBlock', () => {
  it('renders a heading as the Confluence heading macro with its level', () => {
    expect(renderBlock({ kind: 'heading', level: 2, text: 'Scope' })).toBe(
      [
        '<ac:structured-macro ac:name="heading">',
        '<ac:parameter ac:name="level">2</ac:parameter>',
        '<ac:plain-text-body><![CDATA[Scope]]></ac:plain-text-body>',
        '</ac:structured-macro>',
        '<br />',
      ].join(''),
    );
  });

  it('renders every heading level from 1 to 6', () => {
    for (const level of [1, 2, 3, 4, 5, 6] as const) {
      expect(renderBlock({ kind: 'heading', level, text: 'H' })).toContain(
        `<ac:parameter ac:name="level">${level}</ac:parameter>`,
      );
    }
  });

  it('renders a code block as the Confluence code macro, preserving the language', () => {
    expect(renderBlock({ kind: 'code', language: 'bash', code: 'npm ci' })).toBe(
      [
        '<ac:structured-macro ac:name="code">',
        '<ac:parameter ac:name="language">bash</ac:parameter>',
        '<ac:plain-text-body><![CDATA[npm ci]]></ac:plain-text-body>',
        '</ac:structured-macro>',
      ].join(''),
    );
  });

  it('omits the language parameter when the fence has no info string', () => {
    expect(renderBlock({ kind: 'code', language: '', code: 'x' })).not.toContain('ac:name="language"');
  });

  it('does not let code inside a fence close the CDATA section', () => {
    const rendered = renderBlock({ kind: 'code', language: 'xml', code: 'a]]>b' });
    expect(rendered).toContain(']]]]><![CDATA[>');
    // Two `]]>` remain: the one inside the split escape and the real terminator
    // at the end. No *unescaped* terminator is left in the middle.
    expect(rendered.match(/]]>/g)).toHaveLength(2);
    expect(rendered).not.toContain('a]]>b');
    expect(rendered).toContain('<![CDATA[a]]]]><![CDATA[>b]]></ac:plain-text-body>');
  });

  it('renders a bullet list as <ul>', () => {
    expect(renderBlock({ kind: 'list', ordered: false, items: [{ level: 0, text: 'a' }] })).toBe(
      '<ul><li>a</li></ul>',
    );
  });

  it('renders an ordered list as <ol>', () => {
    expect(renderBlock({ kind: 'list', ordered: true, items: [{ level: 0, text: 'a' }] })).toBe(
      '<ol><li>a</li></ol>',
    );
  });

  it('nests a deeper item inside its parent', () => {
    const rendered = renderBlock({
      kind: 'list',
      ordered: false,
      items: [
        { level: 0, text: 'a' },
        { level: 1, text: 'a1' },
      ],
    });
    expect(rendered).toBe('<ul><li>a<ul><li>a1</li></ul></li></ul>');
  });

  it('renders a table with a header row of <th> and body rows of <td>', () => {
    const rendered = renderBlock({ kind: 'table', header: ['a', 'b'], rows: [['1', '2']] });
    expect(rendered).toBe(
      '<table><tbody><tr><th><p>a</p></th><th><p>b</p></th></tr>' +
        '<tr><td><p>1</p></td><td><p>2</p></td></tr></tbody></table>',
    );
  });

  it('pads a short row so every row has the header cell count', () => {
    const rendered = renderBlock({ kind: 'table', header: ['a', 'b', 'c'], rows: [['1']] });
    expect(rendered.match(/<td>/g)).toHaveLength(3);
  });

  it('renders a paragraph as <p> with inline formatting applied', () => {
    expect(renderBlock({ kind: 'paragraph', text: 'a **b** c' })).toBe('<p>a <strong>b</strong> c</p>');
  });
});

describe('toConfluenceStorage', () => {
  it('converts a full document without leaving raw markdown behind', () => {
    const markdown = [
      '# Title',
      '',
      'Intro with **bold**, *italic*, `code` and a [link](https://example.com).',
      '',
      '- one',
      '- two',
      '  - nested',
      '',
      '1. first',
      '2. second',
      '',
      '| Field | Value |',
      '| --- | --- |',
      '| a | 1 |',
      '',
      '```bash',
      'npm ci',
      '```',
    ].join('\n');

    const storage = toConfluenceStorage(markdown);

    expect(storage).toContain('<ac:structured-macro ac:name="heading">');
    expect(storage).toContain('<strong>bold</strong>');
    expect(storage).toContain('<em>italic</em>');
    expect(storage).toContain('<code>code</code>');
    expect(storage).toContain('<a href="https://example.com">link</a>');
    expect(storage).toContain('<ul><li>one</li><li>two<ul><li>nested</li></ul></li></ul>');
    expect(storage).toContain('<ol><li>first</li><li>second</li></ol>');
    expect(storage).toContain('<th><p>Field</p></th>');
    expect(storage).toContain('<td><p>1</p></td>');
    expect(storage).toContain('<ac:parameter ac:name="language">bash</ac:parameter>');
    expect(storage).not.toMatch(/^#{1,6}\s/m);
    expect(storage).not.toMatch(/```/);
  });

  it('escapes XML metacharacters in prose', () => {
    const storage = toConfluenceStorage('Use `a && b <tag>` in the query & filter.');
    expect(storage).toContain('<p>Use <code>a &amp;&amp; b &lt;tag&gt;</code> in the query &amp; filter.</p>');
    expect(storage).not.toContain('<tag>');
  });

  it('escapes angle brackets that would otherwise become live HTML', () => {
    const storage = toConfluenceStorage('<script>alert(1)</script>');
    expect(storage).not.toContain('<script>');
    expect(storage).toContain('&lt;script&gt;');
  });

  it('does not reformat markdown syntax found inside a code fence', () => {
    const storage = toConfluenceStorage('```md\n# not a heading\n- not a list\n```');
    expect(storage).toContain('# not a heading');
    expect(storage).toContain('- not a list');
    expect(storage).not.toContain('<ul>');
    expect(storage).not.toContain('ac:name="heading"');
  });

  it('returns an empty string for an empty document', () => {
    expect(toConfluenceStorage('')).toBe('');
  });

  it('is stable across runs, so a re-publish produces an identical diff', () => {
    const markdown = '# T\n\ntext with `code`\n\n- a\n  - b\n';
    expect(toConfluenceStorage(markdown)).toBe(toConfluenceStorage(markdown));
  });
});
