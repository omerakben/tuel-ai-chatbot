"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { GlowCard } from "@/components/ui/glow-card";
import { Input } from "@/components/ui/input";
import { MagneticButton } from "@/components/ui/magnetic-button";
import { useChatbots } from "@/hooks/use-chatbot";
import { isAdminFromToken } from "@/lib/auth-utils";
import type { AuthSessionPayload } from "@/services/auth.service";
import { Chatbot } from "@/types/chatbot";
import {
  Bot,
  Edit,
  Eye,
  EyeOff,
  MessageSquare,
  MoreVertical,
  Search,
  Share2,
  Trash2,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useSession } from "next-auth/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

const ShareLinkModal = dynamic(
  () => import("@/components/share-link-modal").then((mod) => mod.ShareLinkModal),
  { ssr: false },
);

const FloatingElements = dynamic(
  () => import("@/components/ui/floating-elements").then((mod) => mod.FloatingElements),
  { ssr: false },
);

const DashboardHero = dynamic(
  () => import("@/components/ui/dashboard-hero").then((mod) => mod.DashboardHero),
  { ssr: false },
);

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
  },
};

export default function DashboardPage() {
  const { chatbots, loading, deleteChatbot, publishChatbot, unpublishChatbot } = useChatbots();
  const { data: session, status } = useSession();
  const [searchQuery, setSearchQuery] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [shareModalState, setShareModalState] = useState<{
    isOpen: boolean;
    chatbotId: string;
    chatbotName: string;
  }>({
    isOpen: false,
    chatbotId: "",
    chatbotName: "",
  });

  const backendToken = useMemo(() => {
    return (session as AuthSessionPayload | null)?.backendToken ?? null;
  }, [session]);

  useEffect(() => {
    if (status === "loading") {
      return;
    }

    if (status === "authenticated") {
      setIsAdmin(isAdminFromToken(backendToken));
      return;
    }

    setIsAdmin(false);
  }, [status, backendToken]);

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this chatbot?")) return;

    try {
      await deleteChatbot(id);
    } catch (error) {
      console.error("Failed to delete chatbot:", error);
    }
  };

  const handlePublish = async (id: string) => {
    try {
      await publishChatbot(id);
    } catch (error) {
      console.error("Failed to publish chatbot:", error);
    }
  };

  const handleUnpublish = async (id: string) => {
    try {
      await unpublishChatbot(id);
    } catch (error) {
      console.error("Failed to unpublish chatbot:", error);
    }
  };

  const filteredChatbots = useMemo(() => {
    if (!searchQuery.trim()) {
      return chatbots;
    }
    const normalized = searchQuery.toLowerCase();
    return chatbots.filter((bot) => {
      const nameMatch = bot.name.toLowerCase().includes(normalized);
      const descriptionMatch = (bot.description || "").toLowerCase().includes(normalized);
      return nameMatch || descriptionMatch;
    });
  }, [chatbots, searchQuery]);

  const getStatusBadge = (isPublished: boolean) => {
    return (
      <Badge
        variant={isPublished ? "default" : "secondary"}
        className={
          isPublished
            ? "bg-green-100 text-green-600 border-green-200 font-medium"
            : "bg-lime-500/20 text-lime-600 border-lime-500/30 font-medium"
        }
      >
        {isPublished ? "Online" : "Draft"}
      </Badge>
    );
  };

  // Check if chatbot has changes since last publish
  const hasChangesAfterPublish = (chatbot: Chatbot): boolean => {
    if (!chatbot.is_published || !chatbot.published_at) {
      return true; // Not published yet, so publish is always enabled
    }

    const publishedTime = new Date(chatbot.published_at).getTime();
    const updatedTime = new Date(chatbot.updated_at).getTime();

    return updatedTime > publishedTime;
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-800/20 via-lime-500/15 to-slate-800/20 relative overflow-hidden">
      {/* Optimized Floating Elements Background - Reduced from 30 to 10 */}
      <FloatingElements count={10} />

      <div className="container mx-auto py-6 px-4 max-w-7xl relative z-10">
        {/* Spectacular Hero Section */}
        <DashboardHero />

        {/* Enhanced Search Bar */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
          className="relative mb-8 max-w-md"
        >
          <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-slate-500 h-5 w-5" />
          <Input
            placeholder="Search chatbots..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-12 h-12 rounded-2xl border-slate-300 bg-white/80 backdrop-blur-xl shadow-lg focus:shadow-xl focus:border-lime-500 transition-all duration-300 text-slate-900 placeholder:text-slate-500"
          />
        </motion.div>

        {/* Chatbot Grid */}
        <AnimatePresence mode="wait">
          {loading ? (
            <motion.div
              key="loading"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="text-center py-12"
            >
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                className="w-8 h-8 border-2 border-lime-500 border-t-transparent rounded-full mx-auto mb-4"
              />
              <p className="text-slate-600">Loading chatbots...</p>
            </motion.div>
          ) : filteredChatbots.length === 0 ? (
            <motion.div
              key="empty"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5 }}
            >
              <GlowCard intensity="high" className="p-20 text-center">
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.2, type: "spring", bounce: 0.5 }}
                >
                  <Bot className="mx-auto h-20 w-20 text-lime-400 mb-8" />
                </motion.div>
                <h3 className="text-2xl font-semibold text-slate-900 mb-3">No chatbots found</h3>
                <p className="text-slate-600 mb-8 max-w-md mx-auto text-lg">
                  {searchQuery
                    ? "Try a different search term"
                    : "Create your first chatbot to get started with AI-powered course assistance"}
                </p>
                {!searchQuery && (
                  <div className="text-slate-500 text-lg">
                    Use the Create button below to get started
                  </div>
                )}
              </GlowCard>
            </motion.div>
          ) : (
            <motion.div
              key="grid"
              variants={containerVariants}
              initial="hidden"
              animate="visible"
              className="grid gap-6 md:grid-cols-2 lg:grid-cols-3"
            >
              {filteredChatbots.map((chatbot) => (
                <motion.div
                  key={chatbot.id}
                  variants={itemVariants}
                  whileHover={{ y: -8, scale: 1.02 }}
                  transition={{ duration: 0.2 }}
                  layout
                >
                  <GlowCard intensity="medium" className="h-full p-6">
                    <div className="flex justify-between items-start mb-6">
                      <div className="space-y-3 flex-1">
                        <div className="flex items-center space-x-3">
                          <motion.div
                            whileHover={{ rotate: 10, scale: 1.1 }}
                            transition={{ duration: 0.3 }}
                            className="w-12 h-12 bg-gradient-to-r from-lime-400 to-emerald-400 rounded-2xl flex items-center justify-center shadow-lg"
                          >
                            <Bot className="h-6 w-6 text-slate-900" />
                          </motion.div>
                          <div className="flex-1 min-w-0">
                            <h3 className="text-xl text-slate-900 font-semibold line-clamp-1">
                              {chatbot.name}
                            </h3>
                            {getStatusBadge(chatbot.is_published)}
                          </div>
                        </div>
                        <p className="line-clamp-2 text-slate-600 text-base leading-relaxed">
                          {chatbot.description || "No description provided"}
                        </p>
                        {isAdmin && chatbot.instructor_email && (
                          <div className="mt-2 pt-2 border-t border-slate-200">
                            <p className="text-sm text-slate-700 font-medium">
                              Owner: {chatbot.instructor_email}
                            </p>
                          </div>
                        )}
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <motion.div whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }}>
                            <Button
                              variant="outline"
                              size="icon"
                              className="rounded-2xl h-10 w-10 border-slate-300 bg-white/80 hover:border-slate-500 hover:bg-slate-100 hover:text-slate-700 transition-all"
                            >
                              <MoreVertical className="h-5 w-5 text-slate-600" />
                            </Button>
                          </motion.div>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                          align="end"
                          className="rounded-2xl bg-white border-slate-200"
                        >
                          <DropdownMenuItem asChild>
                            <Link
                              href={`/dashboard/${chatbot.id}/edit`}
                              className="text-slate-700 hover:text-slate-900"
                            >
                              <Edit className="mr-2 h-4 w-4" />
                              Edit
                            </Link>
                          </DropdownMenuItem>

                          {/* Always show publish option, but disable if published and no changes */}
                          <DropdownMenuItem
                            onClick={() => handlePublish(chatbot.id)}
                            disabled={chatbot.is_published && !hasChangesAfterPublish(chatbot)}
                            className={`text-slate-700 hover:text-slate-900 ${
                              chatbot.is_published && !hasChangesAfterPublish(chatbot)
                                ? "opacity-50 cursor-not-allowed"
                                : ""
                            }`}
                          >
                            <Eye className="mr-2 h-4 w-4" />
                            {chatbot.is_published && !hasChangesAfterPublish(chatbot)
                              ? "Published (No Changes)"
                              : "Publish"}
                          </DropdownMenuItem>

                          {/* Show share option only when published */}
                          {chatbot.is_published && (
                            <DropdownMenuItem
                              onClick={() => {
                                setShareModalState({
                                  isOpen: true,
                                  chatbotId: chatbot.id,
                                  chatbotName: chatbot.name,
                                });
                              }}
                              className="text-slate-700 hover:text-slate-900"
                            >
                              <Share2 className="mr-2 h-4 w-4" />
                              Share Chatbot
                            </DropdownMenuItem>
                          )}

                          {/* Show unpublish option only when published */}
                          {chatbot.is_published && (
                            <DropdownMenuItem
                              onClick={() => handleUnpublish(chatbot.id)}
                              className="text-slate-700 hover:text-slate-900"
                            >
                              <EyeOff className="mr-2 h-4 w-4" />
                              Unpublish
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuItem
                            onClick={() => handleDelete(chatbot.id)}
                            className="text-red-600 focus:text-red-700 hover:text-red-700"
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
                      <Link href={`/chat/${chatbot.id}`} className="w-full sm:w-auto">
                        <MagneticButton
                          intensity={0.15}
                          className="w-full sm:w-auto min-w-[140px] bg-slate-200 hover:bg-slate-300 text-slate-700 hover:text-slate-900 border border-slate-300 hover:border-slate-400 rounded-2xl py-3 px-6 font-medium transition-all duration-300 shadow-sm hover:shadow-md flex items-center justify-center"
                        >
                          <MessageSquare className="mr-2 h-4 w-4" />
                          Test Chat
                        </MagneticButton>
                      </Link>
                      <div className="w-full sm:w-auto">
                        <MagneticButton
                          intensity={0.15}
                          className={`w-full sm:w-auto min-w-[140px] rounded-2xl py-3 px-6 font-medium transition-all duration-300 shadow-sm hover:shadow-md ${
                            chatbot.is_published
                              ? "bg-lime-500/20 hover:bg-lime-500/30 text-lime-700 hover:text-lime-800 border border-lime-500/30 hover:border-lime-500"
                              : "bg-slate-200 hover:bg-slate-300 text-slate-700 hover:text-slate-900 border border-slate-300 hover:border-slate-400"
                          }`}
                        >
                          <button
                            onClick={() =>
                              chatbot.is_published
                                ? handleUnpublish(chatbot.id)
                                : handlePublish(chatbot.id)
                            }
                            className="w-full flex items-center justify-center"
                          >
                            <Eye className="mr-2 h-4 w-4" />
                            {chatbot.is_published ? "Published" : "Publish"}
                          </button>
                        </MagneticButton>
                      </div>
                    </div>
                  </GlowCard>
                </motion.div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Share Link Modal */}
      <ShareLinkModal
        chatbotId={shareModalState.chatbotId}
        chatbotName={shareModalState.chatbotName}
        isOpen={shareModalState.isOpen}
        onClose={() => setShareModalState({ isOpen: false, chatbotId: "", chatbotName: "" })}
      />
    </div>
  );
}
