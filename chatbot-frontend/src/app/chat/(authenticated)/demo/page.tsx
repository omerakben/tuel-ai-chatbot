"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { generateUUID } from "@/lib/uuid";
import { Bot, Copy, RefreshCw, Send, Sparkles, User } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
}

// Demo responses for showcasing
const demoResponses = [
  "I'm a demo AI assistant for Tuel AI Platform courses. In a real chatbot, I would have access to your course materials and provide accurate, citation-backed responses.",
  "I can help with course content, assignments, schedules, and answer questions based on the materials your instructor has uploaded.",
  "This is just a demo to show how the chat interface works. Create your own chatbot to experience the full functionality with OpenAI's powerful language models!",
  "In a real implementation, I would search through your course documents and provide specific answers with source citations.",
];

const messageVariants = {
  hidden: { opacity: 0, y: 20, scale: 0.95 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
  },
  exit: {
    opacity: 0,
    scale: 0.95,
  },
};

export default function DemoChatPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [responseIndex, setResponseIndex] = useState(0);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Add welcome message with animation
    setTimeout(() => {
      setMessages([
        {
          id: "welcome",
          role: "assistant",
          content:
            "Welcome to the Tuel AI Chatbot demo! This is a preview of how your custom chatbot will work. Ask me anything to see the interface in action!",
          timestamp: new Date(),
        },
      ]);
    }, 500);
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const handleSend = async () => {
    if (!input.trim() || loading) return;

    const userMessage: Message = {
      id: generateUUID(),
      role: "user",
      content: input,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setLoading(true);

    // Simulate API delay with realistic typing indicator
    setTimeout(
      () => {
        const aiMessage: Message = {
          id: generateUUID(),
          role: "assistant",
          content: demoResponses[responseIndex % demoResponses.length],
          timestamp: new Date(),
        };

        setMessages((prev) => [...prev, aiMessage]);
        setResponseIndex((prev) => prev + 1);
        setLoading(false);
      },
      1500 + Math.random() * 1000,
    );
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const copyMessage = (content: string) => {
    navigator.clipboard.writeText(content);
    toast.success("Message copied to clipboard!");
  };

  const resetChat = () => {
    setMessages([
      {
        id: "welcome",
        role: "assistant",
        content:
          "Chat reset! Welcome back to the Tuel AI Chatbot demo! Ask me anything to see the interface in action!",
        timestamp: new Date(),
      },
    ]);
    setResponseIndex(0);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-800/5 via-white to-lime-500/5">
      <div className="container mx-auto max-w-6xl h-screen flex flex-col py-4 px-4">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="flex-shrink-0 mb-6"
        >
          <Card className="bg-white/90 backdrop-blur-sm border-0 shadow-lg rounded-3xl">
            <CardHeader className="pb-2 pt-4">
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
                    <CardTitle className="text-2xl text-gray-900 font-bold">Tuel AI Demo</CardTitle>
                    <CardDescription className="text-base text-gray-600">
                      Experience your future AI course assistant
                    </CardDescription>
                  </div>
                </div>
                <div className="flex items-center space-x-4">
                  <Badge className="bg-green-100 text-green-800 border-green-200 px-3 py-1">
                    <div className="w-2 h-2 bg-green-500 rounded-full mr-2 animate-pulse"></div>
                    Online
                  </Badge>
                  <motion.button
                    whileHover={{ scale: 1.1, rotate: 360 }}
                    transition={{ duration: 0.3 }}
                    onClick={resetChat}
                    className="p-3 rounded-2xl bg-gray-100 hover:bg-gray-200 transition-colors"
                  >
                    <RefreshCw className="h-5 w-5 text-gray-600" />
                  </motion.button>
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
            <CardContent className="flex-1 p-4 overflow-hidden flex flex-col">
              {/* Messages */}
              <div className="flex-1 overflow-y-auto space-y-4 pr-2 scrollbar-thin scrollbar-thumb-gray-300 scrollbar-track-transparent">
                <AnimatePresence initial={false}>
                  {messages.map((message) => (
                    <motion.div
                      key={message.id}
                      variants={messageVariants}
                      initial="hidden"
                      animate="visible"
                      exit="exit"
                      layout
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

                        {/* Message Bubble */}
                        <motion.div
                          whileHover={{ scale: 1.01, y: -2 }}
                          transition={{ duration: 0.2 }}
                          className={cn(
                            "group relative rounded-3xl px-4 py-3 shadow-lg",
                            message.role === "user"
                              ? "bg-gradient-to-br from-slate-700 to-slate-800 text-white"
                              : "bg-gradient-to-br from-gray-50 to-white border border-gray-200 text-gray-900",
                          )}
                        >
                          <div className="flex items-end justify-between">
                            <p className="text-sm leading-relaxed whitespace-pre-wrap font-medium flex-1 mr-3">
                              {message.content}
                            </p>

                            {/* Compact timestamp and copy button */}
                            <div className="flex items-center space-x-2 flex-shrink-0">
                              <span
                                className={cn(
                                  "text-xs font-medium",
                                  message.role === "user" ? "text-white/70" : "text-gray-400",
                                )}
                              >
                                {message.timestamp.toLocaleTimeString([], {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </span>

                              <motion.button
                                whileHover={{ scale: 1.2, rotate: 10 }}
                                whileTap={{ scale: 0.9 }}
                                onClick={() => copyMessage(message.content)}
                                className={cn(
                                  "opacity-0 group-hover:opacity-100 transition-all duration-200 p-1.5 rounded-lg",
                                  message.role === "user"
                                    ? "hover:bg-white/20 text-white/70 hover:text-white"
                                    : "hover:bg-gray-200 text-gray-400 hover:text-gray-600",
                                )}
                              >
                                <Copy className="h-3 w-3" />
                              </motion.button>
                            </div>
                          </div>
                        </motion.div>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>

                {/* Typing Indicator */}
                <AnimatePresence>
                  {loading && (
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
                className="mt-4 pt-4 border-t border-gray-200/60"
              >
                <div className="flex space-x-4">
                  <Input
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyPress={handleKeyPress}
                    placeholder="Ask me anything about your course..."
                    disabled={loading}
                    className="flex-1 rounded-2xl border-gray-200 focus:border-slate-800 focus:ring-slate-800/20 h-12 px-6 text-base font-medium bg-gray-50/50 backdrop-blur-sm transition-all duration-300 hover:bg-white focus:bg-white shadow-sm"
                  />
                  <motion.div whileHover={{ scale: 1.05, rotate: 2 }} whileTap={{ scale: 0.95 }}>
                    <Button
                      onClick={handleSend}
                      disabled={loading || !input.trim()}
                      className="bg-gradient-to-r from-slate-800 to-lime-500 hover:from-slate-800/90 hover:to-lime-500/90 text-white rounded-2xl px-6 h-12 shadow-lg hover:shadow-xl transition-all duration-300 font-semibold text-base"
                    >
                      {loading ? (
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

                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.6 }}
                  className="flex flex-wrap gap-2 mt-3"
                >
                  {[
                    "What are the main topics covered?",
                    "When is the next assignment due?",
                    "How can I improve my grade?",
                    "Explain this concept",
                  ].map((suggestion, index) => (
                    <motion.button
                      key={suggestion}
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: 0.7 + index * 0.1 }}
                      whileHover={{ scale: 1.05, y: -2 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => setInput(suggestion)}
                      className="text-sm px-3 py-2 bg-gradient-to-r from-gray-100 to-gray-50 hover:from-slate-800/10 hover:to-lime-500/10 text-gray-700 hover:text-gray-900 rounded-2xl transition-all duration-300 font-medium border border-gray-200 hover:border-slate-800/20 shadow-sm hover:shadow-md"
                    >
                      {suggestion}
                    </motion.button>
                  ))}
                </motion.div>
              </motion.div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}
