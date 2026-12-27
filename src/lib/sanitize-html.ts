import DOMPurify from "dompurify";

// 投稿和 Markdown 预览均可能包含外部用户提供的 HTML。
export function sanitizeHtml(html: string) {
  return DOMPurify.sanitize(html, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ["style", "form", "button", "textarea", "select"],
    FORBID_ATTR: ["style"],
  });
}
