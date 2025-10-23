import { chatAPI } from "@/lib/api";
import { generateUUID } from "@/lib/uuid";
import { ChatMessage } from "@/types/chat";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

interface UseChatOptions {
  chatbotId: string;
  sessionId?: string;
  isPublished?: boolean;
  onMessage?: (message: ChatMessage) => void;
  onError?: (error: unknown) => void;
}

export function useChat({
  chatbotId,
  sessionId: initialSessionId,
  isPublished: _isPublished = false,
  onMessage,
  onError,
}: UseChatOptions) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [sessionId, setSessionId] = useState(initialSessionId || "");
  const abortControllerRef = useRef<AbortController | null>(null);

  // Generate or retrieve session ID
  const getSessionId = useCallback(() => {
    if (sessionId) return sessionId;

    // Check if we're on the client side before accessing storage
    if (typeof window === "undefined") {
      // On server side, generate a temporary session ID
      const tempSessionId = generateUUID();
      setSessionId(tempSessionId);
      return tempSessionId;
    }

    // Use localStorage for persistence
    const storageKey = `chat-session-${chatbotId}`;

    const storedSessionId = localStorage.getItem(storageKey);
    if (storedSessionId) {
      setSessionId(storedSessionId);
      return storedSessionId;
    }

    const newSessionId = generateUUID();
    localStorage.setItem(storageKey, newSessionId);
    setSessionId(newSessionId);
    return newSessionId;
  }, [chatbotId, sessionId]);

  // Initialize session ID on client side
  useEffect(() => {
    if (typeof window !== "undefined" && !initialSessionId && !sessionId) {
      const storageKey = `chat-session-${chatbotId}`;
      const storedSessionId = localStorage.getItem(storageKey);

      if (storedSessionId) {
        setSessionId(storedSessionId);
      } else {
        const newSessionId = generateUUID();
        localStorage.setItem(storageKey, newSessionId);
        setSessionId(newSessionId);
      }
    }
  }, [chatbotId, initialSessionId, sessionId]);

  // Load chat history
  const loadHistory = useCallback(async () => {
    try {
      setLoading(true);
      const response = await chatAPI.getHistory(chatbotId, getSessionId());

      // Ensure we have an array of messages
      // Backend might return messages directly as array or wrapped in an object
      const responseData = response.data;
      let messages: ChatMessage[] = [];

      if (Array.isArray(responseData)) {
        messages = responseData;
      } else if (responseData && typeof responseData === "object" && "messages" in responseData) {
        messages = (responseData as { messages: ChatMessage[] }).messages;
      } else {
        // Unexpected history response format
      }

      // Fix field mapping from backend (snake_case -> camelCase)
      messages = messages.map(
        (msg: ChatMessage & { conversation_id?: string; created_at?: string }) => ({
          id: msg.id,
          conversationId: msg.conversationId || msg.conversation_id || getSessionId(),
          role: msg.role,
          content: msg.content,
          createdAt: msg.createdAt || msg.created_at || new Date().toISOString(),
          sources: msg.sources || [],
          rating: msg.rating,
          feedback: msg.feedback,
        }),
      );

      setMessages(messages);
    } catch (err) {
      console.error("Failed to load chat history:", err);
      setMessages([]); // Set empty array on error
    } finally {
      setLoading(false);
    }
  }, [chatbotId, getSessionId]);

  // Send message (non-streaming)
  const sendMessage = async (content: string) => {
    try {
      setLoading(true);

      // Add user message immediately
      const userMessage: ChatMessage = {
        id: generateUUID(),
        conversationId: getSessionId(),
        role: "user",
        content,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, userMessage]);

      // Send to API
      const response = await chatAPI.sendMessage(chatbotId, content, getSessionId());
      const assistantMessage = response.data;

      setMessages((prev) => [...prev, assistantMessage]);
      onMessage?.(assistantMessage);

      return assistantMessage;
    } catch (err) {
      onError?.(err);
      toast.error("Failed to send message");
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // Send message with streaming
  const sendStreamingMessage = async (content: string) => {
    try {
      setStreaming(true);

      // Add user message immediately
      const userMessage: ChatMessage = {
        id: generateUUID(),
        conversationId: getSessionId(),
        role: "user",
        content,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, userMessage]);

      // Create assistant message placeholder
      const assistantMessageId = generateUUID();
      const assistantMessage: ChatMessage = {
        id: assistantMessageId,
        conversationId: getSessionId(),
        role: "assistant",
        content: "",
        createdAt: new Date().toISOString(),
        sources: [],
      };
      setMessages((prev) => [...prev, assistantMessage]);

      // Stream response
      let fullContent = "";
      const controller = new AbortController();
      abortControllerRef.current = controller;
      await chatAPI.streamMessage(
        chatbotId,
        content,
        getSessionId(),
        (chunk) => {
          fullContent += chunk;
          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === assistantMessageId ? { ...msg, content: fullContent } : msg,
            ),
          );
        },
        (error) => {
          onError?.(error);
          toast.error("Streaming error occurred");
        },
        () => {
          // Streaming complete
          const completeMessage = {
            ...assistantMessage,
            content: fullContent,
          };
          onMessage?.(completeMessage);
        },
        controller,
      );

      return assistantMessage;
    } catch (err) {
      onError?.(err);
      toast.error("Failed to send message");
      throw err;
    } finally {
      setStreaming(false);
      abortControllerRef.current = null;
    }
  };

  // Submit feedback
  const submitFeedback = async (messageId: string, rating: number, feedback?: string) => {
    try {
      await chatAPI.submitFeedback(chatbotId, messageId, rating, feedback);

      // Update message with feedback
      setMessages((prev) =>
        prev.map((msg) => (msg.id === messageId ? { ...msg, rating, feedback } : msg)),
      );

      toast.success("Thank you for your feedback!");
    } catch (err) {
      toast.error("Failed to submit feedback");
      throw err;
    }
  };

  // Clear chat
  const clearChat = async () => {
    try {
      // Call the delete history API
      await chatAPI.deleteHistory(chatbotId, getSessionId());

      // Clear local messages
      setMessages([]);

      // Generate new session ID
      const newSessionId = generateUUID();
      const storageKey = `chat-session-${chatbotId}`;
      localStorage.setItem(storageKey, newSessionId);
      setSessionId(newSessionId);

      toast.success("Chat history cleared");
    } catch (err) {
      console.error("Failed to clear chat history:", err);
      toast.error("Failed to clear chat history");
    }
  };

  // Stop streaming
  const stopStreaming = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
      setStreaming(false);
    }
  };

  return {
    messages,
    loading,
    streaming,
    sessionId: getSessionId(),
    sendMessage,
    sendStreamingMessage,
    submitFeedback,
    loadHistory,
    clearChat,
    stopStreaming,
  };
}
