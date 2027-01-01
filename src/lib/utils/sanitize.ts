import sanitizeHtml from "sanitize-html";

const KATEX_TAGS = [
  "math", "semantics", "mrow", "mi", "mn", "mo", "ms", "mtext", "mspace", "mfrac",
  "msqrt", "mroot", "msub", "msup", "msubsup", "munder", "mover", "munderover",
  "mtable", "mtr", "mtd", "mstyle", "mpadded", "menclose", "mglyph", "annotation",
  "svg", "path", "line", "rect", "g",
];

export function sanitizeArticleHtml(dirty: string): string {
  return sanitizeHtml(dirty, {
    // Preserve camelCase SVG attributes such as viewBox and preserveAspectRatio
    // required by KaTeX radicals (\sqrt), widehats, braces, and stretched arrows.
    parser: {
      lowerCaseAttributeNames: false,
      lowerCaseTags: true,
    },
    allowedTags: [
      ...sanitizeHtml.defaults.allowedTags,
      "h1", "h2", "h3", "h4", "h5", "h6", "figure", "figcaption", "img", "span", "div",
      "section", "aside", "table", "thead", "tbody", "tfoot", "tr", "th", "td", "caption",
      "pre", "code", "hr", "sup", "sub", "small", "mark", ...KATEX_TAGS,
    ],
    allowedAttributes: {
      "*": ["class", "id", "aria-hidden", "aria-label", "role", "style", "data-*"],
      a: ["href", "title", "target", "rel", "class", "id"],
      img: ["src", "alt", "title", "width", "height", "loading", "class"],
      ol: ["start", "type"],
      td: ["colspan", "rowspan", "align"],
      th: ["colspan", "rowspan", "align", "scope"],
      math: ["xmlns", "display"],
      annotation: ["encoding"],
      mspace: ["width", "height", "depth"],
      svg: [
        "xmlns", "width", "height", "viewBox", "viewbox",
        "preserveAspectRatio", "preserveaspectratio", "focusable",
      ],
      path: ["d", "fill", "stroke", "stroke-width"],
      line: ["x1", "y1", "x2", "y2", "stroke", "stroke-width"],
      rect: ["x", "y", "width", "height", "rx", "ry", "fill"],
    },
    allowedStyles: {
      "*": {
        "text-align": [/^(left|right|center|justify)$/],
        height: [/^-?\d*\.?\d+(em|ex|px|%|rem)$/],
        width: [/^-?\d*\.?\d+(em|ex|px|%|rem)$/],
        "min-width": [/^-?\d*\.?\d+(em|ex|px|%|rem)$/],
        "max-width": [/^-?\d*\.?\d+(em|ex|px|%|rem)$/],
        top: [/^-?\d*\.?\d+(em|ex|px|%|rem)$/],
        left: [/^-?\d*\.?\d+(em|ex|px|%|rem)$/],
        right: [/^-?\d*\.?\d+(em|ex|px|%|rem)$/],
        bottom: [/^-?\d*\.?\d+(em|ex|px|%|rem)$/],
        "margin-top": [/^-?\d*\.?\d+(em|ex|px|%|rem)$/],
        "margin-bottom": [/^-?\d*\.?\d+(em|ex|px|%|rem)$/],
        "margin-left": [/^-?\d*\.?\d+(em|ex|px|%|rem)$/],
        "margin-right": [/^-?\d*\.?\d+(em|ex|px|%|rem)$/],
        "padding-left": [/^-?\d*\.?\d+(em|ex|px|%|rem)$/],
        "vertical-align": [/^-?\d*\.?\d+(em|ex|px|%|rem)$|^(baseline|top|middle|bottom|sub|super)$/],
        "border-bottom-width": [/^\d*\.?\d+(em|ex|px)$/],
        "border-top-width": [/^\d*\.?\d+(em|ex|px)$/],
        "border-right-width": [/^\d*\.?\d+(em|ex|px)$/],
        "border-left-width": [/^\d*\.?\d+(em|ex|px)$/],
        "font-size": [/^\d*\.?\d+(em|ex|px|%)$/],
        "font-variant": [/^(small-caps|normal)$/],
        "font-weight": [/^(bold|normal|[1-9]00)$/],
        "font-style": [/^(italic|normal)$/],
        "line-height": [/^\d*\.?\d+(em|ex|px|%)?$/],
        color: [/^#[0-9a-fA-F]{3,8}$/],
        "background-color": [/^#[0-9a-fA-F]{3,8}$/],
        position: [/^(relative|absolute|static)$/],
        display: [/^(inline-block|inline|block|table|table-cell|table-row)$/],
      },
    },
    allowedSchemes: ["http", "https", "mailto"],
    allowedSchemesByTag: { img: ["http", "https"] },
    allowProtocolRelative: false,
    transformTags: {
      a: (tagName, attribs) => {
        const href = attribs.href || "";
        const isExternal = href.startsWith("http://") || href.startsWith("https://");
        return {
          tagName,
          attribs: { ...attribs, ...(isExternal ? { target: "_blank", rel: "noopener noreferrer" } : {}) },
        };
      },
    },
  });
}

export function sanitizePlainText(input: string): string {
  return sanitizeHtml(input, { allowedTags: [], allowedAttributes: {} }).trim();
}
