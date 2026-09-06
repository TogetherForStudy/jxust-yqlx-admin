const IMAGE_DEST_RE = /!\[[^\]]*]\(\s*<?([^)\s>]+)>?/g;
const LOCAL_PATH_RE = /^\/images\/[a-fA-F0-9]{64}\.(jpg|png|webp|gif)$/i;

export function extractLocalImagePaths(markdown: string): string[] {
  const found = new Set<string>();
  const re = new RegExp(IMAGE_DEST_RE.source, "g");
  let match: RegExpExecArray | null;
  while ((match = re.exec(markdown))) {
    const raw = match[1]?.split(/[?#]/)[0] ?? "";
    if (LOCAL_PATH_RE.test(raw)) {
      found.add(raw);
    }
  }
  return [...found];
}

export function countMarkdownImages(markdown: string): number {
  const re = new RegExp(IMAGE_DEST_RE.source, "g");
  return [...markdown.matchAll(re)].length;
}
