// A small C++ highlighter for reading code, not for judging it: grading uses the
// backend tokenizer. It only needs to colour comments, strings, keywords and numbers.

/** @typedef {'plain' | 'comment' | 'string' | 'number' | 'keyword' | 'type' | 'preproc'} TokenKind */
/** @typedef {{ text: string, kind: TokenKind }} Token */

const KEYWORDS = new Set(
  `alignas alignof and asm auto break case catch class const consteval constexpr constinit
  const_cast continue co_await co_return co_yield decltype default delete do dynamic_cast
  else enum explicit export extern false for friend goto if inline mutable namespace new
  noexcept not nullptr operator or private protected public register reinterpret_cast
  return sizeof static static_assert static_cast struct switch template this throw true
  try typedef typeid typename union using virtual volatile while`.split(/\s+/),
);

const TYPES = new Set(
  `bool char char8_t char16_t char32_t double float int long short signed unsigned void
  wchar_t size_t string vector map set pair array deque queue stack`.split(
    /\s+/,
  ),
);

/**
 * @param {string} source
 * @returns {Token[][]} one token list per line of the source
 */
export function highlightCpp(source) {
  /** @type {Token[]} */
  const tokens = [];
  let i = 0;
  let atLineStart = true;

  /** @param {number} end @param {TokenKind} kind */
  const push = (end, kind) => {
    tokens.push({ text: source.slice(i, end), kind });
    i = end;
  };

  while (i < source.length) {
    const ch = source[i];
    const next = source[i + 1];

    if (ch === '\n') {
      push(i + 1, 'plain');
      atLineStart = true;
      continue;
    }
    if (ch === ' ' || ch === '\t' || ch === '\r') {
      let end = i;
      while (end < source.length && /[ \t\r]/.test(source[end])) end++;
      push(end, 'plain');
      continue;
    }
    if (ch === '/' && next === '/') {
      const end = source.indexOf('\n', i);
      push(end === -1 ? source.length : end, 'comment');
      continue;
    }
    if (ch === '/' && next === '*') {
      const close = source.indexOf('*/', i + 2);
      push(close === -1 ? source.length : close + 2, 'comment');
      atLineStart = false;
      continue;
    }
    if (ch === '#' && atLineStart) {
      let end = i;
      while (end < source.length && source[end] !== '\n') {
        if (source[end] === '/' && source[end + 1] === '/') break;
        end++;
      }
      push(end, 'preproc');
      continue;
    }
    atLineStart = false;
    if (ch === '"' || ch === "'") {
      let end = i + 1;
      while (
        end < source.length &&
        source[end] !== ch &&
        source[end] !== '\n'
      ) {
        end += source[end] === '\\' ? 2 : 1;
      }
      push(Math.min(end + 1, source.length), 'string');
      continue;
    }
    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(next ?? ''))) {
      const match =
        /^(?:0[xX][0-9a-fA-F']+|[0-9][0-9']*\.?[0-9']*(?:[eE][+-]?[0-9]+)?|\.[0-9]+)[uUlLfF]*/.exec(
          source.slice(i),
        );
      push(i + (match ? match[0].length : 1), 'number');
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let end = i + 1;
      while (end < source.length && /[A-Za-z0-9_]/.test(source[end])) end++;
      const word = source.slice(i, end);
      push(
        end,
        KEYWORDS.has(word) ? 'keyword' : TYPES.has(word) ? 'type' : 'plain',
      );
      continue;
    }
    push(i + 1, 'plain');
  }

  return splitLines(tokens);
}

/**
 * @param {Token[]} tokens
 * @returns {Token[][]}
 */
function splitLines(tokens) {
  /** @type {Token[][]} */
  const lines = [[]];
  for (const token of tokens) {
    const parts = token.text.split('\n');
    parts.forEach((part, index) => {
      if (index > 0) lines.push([]);
      if (part) lines[lines.length - 1].push({ text: part, kind: token.kind });
    });
  }
  // A trailing newline does not start a line the reader can see.
  if (lines.length > 1 && lines[lines.length - 1].length === 0) lines.pop();
  return lines;
}
