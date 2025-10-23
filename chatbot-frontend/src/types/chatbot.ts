export interface Chatbot {
  id: string;
  name: string;
  instructor_email: string;
  course_id?: string;
  department?: string;
  description?: string;
  tone: "professional" | "friendly" | "concise" | "detailed";
  temperature: number;
  max_tokens: number;
  citation_style: "APA" | "MLA" | "Chicago" | "Harvard";
  custom_instructions?: string;
  enable_web_search: boolean;
  web_search_provider: "openai" | "firecrawl" | "all";
  enable_code_interpreter: boolean;
  ai_provider: "openai" | "gemini" | "openrouter";
  model?: string | null;
  is_published: boolean;
  published_at?: string;
  vector_store_id?: string;
  assistant_id?: string;
  created_at: string;
  updated_at: string;
  conversationCount?: number;
}

export interface ChatbotCreate {
  name: string;
  instructor_email: string; // Required by backend
  course_id?: string;
  department?: string;
  description?: string;
  tone: "professional" | "friendly" | "concise" | "detailed";
  temperature: number;
  max_tokens: number;
  citation_style: "APA" | "MLA" | "Chicago" | "Harvard";
  custom_instructions?: string;
  enable_web_search: boolean;
  web_search_provider: "openai" | "firecrawl" | "all";
  enable_code_interpreter: boolean;
  ai_provider: "openai" | "gemini" | "openrouter";
  model?: string;
}

export type ChatbotUpdate = Partial<ChatbotCreate>;

export interface ChatbotFile {
  id: string;
  chatbot_id?: string;
  file_name: string;
  file_size: number;
  file_type: string;
  file_id?: string;
  uploaded_at: string;
}

export interface ChatbotURL {
  id: string;
  chatbot_id?: string;
  url: string;
  status: "pending" | "crawling" | "crawled" | "failed";
  last_crawled?: string | null;
  added_at: string;
  url_metadata?: {
    title?: string;
    description?: string;
    file_id?: string;
    content_length?: number;
    error?: string;
  } | null;
}
