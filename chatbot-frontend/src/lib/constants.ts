export const PROVIDER_LABELS = {
  openai: "OpenAI",
  gemini: "Google Gemini",
  openrouter: "OpenRouter",
} as const;

export const OPENAI_MODEL_OPTIONS = [
  { value: "gpt-4o", label: "GPT-4o" },
  { value: "gpt-4o-mini", label: "GPT-4o mini" },
  { value: "gpt-4.1", label: "GPT-4.1" },
  { value: "gpt-4.1-mini", label: "GPT-4.1 mini" },
] as const;

export const GEMINI_MODEL_OPTIONS = [
  { value: "gemini-1.5-pro", label: "Gemini 1.5 Pro" },
  { value: "gemini-1.5-flash", label: "Gemini 1.5 Flash" },
  { value: "gemini-2.0-flash", label: "Gemini 2.0 Flash" },
] as const;

export const OPENROUTER_PRESETS = [
  "openai/gpt-4o",
  "anthropic/claude-3.5-sonnet",
  "google/gemini-pro-1.5",
  "meta-llama/llama-3.1-70b-instruct",
] as const;
