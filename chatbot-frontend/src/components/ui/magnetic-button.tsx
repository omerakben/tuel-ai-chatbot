"use client";

import { motion } from "motion/react";
import { ReactNode, useCallback, useRef, useState } from "react";

interface MagneticButtonProps {
  children: ReactNode;
  className?: string;
  intensity?: number;
}

export function MagneticButton({
  children,
  className = "",
  intensity = 0.2, // Reduced default intensity for better performance
}: MagneticButtonProps) {
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const throttleRef = useRef<number | null>(null);

  // Throttle mouse tracking to ~30fps for better performance
  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (throttleRef.current) return;

      // Capture event data before timeout to avoid null reference
      const currentTarget = e.currentTarget;
      const clientX = e.clientX;
      const clientY = e.clientY;

      if (!currentTarget) return; // Safety check

      throttleRef.current = window.setTimeout(() => {
        const rect = currentTarget.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;

        const deltaX = (clientX - centerX) * intensity;
        const deltaY = (clientY - centerY) * intensity;

        setPosition({ x: deltaX, y: deltaY });
        throttleRef.current = null;
      }, 16); // ~60fps throttling (was every frame)
    },
    [intensity],
  );

  const handleMouseLeave = useCallback(() => {
    if (throttleRef.current) {
      clearTimeout(throttleRef.current);
      throttleRef.current = null;
    }
    setPosition({ x: 0, y: 0 });
  }, []);

  return (
    <motion.div
      className={className}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      animate={{
        x: position.x,
        y: position.y,
      }}
      transition={{
        type: "spring",
        stiffness: 150, // Reduced from 200 for smoother performance
        damping: 25, // Increased damping for less oscillation
      }}
      whileHover={{ scale: 1.03 }} // Reduced from 1.05
      whileTap={{ scale: 0.98 }}
      style={{
        // Performance optimization hints
        willChange: "transform",
        transform: "translate3d(0, 0, 0)", // Force GPU acceleration
      }}
    >
      {children}
    </motion.div>
  );
}
