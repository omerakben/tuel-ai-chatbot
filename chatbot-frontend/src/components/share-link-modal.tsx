"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { chatbotAPI } from "@/lib/api";
import { authService } from "@/services/auth.service";
import { CheckCircle, Copy, Loader2, Share2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { toast } from "sonner";

interface ShareLinkModalProps {
  chatbotId: string;
  chatbotName: string;
  isOpen: boolean;
  onClose: () => void;
}

export function ShareLinkModal({ chatbotId, chatbotName, isOpen, onClose }: ShareLinkModalProps) {
  const [shareData, setShareData] = useState<{
    share_token: string;
    share_url: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const generateShareLink = async () => {
    setLoading(true);
    try {
      const response = await chatbotAPI.generateShareLink(chatbotId);
      const data = response.data;
      // Get full share URL
      const fullShareURL = authService.getShareURL(data.share_token);
      setShareData({
        share_token: data.share_token,
        share_url: fullShareURL,
      });
      toast.success("Share link generated successfully!");
    } catch (error) {
      console.error("Failed to generate share link:", error);
      toast.error("Failed to generate share link");
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = async () => {
    if (!shareData) return;

    try {
      await navigator.clipboard.writeText(shareData.share_url);
      setCopied(true);
      toast.success("Link copied to clipboard!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Failed to copy link");
    }
  };

  const handleClose = () => {
    setShareData(null);
    setCopied(false);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md bg-gradient-to-br from-white to-slate-50 border-slate-200">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-slate-900">
            <Share2 className="h-5 w-5 text-slate-800" />
            Share {chatbotName}
          </DialogTitle>
          <DialogDescription className="text-slate-600">
            Generate a share link for students to access this chatbot
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {!shareData ? (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-center py-6 bg-gradient-to-br from-slate-50 to-white rounded-lg border border-slate-100"
            >
              <p className="text-sm text-slate-600 mb-6 leading-relaxed">
                Students will have read-only access to chat with this assistant. They won&apos;t be
                able to see or modify chatbot settings.
              </p>
              <Button
                onClick={generateShareLink}
                disabled={loading}
                className="bg-gradient-to-r from-slate-800 to-lime-500 hover:from-slate-700 hover:to-lime-400 text-white font-semibold px-6 py-3 shadow-md hover:shadow-lg transition-all duration-200"
              >
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Share2 className="mr-2 h-4 w-4" />
                    Generate Share Link
                  </>
                )}
              </Button>
            </motion.div>
          ) : (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-4 bg-gradient-to-br from-slate-50 to-white rounded-lg border border-slate-100 p-4"
            >
              <div className="flex items-center space-x-2">
                <Input
                  value={shareData.share_url}
                  readOnly
                  className="font-mono text-sm bg-white border-slate-200 focus:border-lime-500 focus:ring-lime-500"
                  onClick={(e) => e.currentTarget.select()}
                />
                <Button
                  size="icon"
                  variant="outline"
                  onClick={copyToClipboard}
                  className="shrink-0 border-slate-200 hover:border-lime-500 hover:bg-lime-50 transition-all duration-200"
                >
                  <AnimatePresence mode="wait">
                    {copied ? (
                      <motion.div
                        key="check"
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        exit={{ scale: 0 }}
                      >
                        <CheckCircle className="h-4 w-4 text-green-600" />
                      </motion.div>
                    ) : (
                      <motion.div
                        key="copy"
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        exit={{ scale: 0 }}
                      >
                        <Copy className="h-4 w-4" />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </Button>
              </div>

              <div className="bg-gradient-to-r from-slate-50 to-lime-50 border border-slate-200 rounded-lg p-4 shadow-sm">
                <p className="text-sm text-slate-700 leading-relaxed">
                  <strong className="text-slate-800">Note:</strong> Students will need this exact
                  link to access the chatbot. Each student&apos;s chat history will be private and
                  isolated.
                </p>
              </div>
            </motion.div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
