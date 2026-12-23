import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { highlightCpp } from './cpp-highlight.js';

/** @param {import('./cpp-highlight.js').Token[]} line */
const kinds = (line) =>
  line.filter((t) => t.text.trim()).map((t) => `${t.kind}:${t.text}`);

describe('highlightCpp', () => {
  it('keeps one entry per source line, without the trailing newline', () => {
    const lines = highlightCpp('int a;\n\nreturn a;\n');
    assert.equal(lines.length, 3);
    assert.deepEqual(lines[1], []);
  });

  it('rebuilds every line exactly', () => {
    const source =
      '#include <bits/stdc++.h>\nint main() { std::sort(a, a + n); } // done\n';
    const lines = highlightCpp(source);
    assert.deepEqual(
      lines.map((line) => line.map((t) => t.text).join('')),
      source.split('\n').slice(0, -1),
    );
  });

  it('marks preprocessor lines, keywords, types, strings and numbers', () => {
    const [include, body] = highlightCpp(
      '#include <vector>\nint x = 42; auto s = "a\\"b";',
    );
    assert.deepEqual(kinds(include), ['preproc:#include <vector>']);
    assert.deepEqual(kinds(body), [
      'type:int',
      'plain:x',
      'plain:=',
      'number:42',
      'plain:;',
      'keyword:auto',
      'plain:s',
      'plain:=',
      'string:"a\\"b"',
      'plain:;',
    ]);
  });

  it('carries a block comment across lines', () => {
    const lines = highlightCpp('a /* one\ntwo */ b');
    assert.deepEqual(kinds(lines[0]), ['plain:a', 'comment:/* one']);
    assert.deepEqual(kinds(lines[1]), ['comment:two */', 'plain:b']);
  });

  it('does not treat # in the middle of a line as a directive', () => {
    assert.deepEqual(kinds(highlightCpp('x # y')[0]), [
      'plain:x',
      'plain:#',
      'plain:y',
    ]);
  });
});
