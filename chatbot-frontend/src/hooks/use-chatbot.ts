import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import { chatbotAPI } from "@/lib/api";
import { Chatbot, ChatbotCreate, ChatbotUpdate } from "@/types/chatbot";

export function useChatbots() {
  const [chatbots, setChatbots] = useState<Chatbot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchChatbots = useCallback(async () => {
    try {
      setLoading(true);
      const response = await chatbotAPI.list();
      setChatbots(response.data);
      setError(null);
    } catch {
      setError("Failed to fetch chatbots");
      toast.error("Failed to load chatbots");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchChatbots();
  }, [fetchChatbots]);

  const createChatbot = async (data: ChatbotCreate) => {
    try {
      const response = await chatbotAPI.create(data);
      setChatbots([...chatbots, response.data]);
      toast.success("Chatbot created successfully");
      return response.data;
    } catch (err) {
      toast.error("Failed to create chatbot");
      throw err;
    }
  };

  const updateChatbot = async (id: string, data: ChatbotUpdate) => {
    try {
      const response = await chatbotAPI.update(id, data);
      setChatbots(chatbots.map((bot) => (bot.id === id ? response.data : bot)));
      toast.success("Chatbot updated successfully");
      return response.data;
    } catch (err) {
      toast.error("Failed to update chatbot");
      throw err;
    }
  };

  const deleteChatbot = async (id: string) => {
    try {
      await chatbotAPI.delete(id);
      setChatbots(chatbots.filter((bot) => bot.id !== id));
      toast.success("Chatbot deleted successfully");
    } catch (err) {
      toast.error("Failed to delete chatbot");
      throw err;
    }
  };

  const publishChatbot = async (id: string) => {
    try {
      const response = await chatbotAPI.publish(id);
      setChatbots(chatbots.map((bot) => (bot.id === id ? response.data : bot)));
      toast.success("Chatbot published successfully");
      return response.data;
    } catch (err) {
      toast.error("Failed to publish chatbot");
      throw err;
    }
  };

  const unpublishChatbot = async (id: string) => {
    try {
      const response = await chatbotAPI.unpublish(id);
      setChatbots(chatbots.map((bot) => (bot.id === id ? response.data : bot)));
      toast.success("Chatbot unpublished successfully");
      return response.data;
    } catch (err) {
      toast.error("Failed to unpublish chatbot");
      throw err;
    }
  };

  return {
    chatbots,
    loading,
    error,
    createChatbot,
    updateChatbot,
    deleteChatbot,
    publishChatbot,
    unpublishChatbot,
    refetch: fetchChatbots,
  };
}

export function useChatbot(id: string) {
  const [chatbot, setChatbot] = useState<Chatbot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchChatbot = useCallback(async () => {
    if (!id) return;

    try {
      setLoading(true);
      const response = await chatbotAPI.get(id);
      setChatbot(response.data);
      setError(null);
    } catch {
      setError("Failed to fetch chatbot");
      toast.error("Failed to load chatbot");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchChatbot();
  }, [fetchChatbot]);

  return {
    chatbot,
    loading,
    error,
    refetch: fetchChatbot,
  };
}
