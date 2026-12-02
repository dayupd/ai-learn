/**
 * 极简 Markdown 工具：
 * 给标题生成稳定的锚点 id，并抽出一份目录。
 * 不引第三方 slug 库，因为我们的标题是中文 + 少量英文，
 * 自己写的规则可预测、和 ReactMarkdown 里的渲染完全一致。
 */

export function slugifyHeading(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[`*_~[\]()]/g, "") // 去掉 markdown 记号
    .replace(/[^\p{L}\p{N}\s-]/gu, "") // 只留字母/数字/空格/连字符（中文字符属于 \p{L}）
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

export type Heading = { level: 2 | 3; text: string; id: string };

/** 从 Markdown 源码里抽出 h2 / h3，用来生成右侧目录 */
export function extractHeadings(markdown: string): Heading[] {
  const headings: Heading[] = [];

  for (const line of markdown.split(/\r?\n/)) {
    const matched = /^(#{2,3})\s+(.+?)\s*$/.exec(line);
    if (!matched) continue;

    const text = matched[2].replace(/[`*_]/g, "").trim();
    if (!text) continue;

    headings.push({
      level: matched[1].length as 2 | 3,
      text,
      id: slugifyHeading(text),
    });
  }

  return headings;
}

/** 把 React 的 children 摊平成纯文本（标题组件里需要拿它算 id） */
export function flattenText(node: React.ReactNode): string {
  if (typeof node === "string") return node;
  if (typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(flattenText).join("");
  if (node && typeof node === "object" && "props" in node) {
    return flattenText(
      (node as { props: { children?: React.ReactNode } }).props.children,
    );
  }
  return "";
}
