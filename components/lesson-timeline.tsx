"use client";

import { Check, ChevronDown, Clock, ListChecks } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { MessageResponse } from "@/components/ai-elements/message";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { Lesson, Topic } from "@/lib/syllabus";

export type TopicPeekKind = "recap" | "preview";

type LessonTimelineProps = {
  lesson: Lesson;
  currentTopicId: string | null;
  onPeekTopic?: (topicId: string, kind: TopicPeekKind) => void;
  disabled?: boolean;
};

type TopicState = "done" | "current" | "upcoming";

const STORAGE_KEY = "tutor.timeline-expanded";

export function LessonTimeline({
  lesson,
  currentTopicId,
  onPeekTopic,
  disabled = false,
}: LessonTimelineProps) {
  const topics = lesson.topics;

  const { currentIndex, currentTopic } = useMemo(() => {
    const idx = currentTopicId
      ? topics.findIndex((t) => t.id === currentTopicId)
      : -1;
    const safeIdx = idx < 0 ? 0 : idx;
    return {
      currentIndex: safeIdx,
      currentTopic: topics[safeIdx] ?? null,
    };
  }, [currentTopicId, topics]);

  const [expanded, setExpanded] = useState(true);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored === "false") setExpanded(false);
    } catch {
      // ignore — localStorage may be unavailable
    }
  }, []);

  const toggleExpanded = useCallback(() => {
    setExpanded((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(STORAGE_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  if (topics.length === 0 || !currentTopic) {
    return null;
  }

  const progressPct = Math.round(
    (currentIndex / Math.max(topics.length - 1, 1)) * 100
  );

  const totalMinutes = topics.reduce(
    (sum, t) => sum + (typeof t.minutes === "number" ? t.minutes : 0),
    0
  );

  return (
    <section
      aria-label="Lesson timeline"
      className={cn(
        "border-b border-border bg-background/40 px-6 transition-all",
        expanded ? "py-5" : "py-3"
      )}
    >
      <div
        className={cn(
          "mx-auto flex w-full max-w-3xl flex-col transition-all",
          expanded ? "gap-4" : "gap-3"
        )}
      >
        <div className="flex items-center justify-between gap-3 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
          <div className="flex min-w-0 items-baseline gap-2">
            <span>Lesson plan</span>
            <span aria-hidden className="opacity-50">
              ·
            </span>
            <span>
              Topic {currentIndex + 1} of {topics.length}
            </span>
            {totalMinutes > 0 && (
              <>
                <span aria-hidden className="opacity-50">
                  ·
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="size-3" aria-hidden />~{totalMinutes}m total
                </span>
              </>
            )}
            {!expanded && currentTopic && (
              <>
                <span aria-hidden className="opacity-50">
                  ·
                </span>
                <span className="truncate normal-case tracking-normal text-foreground">
                  {currentTopic.title}
                </span>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={toggleExpanded}
            aria-expanded={expanded}
            aria-controls="lesson-timeline-panel"
            className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
          >
            <span>{expanded ? "Hide" : "Show details"}</span>
            <ChevronDown
              className={cn(
                "size-3.5 transition-transform duration-200",
                !expanded && "-rotate-180"
              )}
            />
          </button>
        </div>

        <TooltipProvider delay={150}>
          <div className="relative">
            <div
              className="absolute left-0 right-0 top-[11px] h-px bg-border"
              aria-hidden
            />
            <div
              className="absolute left-0 top-[11px] h-px bg-brand transition-all duration-500 ease-out"
              style={{ width: `${progressPct}%` }}
              aria-hidden
            />

            <ol className="relative grid grid-flow-col auto-cols-fr gap-2">
              {topics.map((topic, i) => {
                const state: TopicState =
                  i < currentIndex
                    ? "done"
                    : i === currentIndex
                      ? "current"
                      : "upcoming";
                return (
                  <TimelineNode
                    key={topic.id}
                    topic={topic}
                    index={i}
                    state={state}
                    onPeek={onPeekTopic}
                    disabled={disabled}
                  />
                );
              })}
            </ol>
          </div>
        </TooltipProvider>

        {expanded && (
          <div id="lesson-timeline-panel">
            <CurrentTopicPanel topic={currentTopic} index={currentIndex} />
          </div>
        )}
      </div>
    </section>
  );
}

function TimelineNode({
  topic,
  index,
  state,
  onPeek,
  disabled,
}: {
  topic: Topic;
  index: number;
  state: TopicState;
  onPeek?: (topicId: string, kind: TopicPeekKind) => void;
  disabled: boolean;
}) {
  const isInteractive =
    state === "done"
      ? Boolean(onPeek)
      : state === "upcoming"
        ? !disabled && Boolean(onPeek)
        : false;

  const body = (
    <span className="flex min-w-0 flex-col items-center gap-2 text-center">
      <span
        className={cn(
          "relative z-10 inline-flex size-[22px] shrink-0 items-center justify-center rounded-full border-2 bg-background transition-colors",
          state === "done" && "border-brand bg-brand text-background",
          state === "current" && "border-brand bg-background text-brand",
          state === "upcoming" &&
            "border-border bg-background text-muted-foreground",
          isInteractive && "group-hover:scale-110 group-focus-visible:scale-110"
        )}
        aria-label={`Topic ${index + 1}, ${state}`}
      >
        {state === "done" ? (
          <Check className="size-3" strokeWidth={3} />
        ) : state === "current" ? (
          <span className="size-2 rounded-full bg-brand" />
        ) : (
          <span className="text-[10px] font-mono">{index + 1}</span>
        )}
        {state === "current" && (
          <span className="absolute inset-0 -z-10 animate-ping rounded-full bg-brand/30" />
        )}
      </span>
      <span
        className={cn(
          "line-clamp-2 text-[11px] leading-tight",
          state === "current" && "font-semibold text-foreground",
          state === "done" && "text-muted-foreground",
          state === "upcoming" && "text-muted-foreground/70",
          isInteractive && "group-hover:text-foreground"
        )}
        title={topic.title}
      >
        {topic.title}
      </span>
      {typeof topic.minutes === "number" && (
        <span className="text-[10px] font-mono text-muted-foreground/70">
          ~{topic.minutes}m
        </span>
      )}
    </span>
  );

  if (!isInteractive) {
    return (
      <li className="flex min-w-0 flex-col items-center">{body}</li>
    );
  }

  const kind: TopicPeekKind = state === "done" ? "recap" : "preview";
  const actionHint =
    state === "done"
      ? "Click to jump to this part of the chat"
      : "Click for a quick preview";

  return (
    <li className="flex min-w-0 flex-col items-center">
      <Tooltip>
        <TooltipTrigger
          render={
            <button
              type="button"
              onClick={() => onPeek?.(topic.id, kind)}
              className="group w-full cursor-pointer rounded-md outline-none transition-transform focus-visible:ring-2 focus-visible:ring-brand/40"
            />
          }
        >
          {body}
        </TooltipTrigger>
        <TooltipContent className="max-w-[260px] bg-popover px-3 py-2 text-popover-foreground shadow-md">
          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-[11px] font-semibold tracking-tight">
                {topic.title}
              </p>
              <span
                className={cn(
                  "text-[10px] font-medium uppercase tracking-wider",
                  state === "done" ? "text-success" : "text-muted-foreground"
                )}
              >
                {state === "done" ? "Covered" : "Upcoming"}
              </span>
            </div>
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              {topic.summary}
            </p>
            {typeof topic.minutes === "number" && (
              <p className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
                <Clock className="size-3" aria-hidden />~{topic.minutes} min
              </p>
            )}
            <p className="pt-0.5 text-[10px] font-medium text-brand">
              {actionHint}
            </p>
          </div>
        </TooltipContent>
      </Tooltip>
    </li>
  );
}

function CurrentTopicPanel({
  topic,
  index,
}: {
  topic: Topic;
  index: number;
}) {
  const isRecap = topic.id.endsWith("-recap");
  return (
    <div className="tutor-pop-in rounded-xl border border-brand/25 bg-brand/5 px-4 py-3">
      <div className="flex items-baseline gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-brand">
          {isRecap ? "Lesson recap" : "Right now"}
        </span>
        <span className="text-[10px] font-mono text-muted-foreground">
          {String(index + 1).padStart(2, "0")}
        </span>
        {typeof topic.minutes === "number" && (
          <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
            <Clock className="size-3" aria-hidden />~{topic.minutes} min
          </span>
        )}
      </div>
      <h3 className="mt-1 text-sm font-semibold tracking-tight">
        {topic.title}
      </h3>
      {topic.summary && (
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          {topic.summary}
        </p>
      )}
      {topic.body && (
        <div className="mt-3 rounded-lg border border-border/60 bg-background/60 px-3.5 py-3 text-xs leading-relaxed [&_h1]:text-sm [&_h2]:text-sm [&_h3]:text-[13px] [&_h4]:text-xs [&_pre]:rounded-md [&_pre]:font-mono [&_code]:font-mono">
          <MessageResponse className="text-foreground/85">
            {topic.body}
          </MessageResponse>
        </div>
      )}
      {topic.requirements.length > 0 && (
        <div className="mt-3 space-y-1.5">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            <ListChecks className="size-3" />
            You should already know
          </div>
          <ul className="ml-1 space-y-1">
            {topic.requirements.map((req, i) => (
              <li
                key={i}
                className="flex items-start gap-2 text-xs leading-relaxed text-foreground/80"
              >
                <span
                  className="mt-1.5 size-1 shrink-0 rounded-full bg-muted-foreground/60"
                  aria-hidden
                />
                <span>{req}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
