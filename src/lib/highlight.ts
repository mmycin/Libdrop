export type TokenType =
  | "plain"
  | "comment"
  | "string"
  | "keyword"
  | "type"
  | "annotation"
  | "number"
  | "method"
  | "constant"
  | "operator"
  | "punctuation";

export interface Token {
  type: TokenType;
  value: string;
}

type LexerState = "normal" | "block-comment" | "text-block";

const KEYWORDS = new Set([
  "abstract",
  "assert",
  "boolean",
  "break",
  "byte",
  "case",
  "catch",
  "char",
  "class",
  "const",
  "continue",
  "default",
  "do",
  "double",
  "else",
  "enum",
  "extends",
  "final",
  "finally",
  "float",
  "for",
  "goto",
  "if",
  "implements",
  "import",
  "instanceof",
  "int",
  "interface",
  "long",
  "native",
  "new",
  "package",
  "private",
  "protected",
  "public",
  "return",
  "short",
  "static",
  "strictfp",
  "super",
  "switch",
  "synchronized",
  "this",
  "throw",
  "throws",
  "transient",
  "try",
  "void",
  "volatile",
  "while",
  // Modern Java contextual keywords
  "record",
  "sealed",
  "permits",
  "yield",
  "var",
]);

const MULTI_CHAR_OPERATORS = [
  ">>>=",
  ">>>",
  ">>=",
  "<<=",
  "->",
  "::",
  ">>",
  "<<",
  "<=",
  ">=",
  "==",
  "!=",
  "&&",
  "||",
  "++",
  "--",
  "+=",
  "-=",
  "*=",
  "/=",
  "%=",
  "&=",
  "|=",
  "^=",
];

const SINGLE_CHAR_OPERATOR_RE = /^[+\-*/%=!<>&|^~?:]/;
const PUNCTUATION_RE = /^[{}()[\].,;]/;
const IDENT_START_RE = /^[A-Za-z_$]/;
const IDENT_PART_RE = /^[A-Za-z0-9_$]/;
const CONSTANT_IDENT_RE = /^[A-Z][A-Z0-9_]*_[A-Z0-9_]*$/;
const HEX_NUMBER_RE =
  /^0[xX][0-9a-fA-F_]+(?:\.[0-9a-fA-F_]*)?(?:[pP][+-]?[0-9_]+)?[fFdDlL]?/;
const BINARY_NUMBER_RE = /^0[bB][01_]+[lL]?/;
const DECIMAL_NUMBER_RE =
  /^(?:[0-9][0-9_]*(?:\.[0-9_]*)?|\.[0-9_]+)(?:[eE][+-]?[0-9_]+)?[fFdDlL]?/;

function pushToken(tokens: Token[], type: TokenType, value: string): void {
  if (!value) return;
  const last = tokens[tokens.length - 1];
  if (last && last.type === type) {
    last.value += value;
  } else {
    tokens.push({ type, value });
  }
}

function scanEscapedDelimiter(
  line: string,
  start: number,
  delimiter: string
): number {
  let i = start;
  const len = line.length;
  while (i < len) {
    if (line[i] === "\\") {
      i += 2;
      continue;
    }
    if (line.startsWith(delimiter, i)) {
      return i;
    }
    i++;
  }
  return -1;
}

function matchOperator(line: string, index: number): string | null {
  for (const op of MULTI_CHAR_OPERATORS) {
    if (line.startsWith(op, index)) return op;
  }
  const ch = line[index];
  if (SINGLE_CHAR_OPERATOR_RE.test(ch)) return ch;
  return null;
}

/** Returns true if the given file key refers to a Java source file. */
export function isJavaFile(key: string): boolean {
  return /\.java$/i.test(key.trim());
}

/**
 * Tokenizes Java source code line by line while preserving multiline
 * block comments and Java text blocks across lines.
 */
