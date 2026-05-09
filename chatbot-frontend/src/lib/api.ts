import axios, { type AxiosProgressEvent, type AxiosRequestConfig } from "axios";

import type { APIKeyInfo } from "@/types/api-key";
import type { ChatMessage, ChatSession } from "@/types/chat";
import type { Chatbot, ChatbotCreate, ChatbotFile, ChatbotURL, ChatbotUpdate } from "@/types/chatbot";

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

const TOKEN_STORAGE_KEY = "instructorToken";
const SHARE_TOKEN_KEY = "shareAccessToken";

function getAuthHeaders(): Record<string, string> {
  const headers: Record<string, string> = {};
  if (typeof window === "undefined") return headers;

  const token = window.localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

function getShareQuery(): string {
  if (typeof window === "undefined") return "";
  const token = window.sessionStorage.getItem(SHARE_TOKEN_KEY);
  return token ? `?accessToken=${encodeURIComponent(token)}` : "";
}

const client = axios.create({
  baseURL: BASE_URL,
});

client.interceptors.request.use((config) => {
  const headers = getAuthHeaders();
  Object.entries(headers).forEach(([key, value]) => {
    config.headers.set(key, value);
  });
  return config;
});

type UploadProgress = (percent: number) => void;

function withProgress(onProgress?: UploadProgress): AxiosRequestConfig {
  if (!onProgress) return {};
  return {
    onUploadProgress: (event: AxiosProgressEvent) => {
      if (!event.total) return;
      const percent = Math.round((event.loaded / event.total) * 100);
      onProgress(percent);
    },
  };
}

export interface FileListResponse {
  files: ChatbotFile[];
}

export interface UrlListResponse {
  urls: ChatbotURL[];
}

export interface ShareLinkResponse {
  share_token: string;
  share_url: string;
}

export interface VectorStoreFileCounts {
  total?: number;
  in_progress?: number;
  completed?: number;
  failed?: number;
  cancelled?: number;
}

export interface VectorStoreStats {
  vector_store_id?: string | null;
  status?: string;
  file_counts?: VectorStoreFileCounts;
  usage_bytes?: number;
}

export const chatbotAPI = {
  list: () => client.get<Chatbot[]>("/chatbots/"),
  get: (id: string) => client.get<Chatbot>(`/chatbots/${id}`),
  create: (data: ChatbotCreate) => client.post<Chatbot>("/chatbots/", data),
  update: (id: string, data: ChatbotUpdate) => client.put<Chatbot>(`/chatbots/${id}`, data),
  delete: (id: string) => client.delete<void>(`/chatbots/${id}`),
  publish: (id: string) => client.post<Chatbot>(`/chatbots/${id}/publish`),
  unpublish: (id: string) => client.post<Chatbot>(`/chatbots/${id}/unpublish`),

  listFiles: (id: string) => client.get<FileListResponse>(`/files/${id}/files`),
  uploadFile: (id: string, file: File, onProgress?: UploadProgress) => {
    const form = new FormData();
    form.append("file", file);
    return client.post<ChatbotFile>(`/files/${id}/files`, form, withProgress(onProgress));
  },
  uploadFilesBatch: (id: string, files: File[], onProgress?: UploadProgress) => {
    const form = new FormData();
    files.forEach((file) => form.append("files", file));
    return client.post<ChatbotFile[]>(`/files/${id}/files/batch`, form, withProgress(onProgress));
  },
  deleteFile: (chatbotId: string, fileId: string) =>
    client.delete<void>(`/files/${chatbotId}/files/${fileId}`),

  listUrls: (id: string) => client.get<UrlListResponse>(`/chatbots/${id}/urls`),
  addUrl: (id: string, url: string) =>
    client.post<ChatbotURL>(`/chatbots/${id}/urls`, { url }),
  deleteUrl: (chatbotId: string, urlId: string) =>
    client.delete<void>(`/chatbots/${chatbotId}/urls/${urlId}`),

  getVectorStoreStats: (id: string) =>
    client.get<VectorStoreStats>(`/chatbots/${id}/vector-store/stats`),

  generateShareLink: (id: string) =>
    client.post<ShareLinkResponse>(`/chatbots/${id}/share`),
  revokeShareLink: (id: string) => client.delete<void>(`/chatbots/${id}/share`),
};

export interface ChatHistoryResponse {
  messages: ChatMessage[];
  session?: ChatSession;
}

export const chatAPI = {
  getHistory: (chatbotId: string, sessionId: string) =>
    client.get<ChatHistoryResponse | ChatMessage[]>(
      `/chat/${chatbotId}/history${getShareQuery() || `?sessionId=${encodeURIComponent(sessionId)}`}`,
      {
        params: getShareQuery() ? { sessionId } : undefined,
      },
    ),

  sendMessage: (chatbotId: string, content: string, sessionId: string) =>
    client.post<ChatMessage>(`/chat/${chatbotId}`, {
      message: content,
      session_id: sessionId,
    }),

  streamMessage: async (
    chatbotId: string,
    content: string,
    sessionId: string,
    onChunk: (chunk: string) => void,
    onError: (error: unknown) => void,
    onComplete: () => void,
    controller?: AbortController,
  ): Promise<void> => {
    try {
      const response = await fetch(`${BASE_URL}/chat/${chatbotId}/stream`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify({ message: content, session_id: sessionId }),
        signal: controller?.signal,
      });

      if (!response.ok || !response.body) {
        throw new Error(`Stream request failed with status ${response.status}`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const events = buffer.split("\n\n");
        buffer = events.pop() ?? "";

        for (const event of events) {
          const dataLine = event
            .split("\n")
            .find((line) => line.startsWith("data:"));
          if (!dataLine) continue;
          const payload = dataLine.replace(/^data:\s?/, "").trim();
          if (!payload || payload === "[DONE]") continue;
          try {
            const parsed = JSON.parse(payload) as {
              content?: string;
              delta?: string;
            };
            const chunk = parsed.content ?? parsed.delta ?? "";
            if (chunk) onChunk(chunk);
          } catch {
            onChunk(payload);
          }
        }
      }
      onComplete();
    } catch (error) {
      if ((error as { name?: string }).name === "AbortError") {
        onComplete();
        return;
      }
      onError(error);
    }
  },

  submitFeedback: (chatbotId: string, messageId: string, rating: number, feedback?: string) =>
    client.post<void>(`/chat/${chatbotId}/feedback`, {
      message_id: messageId,
      rating,
      feedback,
    }),

  deleteHistory: (chatbotId: string, sessionId: string) =>
    client.delete<void>(`/chat/${chatbotId}/history`, {
      params: { sessionId },
    }),
};

export interface KeyUpsertPayload {
  provider: APIKeyInfo["provider"];
  api_key: string;
}

export const keysAPI = {
  list: () => client.get<APIKeyInfo[]>("/keys/"),
  upsert: (payload: KeyUpsertPayload) => client.post<APIKeyInfo>("/keys/", payload),
  delete: (provider: APIKeyInfo["provider"]) => client.delete<void>(`/keys/${provider}`),
};

export { client as apiClient };
