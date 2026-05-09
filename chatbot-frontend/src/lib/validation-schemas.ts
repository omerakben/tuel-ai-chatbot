import { z } from "zod";

export const AI_PROVIDER_OPTIONS = ["openai", "gemini", "openrouter"] as const;
export type AIProviderOption = (typeof AI_PROVIDER_OPTIONS)[number];
export const DEFAULT_AI_PROVIDER: AIProviderOption = "openai";
export const DEFAULT_OPENAI_MODEL = "gpt-4o-mini";
export const DEFAULT_GEMINI_MODEL = "gemini-1.5-flash";

const aiProviderSchema = z.enum(AI_PROVIDER_OPTIONS);
const toneSchema = z.enum(["professional", "friendly", "concise", "detailed"]);
const citationStyleSchema = z.enum(["APA", "MLA", "Chicago", "Harvard"]);
const webSearchProviderSchema = z.enum(["openai", "firecrawl", "all"]);

export const basicInfoSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120, "Name is too long"),
  description: z.string().max(2000, "Description is too long").optional().or(z.literal("")),
  courseId: z.string().max(120, "Course ID is too long").optional().or(z.literal("")),
  department: z.string().max(120, "Department is too long").optional().or(z.literal("")),
});

export const personalitySchema = z.object({
  tone: toneSchema,
  temperature: z.number().min(0).max(2),
  maxTokens: z.number().int().min(50).max(4000),
  customInstructions: z
    .string()
    .max(5000, "Custom instructions are too long")
    .optional()
    .or(z.literal("")),
  citationStyle: citationStyleSchema,
});

export const knowledgeSchema = z.object({
  files: z.array(z.instanceof(File)).optional().default([]),
  urls: z.array(z.string()).optional().default([]),
});

export const advancedSchema = z
  .object({
    aiProvider: aiProviderSchema,
    model: z.string().optional().default(""),
    enableWebSearch: z.boolean(),
    webSearchProvider: webSearchProviderSchema,
    enableCodeInterpreter: z.boolean(),
  })
  .superRefine((data, ctx) => {
    if (data.aiProvider === "openrouter" && !data.model.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["model"],
        message: "Select a model for OpenRouter",
      });
    }
  });

export type BasicInfoData = z.infer<typeof basicInfoSchema>;
export type PersonalityData = z.infer<typeof personalitySchema>;
export type KnowledgeData = z.infer<typeof knowledgeSchema>;
export type AdvancedData = z.infer<typeof advancedSchema>;
