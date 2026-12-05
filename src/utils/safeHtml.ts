import DOMPurify from 'dompurify';

const ALLOWED_INSIGHT_TAGS = [
  'strong',
  'b',
  'em',
  'i',
  'br',
  'p',
  'ul',
  'ol',
  'li',
  'span',
];

/**
 * Converts `**bold**` markers into `<strong>` tags and sanitizes
 * AI/LLM-generated insight strings with DOMPurify (no attributes allowed).
 */
export function renderInsightHtml(text: string): string {
  const formatted = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  return DOMPurify.sanitize(formatted, {
    ALLOWED_TAGS: ALLOWED_INSIGHT_TAGS,
    ALLOWED_ATTR: [],
  });
}
