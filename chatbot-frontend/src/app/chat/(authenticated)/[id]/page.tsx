"use client";

import dynamic from "next/dynamic";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useChat } from "@/hooks/use-chat";
import { useChatbot } from "@/hooks/use-chatbot";
import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";
import {
  Bot,
  Clock,
  Copy,
  Cpu,
  FileText,
  Globe2,
  RefreshCw,
  Search,
  Send,
  Settings,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  User,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

const MarkdownRenderer = dynamic(
  () => import("@/components/markdown-renderer").then((mod) => mod.MarkdownRenderer),
  {
    loading: () => <div className="text-sm text-slate-500 animate-pulse">Rendering response…</div>,
  },
);

export default function ChatPage() {
  const params = useParams();
  const router = useRouter();
  const chatbotId = params.id as string;
  const { chatbot } = useChatbot(chatbotId);
  const {
    messages,
    loading,
    streaming,
    sendStreamingMessage,
    submitFeedback,
    loadHistory,
    clearChat,
  } = useChat({
    chatbotId,
    isPublished: chatbot?.is_published,
  });

  const [input, setInput] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const providerMeta = chatbot ? PROVIDER_META[chatbot.ai_provider] : undefined;
  const modelLabel = chatbot?.model?.trim() || providerMeta?.defaultModelLabel;
  const showSearchStatus = Boolean(chatbot?.enable_web_search && (loading || streaming));
  const searchLabel = chatbot?.web_search_provider === "firecrawl" ? "Crawling…" : "Searching…";

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const handleSend = async () => {
    if (!input.trim() || loading || streaming) return;

    const messageContent = input;
    setInput("");

    try {
      await sendStreamingMessage(messageContent);
    } catch (error) {
      console.error("Failed to send message:", error);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success("Copied to clipboard");
  };

  const handleRating = async (messageId: string, rating: number) => {
    try {
      await submitFeedback(messageId, rating);
    } catch (error) {
      console.error("Failed to submit feedback:", error);
    }
  };

  const regenerateResponse = async (messageIndex: number) => {
    const userMessage = messages[messageIndex - 1];
    if (!userMessage || userMessage.role !== "user") return;

    try {
      await sendStreamingMessage(userMessage.content);
    } catch (error) {
      console.error("Failed to regenerate response:", error);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-800/5 via-white to-lime-500/5">
      <div className="container mx-auto max-w-6xl h-screen flex flex-col py-4 px-4">
        {/* Chat Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="flex-shrink-0 mb-6"
        >
          <Card className="bg-white/90 backdrop-blur-sm border-0 shadow-lg rounded-3xl">
            <CardHeader className="pb-4 pt-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-4">
                  <motion.div
                    animate={{
                      rotate: [0, 10, -10, 0],
                      scale: [1, 1.1, 1],
                    }}
                    transition={{
                      duration: 3,
                      repeat: Infinity,
                      ease: "easeInOut",
                    }}
                    className="w-14 h-14 bg-gradient-to-r from-slate-800 to-lime-500 rounded-2xl flex items-center justify-center shadow-lg"
                  >
                    <Bot className="h-7 w-7 text-white" />
                  </motion.div>
                  <div>
                    <CardTitle className="text-2xl text-gray-900 font-bold">
                      {chatbot?.name || "Course Assistant"}
                    </CardTitle>
                    <CardDescription className="text-base text-gray-600">
                      Your AI-powered course companion
                    </CardDescription>
                  </div>
                </div>
                <div className="flex items-center space-x-4">
                  {providerMeta && (
                    <div className="flex items-center space-x-2">
                      <Badge
                        className={cn(
                          "flex items-center gap-1.5 px-3 py-1 font-semibold",
                          providerMeta.badgeClass,
                        )}
                      >
                        <providerMeta.Icon className="h-3.5 w-3.5" />
                        {providerMeta.label}
                      </Badge>
                      {modelLabel && (
                        <Badge className="flex items-center gap-1.5 px-3 py-1 bg-slate-100 text-slate-700 border border-slate-200">
                          <Cpu className="h-3.5 w-3.5" />
                          {modelLabel}
                        </Badge>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 rounded-xl border-slate-200 text-slate-700 hover:text-slate-900"
                        onClick={() => router.push(`/dashboard/${chatbotId}/edit`)}
                      >
                        <Settings className="mr-2 h-3.5 w-3.5" />
                        Edit Provider
                      </Button>
                    </div>
                  )}
                  {showSearchStatus && (
                    <Badge className="flex items-center gap-1.5 px-3 py-1 bg-blue-100 text-blue-700 border border-blue-200 animate-pulse">
                      <Search className="h-3.5 w-3.5" />
                      {searchLabel}
                    </Badge>
                  )}
                  {!chatbot?.is_published && (
                    <Badge className="bg-amber-100 text-amber-800 border-amber-200 px-3 py-1">
                      Demo Mode
                    </Badge>
                  )}
                  <Badge className="bg-green-100 text-green-800 border-green-200 px-3 py-1">
                    <div className="w-2 h-2 bg-green-500 rounded-full mr-2 animate-pulse"></div>
                    Online
                  </Badge>
                  {messages.length > 0 && (
                    <motion.button
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={async () => {
                        if (confirm("Are you sure you want to clear your chat history?")) {
                          await clearChat();
                        }
                      }}
                      className="p-2 rounded-xl bg-slate-800/10 text-slate-800 hover:bg-slate-800 hover:text-white transition-colors"
                      title="Clear chat history"
                    >
                      <Trash2 className="h-5 w-5" />
                    </motion.button>
                  )}
                </div>
              </div>
            </CardHeader>
          </Card>
        </motion.div>

        {/* Messages Container */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.2, duration: 0.6 }}
          className="flex-1 min-h-0"
        >
          <Card className="h-full border-0 shadow-xl bg-white/90 backdrop-blur-sm rounded-3xl flex flex-col overflow-hidden">
            <CardContent className="flex-1 p-8 overflow-hidden flex flex-col">
              {/* Messages */}
              <div className="flex-1 overflow-y-auto space-y-6 pr-2 scrollbar-thin scrollbar-thumb-gray-300 scrollbar-track-transparent">
                {Array.isArray(messages) &&
                  messages.map((message, index) => (
                    <motion.div
                      key={message.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.1 }}
                      className={cn(
                        "flex w-full",
                        message.role === "user" ? "justify-end" : "justify-start",
                      )}
                    >
                      <div
                        className={cn(
                          "flex max-w-[80%] space-x-4",
                          message.role === "user" ? "flex-row-reverse space-x-reverse" : "flex-row",
                        )}
                      >
                        {/* Avatar */}
                        <motion.div
                          whileHover={{ scale: 1.1, rotate: 5 }}
                          className={cn(
                            "w-10 h-10 rounded-2xl flex items-center justify-center shadow-lg flex-shrink-0",
                            message.role === "user"
                              ? "bg-gradient-to-br from-slate-700 to-slate-800"
                              : "bg-gradient-to-br from-slate-800 to-lime-500",
                          )}
                        >
                          {message.role === "user" ? (
                            <User className="h-5 w-5 text-white" />
                          ) : (
                            <Bot className="h-5 w-5 text-white" />
                          )}
                        </motion.div>

                        {/* Message Content */}
                        <div className="flex-1 space-y-3">
                          <motion.div
                            whileHover={{ scale: 1.01, y: -2 }}
                            transition={{ duration: 0.2 }}
                            className={cn(
                              "group relative rounded-3xl px-6 py-4 shadow-lg",
                              message.role === "user"
                                ? "bg-gradient-to-br from-slate-700 to-slate-800 text-white"
                                : "bg-gradient-to-br from-gray-50 to-white border border-gray-200 text-gray-900",
                            )}
                          >
                            <MarkdownRenderer
                              content={message.content}
                              className="text-sm leading-relaxed font-medium"
                            />

                            {/* Sources */}
                            {message.sources && message.sources.length > 0 && (
                              <div className="mt-4 pt-4 border-t border-opacity-20 border-white">
                                <p className="text-xs font-semibold mb-3 flex items-center">
                                  <FileText className="h-3 w-3 mr-1.5" />
                                  Sources:
                                </p>
                                <div className="space-y-2">
                                  {message.sources.map((source, idx) => (
                                    <motion.div
                                      key={idx}
                                      initial={{ opacity: 0, x: -10 }}
                                      animate={{ opacity: 1, x: 0 }}
                                      transition={{ delay: idx * 0.1 }}
                                      className="flex items-start space-x-2 text-xs bg-white/10 rounded-2xl p-3"
                                    >
                                      <FileText className="h-3 w-3 mt-0.5 flex-shrink-0" />
                                      <div>
                                        <span className="font-semibold">{source.fileName}</span>
                                        {source.quote && (
                                          <p className="mt-1 opacity-80 italic">
                                            &ldquo;{source.quote}&rdquo;
                                          </p>
                                        )}
                                      </div>
                                    </motion.div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Timestamp */}
                            <div className="flex items-center justify-between mt-3 pt-3 border-t border-opacity-20 border-white">
                              <span className="text-xs flex items-center opacity-80">
                                <Clock className="h-3 w-3 mr-1.5" />
                                {message.createdAt
                                  ? (() => {
                                      const date = new Date(message.createdAt);
                                      return isNaN(date.getTime())
                                        ? "Just now"
                                        : date.toLocaleTimeString([], {
                                            hour: "2-digit",
                                            minute: "2-digit",
                                          });
                                    })()
                                  : "Just now"}
                              </span>
                            </div>
                          </motion.div>

                          {/* Actions */}
                          {message.role === "assistant" && (
                            <div className="flex items-center space-x-2">
                              <motion.button
                                whileHover={{ scale: 1.1 }}
                                whileTap={{ scale: 0.9 }}
                                onClick={() => copyToClipboard(message.content)}
                                className="p-2 rounded-xl bg-gray-100 hover:bg-gray-200 transition-colors"
                              >
                                <Copy className="h-4 w-4 text-gray-600" />
                              </motion.button>
                              <motion.button
                                whileHover={{ scale: 1.1, rotate: 180 }}
                                whileTap={{ scale: 0.9 }}
                                onClick={() => regenerateResponse(index)}
                                className="p-2 rounded-xl bg-gray-100 hover:bg-gray-200 transition-colors"
                              >
                                <RefreshCw className="h-4 w-4 text-gray-600" />
                              </motion.button>
                              <div className="flex items-center space-x-1 ml-2">
                                <motion.button
                                  whileHover={{ scale: 1.1 }}
                                  whileTap={{ scale: 0.9 }}
                                  onClick={() => handleRating(message.id, 1)}
                                  className={cn(
                                    "p-2 rounded-xl transition-colors",
                                    message.rating === 1
                                      ? "bg-green-100 text-green-600"
                                      : "bg-gray-100 hover:bg-gray-200 text-gray-600",
                                  )}
                                >
                                  <ThumbsUp className="h-4 w-4" />
                                </motion.button>
                                <motion.button
                                  whileHover={{ scale: 1.1 }}
                                  whileTap={{ scale: 0.9 }}
                                  onClick={() => handleRating(message.id, -1)}
                                  className={cn(
                                    "p-2 rounded-xl transition-colors",
                                    message.rating === -1
                                      ? "bg-red-100 text-red-600"
                                      : "bg-gray-100 hover:bg-gray-200 text-gray-600",
                                  )}
                                >
                                  <ThumbsDown className="h-4 w-4" />
                                </motion.button>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  ))}

                {/* Typing Indicator */}
                <AnimatePresence>
                  {(loading || streaming) && (
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -20 }}
                      className="flex justify-start"
                    >
                      <div className="flex max-w-[80%] space-x-4">
                        {/* AI Avatar */}
                        <motion.div
                          whileHover={{ scale: 1.1, rotate: 5 }}
                          className="w-10 h-10 rounded-2xl bg-gradient-to-br from-slate-800 to-lime-500 flex items-center justify-center shadow-lg flex-shrink-0"
                        >
                          <motion.div
                            animate={{ rotate: 360 }}
                            transition={{
                              duration: 2,
                              repeat: Infinity,
                              ease: "linear",
                            }}
                          >
                            <Sparkles className="h-5 w-5 text-white" />
                          </motion.div>
                        </motion.div>

                        {/* Thinking Dots - Aligned with Avatar */}
                        <div className="flex items-center h-10">
                          <div className="flex space-x-1.5">
                            {[0, 1, 2].map((i) => (
                              <motion.div
                                key={i}
                                animate={{
                                  scale: [1, 1.4, 1],
                                  opacity: [0.5, 1, 0.5],
                                }}
                                transition={{
                                  duration: 1.2,
                                  repeat: Infinity,
                                  delay: i * 0.2,
                                }}
                                className="w-2.5 h-2.5 bg-gradient-to-r from-slate-800 to-lime-500 rounded-full"
                              />
                            ))}
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div ref={messagesEndRef} />
              </div>

              {/* Input Area */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
                className="mt-6 pt-6 border-t border-gray-200/60"
              >
                <div className="flex space-x-4">
                  <Input
                    placeholder="Ask me anything about your course..."
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyPress={handleKeyPress}
                    disabled={loading}
                    className="flex-1 rounded-2xl border-gray-200 focus:border-slate-800 focus:ring-slate-800/20 h-14 px-6 text-base font-medium bg-gray-50/50 backdrop-blur-sm transition-all duration-300 hover:bg-white focus:bg-white shadow-sm"
                  />
                  <motion.div whileHover={{ scale: 1.05, rotate: 2 }} whileTap={{ scale: 0.95 }}>
                    <Button
                      onClick={handleSend}
                      disabled={loading || streaming || !input.trim()}
                      className="bg-gradient-to-r from-slate-800 to-lime-500 hover:from-slate-800/90 hover:to-lime-500/90 text-white rounded-2xl px-8 h-14 shadow-lg hover:shadow-xl transition-all duration-300 font-semibold text-base"
                    >
                      {loading || streaming ? (
                        <motion.div
                          animate={{ rotate: 360 }}
                          transition={{
                            duration: 1,
                            repeat: Infinity,
                            ease: "linear",
                          }}
                        >
                          <Sparkles className="h-5 w-5" />
                        </motion.div>
                      ) : (
                        <Send className="h-5 w-5" />
                      )}
                    </Button>
                  </motion.div>
                </div>
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.6 }}
                  className="text-sm text-gray-500 mt-4 text-center font-medium"
                >
                  AI responses may contain errors. Always verify important information with official
                  sources.
                </motion.p>
              </motion.div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}

type ProviderMeta = {
  label: string;
  badgeClass: string;
  defaultModelLabel: string;
  Icon: LucideIcon;
};

const PROVIDER_META: Record<"openai" | "gemini" | "openrouter", ProviderMeta> = {
  openai: {
    label: "OpenAI",
    badgeClass: "bg-sky-100 text-sky-800 border border-sky-200",
    defaultModelLabel: "gpt-5-mini",
    Icon: Sparkles,
  },
  gemini: {
    label: "Gemini",
    badgeClass: "bg-purple-100 text-purple-800 border border-purple-200",
    defaultModelLabel: "gemini-2.5-flash",
    Icon: Sparkles,
  },
  openrouter: {
    label: "OpenRouter",
    badgeClass: "bg-emerald-100 text-emerald-800 border border-emerald-200",
    defaultModelLabel: "router-default",
    Icon: Globe2,
  },
};
