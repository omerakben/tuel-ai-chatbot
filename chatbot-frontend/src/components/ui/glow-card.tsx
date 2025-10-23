"use client";

import { motion } from "motion/react";
import { ReactNode, useState } from "react";

interface GlowCardProps {
  children: ReactNode;
  className?: string;
  glowColor?: string;
  intensity?: "low" | "medium" | "high";
}

export function GlowCard({
  children,
  className = "",
  glowColor = "lime",
  intensity = "medium",
}: GlowCardProps) {
  const [isHovered, setIsHovered] = useState(false);

  const intensityClasses = {
    low: "shadow-lg hover:shadow-xl",
    medium: "shadow-xl hover:shadow-2xl",
    high: "shadow-2xl hover:shadow-[0_0_50px_rgba(0,0,0,0.3)]",
  };

  const glowClasses = {
    lime: "hover:shadow-lime-500/20",
    slate: "hover:shadow-slate-500/20",
    blue: "hover:shadow-blue-500/20",
    purple: "hover:shadow-purple-500/20",
  };

  return (
    <motion.div
      className={`relative overflow-hidden rounded-3xl backdrop-blur-sm ${
        intensityClasses[intensity]
      } ${
        glowClasses[glowColor as keyof typeof glowClasses]
      } transition-all duration-300 ${className}`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      whileHover={{
        y: -6, // Reduced from -8
        scale: 1.01, // Reduced from 1.02
        // Removed rotateX and rotateY for performance
      }}
      transition={{
        type: "tween", // Changed from spring to tween for better performance
        duration: 0.2, // Faster, more responsive
        ease: "easeOut",
      }}
      style={{
        // Performance optimization hints
        willChange: "transform",
        transform: "translate3d(0, 0, 0)", // Force GPU acceleration
        // Removed transformStyle: "preserve-3d" for better performance
        // Thin gradient border using background technique
        background: `
          linear-gradient(white, white) padding-box,
          linear-gradient(135deg,
            rgba(132, 204, 22, ${isHovered ? "0.9" : "0.5"}),
            rgba(34, 197, 94, ${isHovered ? "0.9" : "0.5"})
          ) border-box
        `,
        border: "1px solid transparent",
      }}
    >
      {/* Thin gradient border glow effect */}
      <motion.div
        className="absolute inset-0 rounded-3xl"
        style={{
          background: `linear-gradient(135deg,
            rgba(132, 204, 22, 0.1),
            rgba(34, 197, 94, 0.1)
          )`,
          opacity: isHovered ? 1 : 0,
        }}
        animate={{
          opacity: isHovered ? 0.3 : 0,
        }}
        transition={{
          duration: 0.2,
          ease: "easeOut",
        }}
      />
      {/* Optimized gradient background - single layer */}
      <motion.div
        className={`absolute inset-0 opacity-0 rounded-3xl ${
          glowColor === "lime"
            ? "bg-gradient-to-br from-lime-500/15 to-white/5"
            : glowColor === "slate"
              ? "bg-gradient-to-br from-slate-500/15 to-white/5"
              : glowColor === "blue"
                ? "bg-gradient-to-br from-blue-500/15 to-white/5"
                : "bg-gradient-to-br from-purple-500/15 to-white/5"
        }`}
        animate={{
          opacity: isHovered ? 1 : 0,
        }}
        transition={{
          duration: 0.2,
          ease: "easeOut",
        }}
      />

      {/* Content */}
      <div className="relative z-10">{children}</div>
    </motion.div>
  );
}
