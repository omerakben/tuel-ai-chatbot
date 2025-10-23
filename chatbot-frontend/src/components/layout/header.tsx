"use client";

import { Button } from "@/components/ui/button";
import { BRAND } from "@/lib/brand";
import {
  Bot,
  Home,
  LayoutDashboard,
  Menu,
  MessageSquare,
  Settings,
  Sparkles,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

export function Header() {
  const pathname = usePathname();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const navigation = [
    { name: "Home", href: "/", icon: Home },
    { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
    { name: "Chat Demo", href: "/chat/demo", icon: MessageSquare },
  ];

  return (
    <motion.header
      initial={{ y: -100, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.6, ease: "easeOut" }}
      className="sticky top-0 z-50 w-full border-b border-slate-800/30 bg-gradient-to-r from-white to-slate-50/95 backdrop-blur-xl shadow-lg"
    >
      <div className="container mx-auto flex h-20 items-center justify-between px-4">
        {/* Logo */}
        <motion.div
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          className="flex items-center space-x-4"
        >
          <Link href="/" className="flex items-center space-x-4 group">
            <motion.div
              whileHover={{ rotate: 5, scale: 1.1 }}
              transition={{ duration: 0.3, ease: "easeInOut" }}
              className="relative"
            >
              <div className="w-12 h-12 bg-gradient-to-br from-slate-800 via-slate-800/90 to-lime-500 rounded-2xl flex items-center justify-center shadow-lg group-hover:shadow-xl transition-all duration-300 ring-1 ring-slate-800/20">
                <Bot className="h-7 w-7 text-white" />
              </div>
              <motion.div
                className="absolute -top-1 -right-1 w-4 h-4"
                animate={{
                  scale: [1, 1.3, 1],
                  rotate: [0, 180, 360],
                  opacity: [0.8, 1, 0.8],
                }}
                transition={{
                  duration: 3,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
              >
                <Sparkles className="h-4 w-4 text-lime-500 drop-shadow-sm" />
              </motion.div>
            </motion.div>
            <div className="flex flex-col">
              <span className="text-2xl font-bold bg-gradient-to-r from-slate-800 via-slate-800/90 to-lime-500 bg-clip-text text-transparent">
                {BRAND.name}
              </span>
              <span className="text-xs text-slate-800/70 font-semibold tracking-wide">
                AI Assistant Builder
              </span>
            </div>
          </Link>
        </motion.div>

        {/* Desktop Navigation */}
        <nav className="hidden md:flex items-center space-x-3">
          {navigation.map((item, index) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;

            return (
              <motion.div
                key={item.href}
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 + 0.3 }}
              >
                <Link href={item.href}>
                  <motion.div
                    whileHover={{ scale: 1.05, y: -2 }}
                    whileTap={{ scale: 0.95 }}
                    className={`relative flex items-center space-x-2 px-5 py-3 rounded-2xl transition-all duration-300 ${
                      isActive
                        ? "bg-gradient-to-r from-slate-800/20 to-lime-500/20 text-slate-800 shadow-md border border-slate-800/30"
                        : "text-slate-800/70 hover:text-slate-800 hover:bg-gradient-to-r hover:from-slate-800/10 hover:to-lime-500/10 border border-transparent hover:border-slate-800/20 hover:shadow-sm"
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                    <span className="font-semibold text-sm">{item.name}</span>
                    {isActive && (
                      <motion.div
                        layoutId="activeIndicator"
                        className="absolute inset-0 bg-gradient-to-r from-slate-800/15 to-lime-500/15 rounded-2xl border border-slate-800/25"
                        transition={{
                          type: "spring",
                          bounce: 0.2,
                          duration: 0.6,
                        }}
                      />
                    )}
                  </motion.div>
                </Link>
              </motion.div>
            );
          })}
        </nav>

        {/* Desktop Actions */}
        <div className="hidden md:flex items-center space-x-4">
          <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
            <Link href="/settings">
              <Button
                variant="ghost"
                size="icon"
                className="relative hover:bg-slate-800/15 rounded-2xl transition-colors duration-300 h-12 w-12 border border-slate-800/20 hover:border-slate-800/30"
              >
                <Settings className="h-5 w-5 text-slate-800/70" />
              </Button>
            </Link>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.6 }}
            whileHover={{ scale: 1.05, y: -1 }}
            whileTap={{ scale: 0.95 }}
          >
            <Link href="/dashboard/create">
              <Button className="bg-gradient-to-r from-slate-800 to-lime-500 hover:from-slate-800/90 hover:to-lime-500/90 text-white shadow-lg hover:shadow-xl transition-all duration-300 rounded-2xl font-semibold px-6 py-3 h-12">
                <Bot className="h-5 w-5 mr-2" />
                Create Bot
              </Button>
            </Link>
          </motion.div>
        </div>

        {/* Mobile Menu Button */}
        <motion.div whileTap={{ scale: 0.95 }} className="md:hidden">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="rounded-xl"
          >
            <AnimatePresence mode="wait">
              {isMobileMenuOpen ? (
                <motion.div
                  key="close"
                  initial={{ rotate: -90, opacity: 0 }}
                  animate={{ rotate: 0, opacity: 1 }}
                  exit={{ rotate: 90, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  <X className="h-5 w-5" />
                </motion.div>
              ) : (
                <motion.div
                  key="menu"
                  initial={{ rotate: 90, opacity: 0 }}
                  animate={{ rotate: 0, opacity: 1 }}
                  exit={{ rotate: -90, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  <Menu className="h-5 w-5" />
                </motion.div>
              )}
            </AnimatePresence>
          </Button>
        </motion.div>
      </div>

      {/* Mobile Menu */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3 }}
            className="md:hidden border-t border-slate-800/20 bg-gradient-to-r from-white/98 via-white/95 to-white/98 backdrop-blur-xl"
          >
            <div className="container mx-auto px-4 py-4 space-y-2">
              {navigation.map((item, index) => {
                const Icon = item.icon;
                const isActive = pathname === item.href;

                return (
                  <motion.div
                    key={item.href}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.1 }}
                  >
                    <Link href={item.href} onClick={() => setIsMobileMenuOpen(false)}>
                      <motion.div
                        whileTap={{ scale: 0.98 }}
                        className={`flex items-center space-x-3 px-4 py-3 rounded-xl transition-all duration-300 ${
                          isActive
                            ? "bg-gradient-to-r from-slate-800/15 to-lime-500/15 text-slate-800 border border-slate-800/20"
                            : "text-slate-800/70 hover:bg-gradient-to-r hover:from-slate-800/10 hover:to-lime-500/10 hover:text-slate-800"
                        }`}
                      >
                        <Icon className="h-5 w-5" />
                        <span className="font-medium">{item.name}</span>
                      </motion.div>
                    </Link>
                  </motion.div>
                );
              })}

              <motion.div
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.4 }}
                className="pt-4 border-t border-slate-800/20"
              >
                <Link href="/dashboard/create" onClick={() => setIsMobileMenuOpen(false)}>
                  <Button className="w-full bg-gradient-to-r from-slate-800 to-lime-500 hover:from-slate-800/90 hover:to-lime-500/90 text-white shadow-lg rounded-xl font-medium">
                    <Bot className="h-4 w-4 mr-2" />
                    Create Bot
                  </Button>
                </Link>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
  );
}
