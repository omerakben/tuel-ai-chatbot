"use client";

import { Button } from "@/components/ui/button";
import { isAdminFromToken } from "@/lib/auth-utils";
import type { AuthSessionPayload } from "@/services/auth.service";
import { authService } from "@/services/auth.service";
import {
  Bot,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Settings,
  Sparkles,
  User,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

export function Navigation() {
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [userType, setUserType] = useState<"instructor" | "student" | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [chatbotName, setChatbotName] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const backendToken = useMemo(() => {
    return (session as AuthSessionPayload | null)?.backendToken ?? null;
  }, [session]);

  useEffect(() => {
    if (status === "authenticated") {
      setUserType("instructor");
      setUserEmail(session?.user?.email ?? null);
      setChatbotName(null);
      setIsAdmin(isAdminFromToken(backendToken));
      return;
    }

    const type = authService.getUserType();
    setUserType(type);

    if (type === "instructor") {
      setUserEmail(
        (session as AuthSessionPayload | null)?.user?.email ??
          (typeof window !== "undefined" ? localStorage.getItem("userEmail") : null),
      );
      setChatbotName(null);
      setIsAdmin(authService.isAdmin());
    } else if (type === "student") {
      setUserEmail(null);
      setChatbotName(typeof window !== "undefined" ? sessionStorage.getItem("chatbotName") : null);
      setIsAdmin(false);
    } else {
      setUserEmail(null);
      setChatbotName(null);
      setIsAdmin(false);
    }
  }, [pathname, status, session, backendToken]);

  const handleLogout = () => {
    authService.logout();
  };

  const instructorNavigation = [
    { name: "Home", href: "/", icon: Home },
    { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
    { name: "Settings", href: "/settings", icon: Settings },
  ];

  const navigation = userType === "instructor" ? instructorNavigation : [];

  if (userType === "student") {
    return (
      <motion.header
        initial={{ y: -100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        className="sticky top-0 z-50 w-full border-b-2 border-slate-800/30 bg-white backdrop-blur-xl shadow-lg"
      >
        <div className="container mx-auto flex h-16 items-center justify-between px-4">
          <div className="flex items-center space-x-3">
            <MessageSquare className="h-6 w-6 text-slate-800" />
            <div>
              <span className="text-lg font-semibold text-gray-900">
                {chatbotName || "AI Assistant"}
              </span>
              <span className="ml-2 text-sm text-gray-500">Student Access</span>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => (window.location.href = "/")}
            className="text-gray-600"
          >
            Exit Chat
          </Button>
        </div>
      </motion.header>
    );
  }

  return (
    <motion.header
      initial={{ y: -100, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.6, ease: "easeOut" }}
      className="sticky top-0 z-50 w-full border-b-4 border-slate-800 bg-white shadow-2xl ring-1 ring-slate-800/30"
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
              <div className="w-12 h-12 bg-gradient-to-br from-slate-900 via-slate-800 to-lime-500 rounded-2xl flex items-center justify-center shadow-lg group-hover:shadow-xl transition-all duration-300 ring-1 ring-slate-800/30">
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
              <span className="text-2xl font-bold text-slate-800">Tuel AI</span>
              <span className="text-xs text-slate-600 font-semibold tracking-wide">
                Course Assistant Builder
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
                        : "text-slate-700 hover:text-slate-800 hover:bg-gradient-to-r hover:from-slate-800/10 hover:to-lime-500/10 border border-transparent hover:border-slate-800/20 hover:shadow-sm"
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
          {userType === "instructor" ? (
            <>
              <div className="flex items-center space-x-3 mr-4">
                <User className="h-4 w-4 text-slate-600" />
                <span className="text-sm text-slate-700 font-medium">{userEmail}</span>
                {isAdmin && (
                  <span className="px-2 py-1 text-xs font-semibold bg-lime-100 text-slate-800 rounded-full">
                    Admin
                  </span>
                )}
              </div>
              <motion.div
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.6 }}
                whileHover={{ scale: 1.05, y: -1 }}
                whileTap={{ scale: 0.95 }}
              >
                <Link href="/dashboard/create">
                  <Button className="bg-gradient-to-r from-slate-800 to-lime-500 hover:from-slate-900 hover:to-lime-400 text-white shadow-lg hover:shadow-xl transition-all duration-300 rounded-2xl font-semibold px-6 py-3 h-12">
                    <Bot className="h-5 w-5 mr-2" />
                    Create Bot
                  </Button>
                </Link>
              </motion.div>
              <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleLogout}
                  className="relative hover:bg-red-50 rounded-2xl transition-colors duration-300 h-12 w-12 border border-slate-200 hover:border-red-200"
                >
                  <LogOut className="h-5 w-5 text-slate-600 hover:text-red-600" />
                </Button>
              </motion.div>
            </>
          ) : (
            <Link href="/login">
              <Button className="bg-gradient-to-r from-slate-800 to-lime-500 hover:from-slate-900 hover:to-lime-400 text-white shadow-lg hover:shadow-xl transition-all duration-300 rounded-2xl font-semibold px-6 py-3 h-12">
                Instructor Login
              </Button>
            </Link>
          )}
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
                            : "text-slate-700 hover:bg-gradient-to-r hover:from-slate-800/10 hover:to-lime-500/10 hover:text-slate-800"
                        }`}
                      >
                        <Icon className="h-5 w-5" />
                        <span className="font-medium">{item.name}</span>
                      </motion.div>
                    </Link>
                  </motion.div>
                );
              })}

              {userType === "instructor" && (
                <>
                  <div className="pt-2 pb-2 px-4">
                    <div className="flex items-center space-x-2">
                      <p className="text-sm text-gray-600">{userEmail}</p>
                      {isAdmin && (
                        <span className="px-2 py-1 text-xs font-semibold bg-purple-100 text-purple-800 rounded-full">
                          Admin
                        </span>
                      )}
                    </div>
                  </div>
                  <motion.div
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.3 }}
                    className="pt-4 border-t border-slate-800/20"
                  >
                    <Link href="/dashboard/create" onClick={() => setIsMobileMenuOpen(false)}>
                      <Button className="w-full bg-gradient-to-r from-slate-800 to-lime-500 hover:from-slate-900 hover:to-lime-400 text-white shadow-lg rounded-xl font-medium mb-2">
                        <Bot className="h-4 w-4 mr-2" />
                        Create Bot
                      </Button>
                    </Link>
                    <Button
                      onClick={handleLogout}
                      variant="outline"
                      className="w-full border-gray-300 text-gray-700 rounded-xl font-medium"
                    >
                      <LogOut className="h-4 w-4 mr-2" />
                      Logout
                    </Button>
                  </motion.div>
                </>
              )}

              {!userType && (
                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.4 }}
                  className="pt-4 border-t border-slate-800/20"
                >
                  <Link href="/login" onClick={() => setIsMobileMenuOpen(false)}>
                    <Button className="w-full bg-gradient-to-r from-slate-800 to-lime-500 hover:from-slate-900 hover:to-lime-400 text-white shadow-lg rounded-xl font-medium">
                      Instructor Login
                    </Button>
                  </Link>
                </motion.div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
  );
}
