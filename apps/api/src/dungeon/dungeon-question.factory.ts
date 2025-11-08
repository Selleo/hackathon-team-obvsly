import { Injectable } from "@nestjs/common";
import { jsonSchema } from "ai";
import { differenceInDays } from "date-fns";

import { ChatService } from "src/ai/services/chat.service";

import type { EnemyKind, GeneratedEnemyQuestion, LessonProgressContext } from "./dungeon.types";
import type { UUIDType } from "src/common";

const QUESTION_COUNT = 10;

const questionSchema = jsonSchema({
  type: "object",
  properties: {
    questions: {
      type: "array",
      minItems: QUESTION_COUNT,
      maxItems: QUESTION_COUNT,
      items: {
        type: "object",
        properties: {
          lessonId: { type: "string", format: "uuid" },
          question: { type: "string", minLength: 10 },
          explanation: { type: "string" },
          difficulty: { type: "string", enum: ["easy", "medium", "hard"] },
          answers: {
            type: "array",
            minItems: 4,
            maxItems: 4,
            items: {
              type: "object",
              properties: {
                label: { type: "string", enum: ["A", "B", "C", "D"] },
                content: { type: "string", minLength: 1 },
                isCorrect: { type: "boolean" },
              },
              required: ["label", "content", "isCorrect"],
              additionalProperties: false,
            },
          },
        },
        required: ["lessonId", "question", "answers", "difficulty"],
        additionalProperties: false,
      },
    },
  },
  required: ["questions"],
  additionalProperties: false,
});

interface GenerateQuestionsParams {
  enemyKind: EnemyKind;
  courseTitle: string;
  lessons: LessonProgressContext[];
}

interface StructuredQuestionResponse {
  questions: GeneratedEnemyQuestion[];
}

@Injectable()
export class DungeonQuestionFactory {
  constructor(private readonly chatService: ChatService) {}

  async generateQuestions({ enemyKind, courseTitle, lessons }: GenerateQuestionsParams) {
    if (!lessons.length) {
      throw new Error("Cannot generate dungeon questions without lesson context");
    }

    const contexts = this.pickLessonContexts(lessons);
    const lessonPlan = this.buildLessonPlan(contexts, QUESTION_COUNT);
    const prompt = this.buildPrompt({
      courseTitle,
      enemyKind,
      contexts,
      lessonPlan,
    });

    const response = await this.chatService.generateStructuredObject<StructuredQuestionResponse>({
      system: this.buildSystemPrompt(enemyKind),
      prompt,
      schema: questionSchema,
      temperature: enemyKind === "boss" ? 0.4 : 0.3,
    });

    this.validateResponse(response.questions, lessonPlan, contexts);

    return response.questions;
  }

  private pickLessonContexts(lessons: LessonProgressContext[]) {
    return [...lessons]
      .sort(
        (a, b) =>
          new Date(b.lastInteractionAt).getTime() - new Date(a.lastInteractionAt).getTime(),
      )
      .slice(0, Math.min(5, lessons.length));
  }

  private buildLessonPlan(
    lessons: LessonProgressContext[],
    count: number,
  ): UUIDType[] {
    if (!lessons.length) return [];

    const plan: UUIDType[] = [];
    const weights = lessons.map((lesson, index) => ({
      lessonId: lesson.lessonId,
      weight: 1 / (index + 1),
    }));

    const totalWeight = () => weights.reduce((sum, item) => sum + item.weight, 0);

    for (let i = 0; i < count; i += 1) {
      const roll = Math.random() * totalWeight();
      let cumulative = 0;

      for (const item of weights) {
        cumulative += item.weight;
        if (roll <= cumulative) {
          plan.push(item.lessonId);
          break;
        }
      }
    }

    return plan;
  }

  private buildSystemPrompt(enemyKind: EnemyKind) {
    const difficulty = enemyKind === "boss" ? "hard" : "medium";

    return `You are an experienced biology teacher who prepares engaging quiz questions.
Always return EXACT JSON that follows the provided schema.
Difficulty field should be set to "${difficulty}" for every generated question.
Each question must have exactly one correct option marked with isCorrect=true.`;
  }

  private buildPrompt({
    courseTitle,
    enemyKind,
    contexts,
    lessonPlan,
  }: {
    courseTitle: string;
    enemyKind: EnemyKind;
    contexts: LessonProgressContext[];
    lessonPlan: UUIDType[];
  }) {
    const contextDescriptions = contexts
      .map((context, index) => this.describeLessonContext(context, index + 1))
      .join("\n\n");

    const planDescription = lessonPlan
      .map((lessonId, index) => `${index + 1}. lessonId: ${lessonId}`)
      .join("\n");

    return `Course: ${courseTitle}
Enemy type: ${enemyKind}

Lesson contexts:
${contextDescriptions}

Question plan:
${planDescription}

Generate exactly ${QUESTION_COUNT} unique multiple-choice questions.
Each question must reference the lessonId assigned to its index in the plan.
Do not repeat identical phrasings. Emphasize comprehension and application rather than rote memorization.`;
  }

  private describeLessonContext(context: LessonProgressContext, index: number) {
    const summary = this.truncate(context.lessonDescription ?? "Brak opisu dostępnego", 450);
    const daysAgo = differenceInDays(new Date(), new Date(context.lastInteractionAt));
    const statusLabel = context.status === "completed" ? "completed" : "in_progress";

    return `${index}. lessonId: ${context.lessonId}
Chapter: ${context.chapterTitle}
Lesson: ${context.lessonTitle}
Status: ${statusLabel}
Days since last interaction: ${daysAgo}
Summary: ${summary}`;
  }

  private truncate(input: string, maxLength: number) {
    if (input.length <= maxLength) return input;
    return `${input.slice(0, maxLength - 3)}...`;
  }

  private validateResponse(
    questions: GeneratedEnemyQuestion[],
    lessonPlan: UUIDType[],
    contexts: LessonProgressContext[],
  ) {
    if (!Array.isArray(questions) || questions.length !== QUESTION_COUNT) {
      throw new Error("AI did not generate the required number of questions");
    }

    const allowedLessonIds = new Set(contexts.map((context) => context.lessonId));

    questions.forEach((question, index) => {
      if (!allowedLessonIds.has(question.lessonId)) {
        throw new Error("AI referenced an unknown lesson in dungeon question");
      }

      if (question.answers.length !== 4) {
        throw new Error("Question must contain exactly four answers");
      }

      const correctAnswers = question.answers.filter((answer) => answer.isCorrect);
      if (correctAnswers.length !== 1) {
        throw new Error("Each question must have exactly one correct answer");
      }

      if (lessonPlan[index] && question.lessonId !== lessonPlan[index]) {
        throw new Error("Question order does not follow requested lesson plan");
      }
    });
  }
}
