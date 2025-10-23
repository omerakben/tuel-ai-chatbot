"use client";

import { motion } from "motion/react";
import { useEffect, useState } from "react";

interface FloatingElementsProps {
  count?: number;
  className?: string;
}

export function FloatingElements({
  count = 10, // Reduced default from 20 to 10
  className = "",
}: FloatingElementsProps) {
  const [elements, setElements] = useState<
    {
      id: number;
      x: number;
      y: number;
      size: number;
      delay: number;
      duration: number;
      color: string;
    }[]
  >([]);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    // Check for reduced motion preference
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mediaQuery.matches);

    const handleChange = () => setPrefersReducedMotion(mediaQuery.matches);
    mediaQuery.addEventListener("change", handleChange);

    return () => mediaQuery.removeEventListener("change", handleChange);
  }, []);

  useEffect(() => {
    // Reduce count further if user prefers reduced motion
    const actualCount = prefersReducedMotion ? Math.min(count, 5) : count;

    const newElements = Array.from({ length: actualCount }, (_, i) => ({
      id: i,
      x: Math.random() * 100,
      y: Math.random() * 100,
      size: Math.random() * 30 + 15, // Slightly smaller elements
      delay: Math.random() * 3, // Reduced delay range
      duration: Math.random() * 8 + 12, // Longer, slower animations
      color: Math.random() > 0.5 ? "slate" : "lime",
    }));
    setElements(newElements);
  }, [count, prefersReducedMotion]);

  return (
    <div className={`fixed inset-0 pointer-events-none overflow-hidden ${className}`}>
      {elements.map((element) => (
        <motion.div
          key={element.id}
          className={`absolute rounded-full opacity-8 ${
            // Use less intensive blur for better performance
            prefersReducedMotion ? "blur-sm" : "blur-lg"
          } ${
            element.color === "slate"
              ? "bg-gradient-to-br from-slate-800 to-slate-600"
              : "bg-gradient-to-br from-lime-500 to-lime-300"
          }`}
          style={{
            left: `${element.x}%`,
            top: `${element.y}%`,
            width: `${element.size}px`,
            height: `${element.size}px`,
            // Performance optimization hints
            willChange: prefersReducedMotion ? "auto" : "transform, opacity",
            transform: "translate3d(0, 0, 0)", // Force GPU acceleration
          }}
          animate={
            prefersReducedMotion
              ? {}
              : {
                  y: [-15, 15, -15], // Reduced movement range
                  x: [-8, 8, -8], // Reduced movement range
                  scale: [1, 1.1, 1], // Reduced scale range
                  rotate: [0, 180], // Reduced rotation (half circle)
                  opacity: [0.04, 0.12, 0.04], // Reduced opacity range
                }
          }
          transition={
            prefersReducedMotion
              ? {}
              : {
                  duration: element.duration,
                  delay: element.delay,
                  repeat: Infinity,
                  ease: "easeInOut",
                  // Performance optimization
                  type: "tween", // Use tween instead of spring for better performance
                }
          }
        />
      ))}
    </div>
  );
}
