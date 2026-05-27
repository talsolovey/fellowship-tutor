import { promises as fs } from "node:fs";
import path from "node:path";
import type { Course, Lesson } from "./syllabus";

const PROMPT_PATH = path.join(process.cwd(), "data", "prompt.md");

const TOPICS_BLOCK_RE =
  /\n?<!-- topics-only:start -->[\s\S]*?<!-- topics-only:end -->\n?/g;
const TOPICS_MARKER_RE = /<!-- topics-only:(?:start|end) -->\n?/g;

export async function buildSystemPrompt(args: {
  course: Course;
  lesson: Lesson;
}): Promise<string> {
  const template = await fs.readFile(PROMPT_PATH, "utf8");
  const outcomes = args.lesson.outcomes
    .map((o, i) => `${i + 1}. ${o}`)
    .join("\n");

  const hasTopics = args.lesson.topics.length > 0;
  const topics = args.lesson.topics
    .map((t, i) => {
      const time = typeof t.minutes === "number" ? ` (~${t.minutes}m)` : "";
      return `${i + 1}. \`${t.id}\`${time} — **${t.title}**: ${t.summary}`;
    })
    .join("\n");

  const filtered = hasTopics
    ? template.replace(TOPICS_MARKER_RE, "")
    : template.replace(TOPICS_BLOCK_RE, "\n");

  return filtered
    .replaceAll("{{courseTitle}}", args.course.title)
    .replaceAll("{{lessonTitle}}", args.lesson.title)
    .replaceAll("{{lessonOutcomes}}", outcomes)
    .replaceAll("{{lessonTopics}}", topics);
}
