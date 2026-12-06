"use client";
import { motion, AnimatePresence, Variants, useReducedMotion } from "framer-motion";
import { usePathname } from "next/navigation";

interface PageTransitionProps {
  children: React.ReactNode;
}

// ease-out-quart; short distances and durations so navigation never feels sluggish
const EASE_OUT = [0.25, 1, 0.5, 1] as [number, number, number, number];

const pageVariants: Variants = {
  initial: {
    opacity: 0,
    y: 8,
  },
  enter: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.25,
      ease: EASE_OUT,
      when: "beforeChildren",
      staggerChildren: 0.04,
    },
  },
  exit: {
    opacity: 0,
    transition: {
      duration: 0.15,
      ease: EASE_OUT,
    },
  },
};

export default function PageTransition({ children }: PageTransitionProps) {
  const pathname = usePathname();
  const reduceMotion = useReducedMotion();

  if (reduceMotion) return <>{children}</>;

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={pathname}
        initial="initial"
        animate="enter"
        exit="exit"
        variants={pageVariants}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

// Staggered children container
export const StaggerContainer = motion.div;

export const staggerContainerVariants: Variants = {
  initial: {},
  enter: {
    transition: {
      staggerChildren: 0.05,
      delayChildren: 0.1,
    },
  },
};

// Individual item for stagger animations
export const staggerItemVariants: Variants = {
  initial: {
    opacity: 0,
    y: 8,
  },
  enter: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.25,
      ease: EASE_OUT,
    },
  },
};

// Fade in animation
export const fadeInVariants: Variants = {
  initial: { opacity: 0 },
  enter: { 
    opacity: 1,
    transition: { duration: 0.25, ease: "easeOut" }
  },
};

// Scale in animation
export const scaleInVariants: Variants = {
  initial: { opacity: 0, scale: 0.97 },
  enter: { 
    opacity: 1, 
    scale: 1,
    transition: { duration: 0.2, ease: EASE_OUT }
  },
};

// Slide in from right
export const slideInRightVariants: Variants = {
  initial: { opacity: 0, x: 12 },
  enter: { 
    opacity: 1, 
    x: 0,
    transition: { duration: 0.25, ease: EASE_OUT }
  },
};

// Slide in from left
export const slideInLeftVariants: Variants = {
  initial: { opacity: 0, x: -12 },
  enter: { 
    opacity: 1, 
    x: 0,
    transition: { duration: 0.25, ease: EASE_OUT }
  },
};
