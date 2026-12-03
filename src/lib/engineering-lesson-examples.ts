import notes from "./engineering-lesson-notes.json";
import type { PreviewLesson } from "./lesson-examples";

const byTitle: Record<string, (string | boolean)[]> = notes;

export function engineeringExample(section: { title: string }): PreviewLesson | undefined {
  const title = section.title.replace(/^\d+\.\s*/, "").replace(/`/g, "");
  const note = byTitle[title];
  if (note) return [String(note[0]), String(note[1]), String(note[2]), note[3] === true];
}
