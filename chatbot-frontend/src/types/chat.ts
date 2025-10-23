export interface ChatMessage {
  id: string;
  conversationId: string;
  role: "user" | "assistant" | "system";
  content: string;
  createdAt: string;
  sources?: ChatSource[];
  rating?: number;
  feedback?: string;
}

export interface ChatSource {
  fileName: string;
  quote: string;
  pageNumber?: number;
}

export interface ChatSession {
  id: string;
  chatbotId: string;
  sessionId: string;
  createdAt: string;
  lastMessageAt: string;
  messageCount: number;
}

export interface ChatFeedback {
  messageId: string;
  rating: number;
  feedback?: string;
}

export interface StreamingChatResponse {
  id: string;
  object: string;
  created: number;
  model: string;
  choices: {
    delta: {
      content?: string;
      role?: string;
    };
    finish_reason: string | null;
    index: number;
  }[];
}