export function tokenizeJavaLines(content: string): Token[][] {
  if (!content) return [];

  const rawLines = content.split(/\r?\n/);
  const result: Token[][] = [];
  let state: LexerState = "normal";

  for (const line of rawLines) {
    const tokens: Token[] = [];
    const len = line.length;
    let i = 0;

    while (i < len) {
      if (state === "block-comment") {
        const end = line.indexOf("*/", i);
        if (end === -1) {
          pushToken(tokens, "comment", line.slice(i));
          i = len;
        } else {
          pushToken(tokens, "comment", line.slice(i, end + 2));
          i = end + 2;
          state = "normal";
        }
        continue;
      }

      if (state === "text-block") {
        const end = scanEscapedDelimiter(line, i, '"""');
        if (end === -1) {
          pushToken(tokens, "string", line.slice(i));
          i = len;
        } else {
          pushToken(tokens, "string", line.slice(i, end + 3));
          i = end + 3;
          state = "normal";
        }
        continue;
      }

      const ch = line[i];

      // Whitespace
      if (ch === " " || ch === "\t" || ch === "\f" || ch === "\v") {
        let j = i + 1;
        while (
          j < len &&
          (line[j] === " " ||
            line[j] === "\t" ||
            line[j] === "\f" ||
            line[j] === "\v")
        ) {
          j++;
        }
        pushToken(tokens, "plain", line.slice(i, j));
        i = j;
        continue;
      }

      // Line comment
      if (ch === "/" && line[i + 1] === "/") {
        pushToken(tokens, "comment", line.slice(i));
        i = len;
        continue;
      }

      // Block / Javadoc comment
      if (ch === "/" && line[i + 1] === "*") {
        const end = line.indexOf("*/", i + 2);
        if (end === -1) {
          pushToken(tokens, "comment", line.slice(i));
          i = len;
          state = "block-comment";
        } else {
          pushToken(tokens, "comment", line.slice(i, end + 2));
          i = end + 2;
        }
        continue;
      }

      // Java text block """..."""
      if (line.startsWith('"""', i)) {
        const end = scanEscapedDelimiter(line, i + 3, '"""');
        if (end === -1) {
          pushToken(tokens, "string", line.slice(i));
          i = len;
          state = "text-block";
        } else {
          pushToken(tokens, "string", line.slice(i, end + 3));
          i = end + 3;
        }
        continue;
      }

      // String or char literal
      if (ch === '"' || ch === "'") {
        const end = scanEscapedDelimiter(line, i + 1, ch);
        if (end === -1) {
          pushToken(tokens, "string", line.slice(i));
          i = len;
        } else {
          pushToken(tokens, "string", line.slice(i, end + 1));
          i = end + 1;
        }
        continue;
      }

      // Annotations and @interface
      if (ch === "@") {
        if (
          line.startsWith("@interface", i) &&
          (i + 10 >= len || !IDENT_PART_RE.test(line[i + 10]))
        ) {
          pushToken(tokens, "keyword", "@interface");
          i += 10;
          continue;
        }
        if (i + 1 < len && IDENT_START_RE.test(line[i + 1])) {
          let j = i + 2;
          while (j < len && IDENT_PART_RE.test(line[j])) j++;
          while (
            j + 1 < len &&
            line[j] === "." &&
            IDENT_START_RE.test(line[j + 1])
          ) {
            j += 2;
            while (j < len && IDENT_PART_RE.test(line[j])) j++;
          }
          pushToken(tokens, "annotation", line.slice(i, j));
          i = j;
          continue;
        }
        pushToken(tokens, "plain", ch);
        i++;
        continue;
      }

      // Numbers (including leading-dot floats like .5f)
      if (
        (ch >= "0" && ch <= "9") ||
        (ch === "." && i + 1 < len && line[i + 1] >= "0" && line[i + 1] <= "9")
      ) {
        const slice = line.slice(i);
        const match =
          HEX_NUMBER_RE.exec(slice) ||
          BINARY_NUMBER_RE.exec(slice) ||
          DECIMAL_NUMBER_RE.exec(slice);
        if (match) {
          pushToken(tokens, "number", match[0]);
          i += match[0].length;
          continue;
        }
      }

      // Hyphenated contextual keyword: non-sealed
      if (
        line.startsWith("non-sealed", i) &&
        (i + 10 >= len || !IDENT_PART_RE.test(line[i + 10]))
      ) {
        pushToken(tokens, "keyword", "non-sealed");
        i += 10;
        continue;
      }

      // Identifiers, keywords, constants, types, and method calls
      if (IDENT_START_RE.test(ch)) {
        let j = i + 1;
        while (j < len && IDENT_PART_RE.test(line[j])) j++;
        const word = line.slice(i, j);

        let type: TokenType = "plain";
        if (KEYWORDS.has(word)) {
          type = "keyword";
        } else if (word === "true" || word === "false" || word === "null") {
          type = "constant";
        } else if (CONSTANT_IDENT_RE.test(word)) {
          type = "constant";
        } else if (word[0] >= "A" && word[0] <= "Z") {
          type = "type";
        } else {
          let k = j;
          while (k < len && (line[k] === " " || line[k] === "\t")) k++;
          if (k < len && line[k] === "(") {
            type = "method";
          }
        }

        pushToken(tokens, type, word);
        i = j;
        continue;
      }

      // Operators
      const op = matchOperator(line, i);
      if (op) {
        pushToken(tokens, "operator", op);
        i += op.length;
        continue;
      }

      // Punctuation
      if (PUNCTUATION_RE.test(ch)) {
        pushToken(tokens, "punctuation", ch);
        i++;
        continue;
      }

      // Fallback
      pushToken(tokens, "plain", ch);
      i++;
    }

    result.push(tokens);
  }

  return result;
}

/**
 * Returns syntax-highlighted tokens per line for supported languages (Java),
 * or null if the file should render as plain text.
 */
export function highlightLines(key: string, content: string): Token[][] | null {
  if (isJavaFile(key)) {
    return tokenizeJavaLines(content);
  }
  return null;
}
