import { openai } from "@ai-sdk/openai";
import {
  convertToModelMessages,
  stepCountIs,
  streamText,
  tool,
  type ToolSet,
  type UIMessage,
} from "ai";
import { z } from "zod";
import { buildSystemPrompt } from "@/lib/prompt";
import { markComplete } from "@/lib/progress";
import { getLesson, loadCourse } from "@/lib/syllabus";

export const runtime = "nodejs";
export const maxDuration = 60;

type ChatRequestBody = {
  messages: UIMessage[];
  courseId: string;
  lessonId: string;
};

export async function POST(req: Request): Promise<Response> {
  const body = (await req.json()) as ChatRequestBody;
  const { messages, courseId, lessonId } = body;

  if (!courseId || !lessonId) {
    return new Response("Missing courseId or lessonId", { status: 400 });
  }

  const course = await loadCourse(courseId);
  const lesson = getLesson(course, lessonId);
  const system = await buildSystemPrompt({ course, lesson });
  const hasTopics = lesson.topics.length > 0;

  const completeLessonTool = tool({
    description:
      "Mark the current lesson complete. Only call this after the learner has demonstrably met every mastery outcome for the lesson.",
    inputSchema: z.object({
      lessonId: z
        .string()
        .describe(
          "The id of the lesson being completed. Must equal the active lesson id."
        ),
      reason: z
        .string()
        .describe(
          "A single sentence naming the specific behaviours that convinced you the learner reached mastery."
        ),
    }),
    execute: async ({ lessonId: completedLessonId, reason }) => {
      if (completedLessonId !== lesson.id) {
        return {
          ok: false as const,
          error: `Tried to complete "${completedLessonId}" but the active lesson is "${lesson.id}".`,
        };
      }
      const next = await markComplete(courseId, lesson.id);
      return {
        ok: true as const,
        lessonId: lesson.id,
        lessonTitle: lesson.title,
        courseId: course.id,
        reason,
        completedLessonIds: next.completedLessonIds,
      };
    },
  });

  const setCurrentTopicTool = tool({
    description:
      "Announce the topic you are about to teach. Call this BEFORE teaching each new topic so the learner's timeline updates. Pass the exact topicId from the lesson plan; cover topics in order.",
    inputSchema: z.object({
      topicId: z
        .string()
        .describe(
          "The id of the topic being started. Must match one of the topic ids in the lesson plan."
        ),
      reason: z
        .string()
        .optional()
        .describe(
          "Optional one-sentence transition shown to no one — used to clarify why you're moving here."
        ),
    }),
    execute: async ({ topicId, reason }) => {
      const topic = lesson.topics.find((t) => t.id === topicId);
      if (!topic) {
        return {
          ok: false as const,
          error: `Unknown topicId "${topicId}". Use one of: ${lesson.topics.map((t) => t.id).join(", ")}.`,
        };
      }
      return {
        ok: true as const,
        lessonId: lesson.id,
        topicId: topic.id,
        topicTitle: topic.title,
        reason: reason ?? null,
      };
    },
  });

  const tools: ToolSet = { complete_lesson: completeLessonTool };
  if (hasTopics) {
    tools.set_current_topic = setCurrentTopicTool;
  }

  const result = streamText({
    model: openai("gpt-5.5"),
    system,
    messages: await convertToModelMessages(messages),
    stopWhen: stepCountIs(4),
    tools,
  });

  return result.toUIMessageStreamResponse();
}
