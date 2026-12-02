import { prisma } from "@/lib/prisma";

export type ChapterStat = {
  slug: string;
  title: string;
  order: number;
  /** 这一章有练习、且全部答对过 */
  done: boolean;
  /** 这一章有没有练习（没练习的章节无法判定"完成"） */
  hasExercises: boolean;
};

export type CourseStat = {
  slug: string;
  /** 有练习的章节数（只有这些能算进度） */
  trackable: number;
  done: number;
  nextChapter: { slug: string; title: string } | null;
  chapters: ChapterStat[];
};

/**
 * 一次性算出"某用户在所有课程上的进度"。
 *
 * 设计取舍：
 * - 只查一次章节 + 一次作答记录，在内存里聚合，避免 N+1 查询
 * - "完成"的定义 = 这一章的每道练习题都至少答对过一次
 * - 没有练习的章节不计入进度（否则永远是 0/N，很打击人）
 */
export async function getCourseProgress(
  userId: string | null,
): Promise<Map<string, CourseStat>> {
  const chapters = await prisma.chapter.findMany({
    orderBy: [{ course: { createdAt: "asc" } }, { order: "asc" }],
    select: {
      slug: true,
      title: true,
      order: true,
      course: { select: { slug: true } },
      exercises: { select: { id: true } },
    },
  });

  const correctExerciseIds = new Set<string>();
  if (userId) {
    const rows = await prisma.attempt.findMany({
      where: { userId, isCorrect: true },
      select: { exerciseId: true },
    });
    for (const row of rows) {
      correctExerciseIds.add(row.exerciseId);
    }
  }

  const map = new Map<string, CourseStat>();

  for (const chapter of chapters) {
    const key = chapter.course.slug;
    const stat: CourseStat = map.get(key) ?? {
      slug: key,
      trackable: 0,
      done: 0,
      nextChapter: null,
      chapters: [],
    };

    const hasExercises = chapter.exercises.length > 0;
    const done =
      hasExercises &&
      chapter.exercises.every((exercise) => correctExerciseIds.has(exercise.id));

    if (hasExercises) {
      stat.trackable += 1;
      if (done) {
        stat.done += 1;
        } else if (!stat.nextChapter) {
        stat.nextChapter = { slug: chapter.slug, title: chapter.title };
      }
    }

    stat.chapters.push({
      slug: chapter.slug,
      title: chapter.title,
      order: chapter.order,
      done,
      hasExercises,
    });

    map.set(key, stat);
  }

  return map;
}
