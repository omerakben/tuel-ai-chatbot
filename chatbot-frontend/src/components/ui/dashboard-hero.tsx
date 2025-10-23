"use client";

import { Bot, Sparkles } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "./button";
import { MagneticButton } from "./magnetic-button";
import { TextReveal } from "./text-reveal";

interface DashboardHeroProps {
  userName?: string;
}

export function DashboardHero({ userName = "Instructor" }: DashboardHeroProps) {
  const [currentTime, setCurrentTime] = useState("");

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const hour = now.getHours();
      let greeting = "Good morning";
      if (hour >= 12 && hour < 17) greeting = "Good afternoon";
      if (hour >= 17) greeting = "Good evening";

      setCurrentTime(greeting);
    };

    updateTime();
    const interval = setInterval(updateTime, 60000);
    return () => clearInterval(interval);
  }, []);

  return (
    <section className="relative py-16 px-4 overflow-hidden">
      {/* Animated gradient background */}
      <motion.div
        className="absolute inset-0 opacity-30"
        animate={{
          background: [
            "radial-gradient(circle at 20% 20%, rgba(132, 204, 22, 0.1) 0%, transparent 50%)",
            "radial-gradient(circle at 80% 80%, rgba(30, 41, 59, 0.1) 0%, transparent 50%)",
            "radial-gradient(circle at 40% 60%, rgba(132, 204, 22, 0.1) 0%, transparent 50%)",
          ],
        }}
        transition={{
          duration: 10,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />

      {/* Main content */}
      <div className="container mx-auto max-w-6xl relative z-10">
        <div className="text-center mb-12">
          {/* Welcome message with stunning text reveal */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="mb-4"
          >
            <span className="text-lg font-medium text-gray-600 mb-2 block">{currentTime} ✨</span>
          </motion.div>

          <TextReveal
            className="text-4xl md:text-6xl lg:text-7xl font-bold mb-6"
            delay={300}
            duration={1}
          >
            {`Welcome back, ${userName}`}
          </TextReveal>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 1, duration: 0.8 }}
            className="max-w-3xl mx-auto mb-12"
          >
            <p className="text-xl md:text-2xl text-gray-700 font-medium leading-relaxed">
              Your AI-powered course assistants are ready to help students achieve{" "}
              <span className="bg-gradient-to-r from-lime-500 to-slate-800 bg-clip-text text-transparent font-bold">
                extraordinary results
              </span>
            </p>
          </motion.div>

          {/* Action buttons */}
          <motion.div
            className="flex flex-col sm:flex-row gap-4 justify-center items-center mb-16"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 1.5, duration: 0.8 }}
          >
            <MagneticButton>
              <Link href="/dashboard/create">
                <Button
                  size="lg"
                  className="bg-gradient-to-r from-slate-800 to-lime-500 hover:from-slate-900 hover:to-lime-400 text-white px-8 py-4 rounded-2xl shadow-2xl hover:shadow-lime-500/25 transition-all duration-300 text-lg font-semibold h-14"
                >
                  <Bot className="mr-3 h-6 w-6" />
                  Create New Chatbot
                  <Sparkles className="ml-3 h-5 w-5" />
                </Button>
              </Link>
            </MagneticButton>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
