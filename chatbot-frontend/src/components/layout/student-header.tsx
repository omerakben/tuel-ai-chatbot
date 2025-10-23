"use client";

import { MessageSquare } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";

export function StudentHeader() {
  return (
    <header className="sticky top-0 z-50 w-full border-b bg-white/80 backdrop-blur supports-[backdrop-filter]:bg-white/60">
      <div className="container mx-auto flex h-16 items-center px-4">
        <Link href="/" className="flex items-center space-x-2">
          <motion.div
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="flex items-center space-x-2"
          >
            <MessageSquare className="h-6 w-6 text-slate-800" />
            <span className="font-bold text-xl bg-gradient-to-r from-slate-800 to-lime-500 bg-clip-text text-transparent">
              Tuel AI Chat
            </span>
          </motion.div>
        </Link>
      </div>
    </header>
  );
}
