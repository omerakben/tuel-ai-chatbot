"use client";

import { Button } from "@/components/ui/button";
import { authService } from "@/services/auth.service";
import { Loader2 } from "lucide-react";
import { motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

interface ShareHandlerProps {
  shareToken: string;
}

export function ShareHandler({ shareToken }: ShareHandlerProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const handleShareAccess = useCallback(async () => {
    try {
      const result = await authService.getShareAccess(shareToken);

      if (result.success) {
        // Redirect to chat interface
        router.replace(`/chat/${result.data.chatbot_id}`);
      } else {
        setError(result.error || "Invalid share link");
        setLoading(false);
      }
    } catch {
      setError("Failed to access shared chatbot");
      setLoading(false);
    }
  }, [shareToken, router]);

  useEffect(() => {
    handleShareAccess();
  }, [handleShareAccess]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-800/20 via-lime-500/15 to-slate-800/20 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5 }}
          className="flex flex-col items-center gap-4"
        >
          <Loader2 className="h-12 w-12 text-slate-800 animate-spin" />
          <p className="text-lg text-gray-700 font-medium">Accessing shared chatbot...</p>
        </motion.div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-800/20 via-lime-500/15 to-slate-800/20 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="bg-white/95 backdrop-blur-sm rounded-3xl shadow-2xl p-8 max-w-md w-full text-center"
        >
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Access Denied</h2>
          <p className="text-gray-600 mb-6">{error}</p>
          <Button
            onClick={() => router.push("/")}
            className="bg-gradient-to-r from-slate-800 to-lime-500 hover:from-slate-800/90 hover:to-lime-500/90 text-white rounded-xl font-semibold"
          >
            Go to Home
          </Button>
        </motion.div>
      </div>
    );
  }

  return null;
}
