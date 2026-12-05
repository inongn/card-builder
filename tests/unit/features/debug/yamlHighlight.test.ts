import { describe, expect, it } from 'vitest';
import { highlightSearchMatch, highlightYAML } from '../../../../src/features/debug/yamlHighlight';

describe('highlightYAML', () => {
  it('wraps keys, strings, numbers, booleans, nulls and comments', () => {
    const html = highlightYAML('# note\nname:\n  nick: "Ada"\nlevel: 3\nok: true\nnothing: null');
    expect(html).toContain('<span class="yaml-comment"># note</span>');
    expect(html).toContain('<span class="yaml-key">name</span>');
    expect(html).toContain('<span class="yaml-string">"Ada"</span>');
    expect(html).toContain('<span class="yaml-number">3</span>');
    expect(html).toContain('<span class="yaml-boolean">true</span>');
    expect(html).toContain('<span class="yaml-null">null</span>');
  });

  it('escapes markup in values, keys and comments', () => {
    const html = highlightYAML('<img src=x onerror=alert(1)>: "<script>"\n# <b>hi</b>');
    expect(html).not.toMatch(/<(img|script|b)\b/);
    expect(html).toContain('&lt;img');
    expect(html).toContain('&lt;script&gt;');
  });

  it('escapes ampersands before adding spans', () => {
    expect(highlightYAML('a: "x &amp; y"')).toContain('x &amp;amp; y');
  });
});

describe('highlightSearchMatch', () => {
  it('wraps matches in text, case-insensitively', () => {
    expect(highlightSearchMatch('Fire bolt', 'BOLT')).toBe('Fire <span class="debug-search-match">bolt</span>');
  });

  it('does not match inside tags or class names', () => {
    const html = highlightYAML('key: 1');
    const out = highlightSearchMatch(html, 'yaml');
    expect(out).toBe(html);
  });

  it('does not split character entities', () => {
    expect(highlightSearchMatch('a &lt; b', 'lt')).toBe('a &lt; b');
    expect(highlightSearchMatch('a &lt; b', 'a')).toContain('<span class="debug-search-match">a</span>');
  });

  it('treats regex characters in the query literally', () => {
    expect(highlightSearchMatch('a.b axb', 'a.b')).toBe('<span class="debug-search-match">a.b</span> axb');
  });

  it('never lets the query produce markup', () => {
    const out = highlightSearchMatch(highlightYAML('x: 1'), '<script>');
    expect(out).not.toContain('<script>');
  });
});
