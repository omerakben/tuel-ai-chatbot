export interface APIKeyInfo {
  id: string;
  provider: "openai" | "gemini" | "openrouter";
  created_at: string;
  last_used_at: string | null;
}
