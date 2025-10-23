"use client";

import { motion, useInView } from "motion/react";
import { useEffect, useRef, useState } from "react";

interface AnimatedStatsProps {
  value: number;
  label: string;
  duration?: number;
  delay?: number;
  suffix?: string;
  prefix?: string;
  className?: string;
}

export function AnimatedStats({
  value,
  label,
  duration = 2,
  delay = 0,
  suffix = "",
  prefix = "",
  className = "",
}: AnimatedStatsProps) {
  const [count, setCount] = useState(0);
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: "-100px" });

  useEffect(() => {
    if (isInView) {
      const timer = setTimeout(() => {
        let start = 0;
        const end = value;
        const increment = end / (duration * 60); // 60 FPS

        const counter = setInterval(() => {
          start += increment;
          if (start >= end) {
            setCount(end);
            clearInterval(counter);
          } else {
            setCount(Math.floor(start));
          }
        }, 1000 / 60);

        return () => clearInterval(counter);
      }, delay * 1000);

      return () => clearTimeout(timer);
    }
  }, [isInView, value, duration, delay]);

  return (
    <motion.div
      ref={ref}
      className={`text-center ${className}`}
      initial={{ opacity: 0, y: 30, scale: 0.8 }}
      animate={isInView ? { opacity: 1, y: 0, scale: 1 } : {}}
      transition={{
        duration: 0.8,
        delay: delay,
        type: "spring",
        stiffness: 200,
        damping: 20,
      }}
    >
      <motion.div
        className="text-4xl md:text-5xl font-bold bg-gradient-to-br from-slate-800 to-lime-500 bg-clip-text text-transparent mb-2"
        animate={isInView ? { scale: 1.05 } : {}}
        transition={{
          duration: 0.5,
          delay: delay + 0.5,
          type: "spring",
          stiffness: 300,
          damping: 20,
        }}
      >
        {prefix}
        {count.toLocaleString()}
        {suffix}
      </motion.div>
      <motion.div
        className="text-sm font-medium text-gray-600"
        initial={{ opacity: 0 }}
        animate={isInView ? { opacity: 1 } : {}}
        transition={{ delay: delay + 0.3, duration: 0.6 }}
      >
        {label}
      </motion.div>
    </motion.div>
  );
}
