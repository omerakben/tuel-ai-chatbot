"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowRight, BookOpen, Bot, Lightbulb, MessageSquare, Play, Sparkles } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
      delayChildren: 0.2,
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

export default function HomePage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-800/20 via-lime-500/15 to-slate-800/20 relative overflow-hidden">
      {/* Hero Section - Optimized for laptop screens */}
      <section className="relative pt-8 pb-8 px-4 min-h-[85vh] flex items-center">
        <div className="container mx-auto max-w-7xl">
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            className="text-center space-y-8"
          >
            {/* Badge */}
            <motion.div variants={itemVariants} className="flex justify-center">
              <Badge className="bg-gradient-to-r from-lime-500/40 via-lime-500/30 to-lime-500/40 text-slate-800 border-lime-500/60 px-6 py-3 text-base font-bold rounded-full shadow-lg backdrop-blur-sm ring-1 ring-lime-500/30">
                <Sparkles className="w-5 h-5 mr-2 text-slate-800" />
                Powered by Tuel AI Innovation Platform
              </Badge>
            </motion.div>

            {/* Hero Title */}
            <motion.div variants={itemVariants} className="space-y-6">
              <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight leading-tight">
                <span className="bg-gradient-to-r from-slate-800 via-lime-500 to-slate-800 bg-clip-text text-transparent">
                  AI Course
                </span>
                <br />
                <span className="text-slate-800">Assistants</span>
              </h1>
              <p className="text-lg md:text-xl text-slate-700 max-w-3xl mx-auto leading-relaxed font-medium">
                Create intelligent chatbots that understand your course materials and provide
                <span className="text-slate-800 font-bold"> personalized support </span>
                to every student.
              </p>
            </motion.div>

            {/* CTA Buttons */}
            <motion.div
              variants={itemVariants}
              className="flex flex-col sm:flex-row gap-4 justify-center items-center"
            >
              <Link href="/dashboard/create">
                <motion.div whileHover={{ scale: 1.05, y: -2 }} whileTap={{ scale: 0.95 }}>
                  <Button
                    size="lg"
                    className="bg-gradient-to-r from-slate-800 to-lime-500 hover:from-slate-900 hover:to-lime-400 text-white px-8 py-4 rounded-2xl shadow-xl hover:shadow-2xl transition-all duration-300 text-lg font-semibold"
                  >
                    <Bot className="w-5 h-5 mr-2" />
                    Create Your Bot
                    <ArrowRight className="w-5 h-5 ml-2" />
                  </Button>
                </motion.div>
              </Link>

              <Link href="/chat/demo">
                <motion.div whileHover={{ scale: 1.05, y: -2 }} whileTap={{ scale: 0.95 }}>
                  <Button
                    variant="outline"
                    size="lg"
                    className="border-2 border-slate-800/50 hover:border-slate-800 text-slate-800 hover:text-white hover:bg-slate-800 bg-white/70 backdrop-blur-sm px-8 py-4 rounded-2xl transition-all duration-300 text-lg font-semibold shadow-lg hover:shadow-xl"
                  >
                    <Play className="w-5 h-5 mr-2" />
                    Try Demo
                  </Button>
                </motion.div>
              </Link>
            </motion.div>
          </motion.div>
        </div>

        {/* Background Elements - More subtle and beautiful */}
        <div className="absolute inset-0 -z-10 overflow-hidden">
          <motion.div
            animate={{
              scale: [1, 1.1, 1],
              rotate: [0, 90, 180],
              opacity: [0.1, 0.2, 0.1],
            }}
            transition={{
              duration: 25,
              repeat: Infinity,
              ease: "linear",
            }}
            className="absolute top-10 right-10 w-96 h-96 bg-gradient-to-r from-slate-800/10 to-lime-500/10 rounded-full blur-3xl"
          />
          <motion.div
            animate={{
              scale: [1.1, 1, 1.1],
              rotate: [180, 270, 360],
              opacity: [0.1, 0.15, 0.1],
            }}
            transition={{
              duration: 30,
              repeat: Infinity,
              ease: "linear",
            }}
            className="absolute bottom-10 left-10 w-80 h-80 bg-gradient-to-r from-lime-500/10 to-slate-800/10 rounded-full blur-3xl"
          />
          <motion.div
            animate={{
              scale: [1, 1.2, 1],
              opacity: [0.05, 0.1, 0.05],
            }}
            transition={{
              duration: 20,
              repeat: Infinity,
              ease: "easeInOut",
            }}
            className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-gradient-to-r from-slate-800/5 to-lime-500/5 rounded-full blur-3xl"
          />
        </div>
      </section>

      {/* Get Started in Minutes */}
      <section className="py-16 px-4">
        <div className="container mx-auto max-w-6xl">
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8 }}
            className="text-center space-y-12"
          >
            <div className="space-y-4">
              <h2 className="text-3xl md:text-4xl font-bold text-slate-800">
                Get Started in Minutes
              </h2>
              <p className="text-lg text-slate-700 max-w-2xl mx-auto">
                Three simple steps to create your AI course assistant
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <motion.div
                whileHover={{ y: -6, scale: 1.02 }}
                className="text-center space-y-4 p-6 rounded-2xl bg-white/80 backdrop-blur-sm shadow-sm hover:shadow-lg transition-all duration-300 border border-slate-200/50"
              >
                <motion.div
                  whileHover={{ rotate: 10 }}
                  className="w-16 h-16 bg-gradient-to-r from-slate-800 to-slate-800 rounded-2xl flex items-center justify-center mx-auto shadow-lg"
                >
                  <BookOpen className="w-8 h-8 text-lime-500" />
                </motion.div>
                <h3 className="text-xl font-bold text-slate-800">1. Upload Content</h3>
                <p className="text-slate-700 leading-relaxed font-medium">
                  Add course materials, PDFs, and documents to your knowledge base
                </p>
              </motion.div>

              <motion.div
                whileHover={{ y: -6, scale: 1.02 }}
                className="text-center space-y-4 p-6 rounded-2xl bg-white/80 backdrop-blur-sm shadow-sm hover:shadow-lg transition-all duration-300 border border-slate-200/50"
              >
                <motion.div
                  whileHover={{ rotate: 10 }}
                  className="w-16 h-16 bg-gradient-to-r from-slate-800 to-slate-800 rounded-2xl flex items-center justify-center mx-auto shadow-lg"
                >
                  <Lightbulb className="w-8 h-8 text-lime-500" />
                </motion.div>
                <h3 className="text-xl font-bold text-slate-800">2. Configure AI</h3>
                <p className="text-slate-700 leading-relaxed font-medium">
                  Set personality, tone, and behavior to match your teaching style
                </p>
              </motion.div>

              <motion.div
                whileHover={{ y: -6, scale: 1.02 }}
                className="text-center space-y-4 p-6 rounded-2xl bg-white/80 backdrop-blur-sm shadow-sm hover:shadow-lg transition-all duration-300 border border-slate-200/50"
              >
                <motion.div
                  whileHover={{ rotate: 10 }}
                  className="w-16 h-16 bg-gradient-to-r from-slate-800 to-slate-800 rounded-2xl flex items-center justify-center mx-auto shadow-lg"
                >
                  <MessageSquare className="w-8 h-8 text-lime-500" />
                </motion.div>
                <h3 className="text-xl font-bold text-slate-800">3. Deploy & Share</h3>
                <p className="text-slate-700 leading-relaxed font-medium">
                  Launch your bot and share with students instantly
                </p>
              </motion.div>
            </div>

            <motion.div whileHover={{ scale: 1.05, y: -2 }} whileTap={{ scale: 0.95 }}>
              <Link href="/dashboard/create">
                <Button
                  size="lg"
                  className="bg-gradient-to-r from-slate-800 to-lime-500 hover:from-slate-900 hover:to-lime-400 text-white px-8 py-4 rounded-2xl shadow-xl hover:shadow-2xl transition-all duration-300 text-lg font-semibold"
                >
                  Start Building Now
                  <ArrowRight className="w-5 h-5 ml-2" />
                </Button>
              </Link>
            </motion.div>
          </motion.div>
        </div>
      </section>
    </div>
  );
}
