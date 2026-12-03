import { slugifyHeading } from "./markdown";

export function hasSectionTutor(course: string, order: number) {
  return course.trim().length > 0 && Number.isInteger(order) && order > 0;
}

function isNavigationSection(title: string) {
  const label = title.replace(/^\d+[.、]\s*/, "").trim();
  return /^(?:(?:本章|本节|学习|章节)?(?:目标|检查清单|掌握检查|学习目标|小结|总结|练习说明)|下(?:一)?[章节]预告|参考资料)(?:$|[：:])/.test(label);
}

type WorkingSection = {
  id: string;
  title: string;
  eligible: boolean;
  level: 2 | 3;
  ownLines: string[];
  lines: string[];
  parent?: WorkingSection;
};

export function lessonSections(content: string) {
  const sections: WorkingSection[] = [];
  const preface: string[] = [];
  let parent: WorkingSection | undefined;
  let current: WorkingSection | undefined;
  let fence = "";

  for (const line of content.split(/\r?\n/)) {
    const marker = /^ {0,3}(`{3,}|~{3,})/.exec(line)?.[1];
    if (marker) {
      if (!fence) fence = marker;
      else if (marker.startsWith(fence) && line.trim() === marker) fence = "";
    }

    const heading = !fence && /^#{2,3}\s+(.+?)\s*$/.exec(line);
    if (heading) {
      const level = line.startsWith("## ") ? 2 : 3;
      const section: WorkingSection = {
        eligible: !isNavigationSection(heading[1]) && (level === 2 || parent?.eligible !== false),
        id: slugifyHeading(heading[1]),
        title: heading[1],
        level,
        ownLines: [],
        lines: [],
        parent: level === 3 ? parent : undefined,
      };
      sections.push(section);
      current = section;
      if (level === 2) parent = section;
      else parent?.lines.push(line);
    } else if (current) {
      current.ownLines.push(line);
      current.lines.push(line);
      if (current.level === 3) current.parent?.lines.push(line);
    } else {
      preface.push(line);
    }
  }

  const introduction = preface.join("\n").trim();
  return sections.filter(section => section.eligible).map(section => {
    // h2 保留全部子节；h3 只讲自身，同时补上章节导入和父节导语。
    // 这样既不会让 h3 丢掉必要背景，也不会把同级的其他知识点混进来。
    const currentText = (section.level === 2 ? section.lines : section.ownLines).join("\n").trim();
    const parentText = section.parent?.ownLines.join("\n").trim();
    const text = [
      introduction ? `【章节导入】\n${introduction}` : "",
      parentText ? `【所属知识点：${section.parent!.title}】\n${parentText}` : "",
      `【当前知识点：${section.title}】\n${currentText}`,
    ].filter(Boolean).join("\n\n");
    return { id: section.id, title: section.title, text };
  });
}
