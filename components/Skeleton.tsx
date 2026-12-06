"use client";

// Base Skeleton Component
interface SkeletonProps {
  className?: string;
  style?: React.CSSProperties;
}

export function Skeleton({ className = "", style }: SkeletonProps) {
  // Calm opacity pulse on a tokenised surface; Tailwind's animate-pulse is
  // disabled under prefers-reduced-motion via motion-reduce.
  return (
    <div
      aria-hidden="true"
      className={`bg-ink/[0.06] rounded-lg animate-pulse motion-reduce:animate-none ${className}`}
      style={style}
    />
  );
}

// Chapter Card Skeleton
export function ChapterCardSkeleton() {
  return (
    <div className="relative w-full rounded-xl overflow-hidden min-h-[160px] p-5
      bg-surface border border-line">
      
      {/* Top Row */}
      <div className="flex justify-between items-start">
        <Skeleton className="h-8 w-32" />
        <div className="flex flex-col items-end gap-1.5">
          <Skeleton className="h-6 w-20" />
          <Skeleton className="h-3 w-16" />
        </div>
      </div>
      
      {/* Bottom Row */}
      <div className="flex justify-between items-end mt-auto pt-12">
        <Skeleton className="h-8 w-8 rounded-lg" />
        <Skeleton className="h-4 w-24" />
      </div>
    </div>
  );
}

// Surahs Grid Skeleton
export function SurahsGridSkeleton({ count = 12 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4 md:gap-5">
      {[...Array(count)].map((_, i) => (
        <div key={i}>
          <ChapterCardSkeleton />
        </div>
      ))}
    </div>
  );
}

// Surah Header Skeleton
export function SurahHeaderSkeleton() {
  return (
    <div className="glass-card p-5 md:p-6">
      <div className="flex items-center justify-between">
        {/* Left */}
        <div className="flex flex-col items-center">
          <Skeleton className="h-3 w-12 mb-2" />
          <Skeleton className="h-12 w-12 rounded-xl" />
        </div>
        
        {/* Center */}
        <div className="text-center flex-1 px-4">
          <Skeleton className="h-8 w-48 mx-auto mb-2" />
          <Skeleton className="h-4 w-24 mx-auto" />
        </div>
        
        {/* Right */}
        <div className="flex flex-col items-center">
          <Skeleton className="h-3 w-12 mb-2" />
          <Skeleton className="h-12 w-12 rounded-xl" />
        </div>
      </div>
      
      <div className="flex justify-center mt-4">
        <Skeleton className="h-6 w-20 rounded-full" />
      </div>
    </div>
  );
}

// Verse Skeleton
export function VerseSkeleton() {
  return (
    <div className="space-y-4">
      {[...Array(5)].map((_, i) => (
        <div key={i} className="flex flex-wrap gap-2">
          {[...Array(Math.floor(Math.random() * 6) + 4)].map((_, j) => (
            <Skeleton 
              key={j} 
              className={`h-8 rounded`}
              style={{ width: `${Math.floor(Math.random() * 80) + 40}px` }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

// Thikr Skeleton
export function ThikrSkeleton() {
  return (
    <div className="w-full p-6 rounded-xl border border-line bg-surface">
      <div className="flex justify-between items-center mb-5">
        <div className="flex items-center gap-3">
          <Skeleton className="h-14 w-14 rounded-full" />
          <div className="flex flex-col gap-1">
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-3 w-10" />
          </div>
        </div>
      </div>
      
      <div className="space-y-3">
        <Skeleton className="h-6 w-full" />
        <Skeleton className="h-6 w-4/5" />
        <Skeleton className="h-6 w-3/4" />
      </div>
      
      <div className="pt-4 mt-4 border-t border-line">
        <Skeleton className="h-4 w-32" />
      </div>
    </div>
  );
}

// Athkar Grid Skeleton
export function AthkarGridSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div className="grid gap-4">
      {[...Array(count)].map((_, i) => (
        <div key={i}>
          <ThikrSkeleton />
        </div>
      ))}
    </div>
  );
}

// Hero Skeleton
export function HeroSkeleton() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center px-4 pt-20">
      {/* Logo */}
      <Skeleton className="h-32 w-32 md:h-48 md:w-48 rounded-full mb-8" />
      
      {/* Title */}
      <Skeleton className="h-12 w-64 md:w-80 mb-4" />
      <Skeleton className="h-6 w-80 md:w-96 mb-8" />
      
      {/* CTA */}
      <div className="flex gap-4 mb-8">
        <Skeleton className="h-12 w-36 rounded-xl" />
        <Skeleton className="h-12 w-36 rounded-xl" />
      </div>
      
      {/* Stats */}
      <div className="flex gap-8">
        <div className="text-center">
          <Skeleton className="h-8 w-16 mx-auto mb-2" />
          <Skeleton className="h-3 w-12 mx-auto" />
        </div>
        <div className="w-px bg-line" />
        <div className="text-center">
          <Skeleton className="h-8 w-16 mx-auto mb-2" />
          <Skeleton className="h-3 w-12 mx-auto" />
        </div>
        <div className="w-px bg-line" />
        <div className="text-center">
          <Skeleton className="h-8 w-16 mx-auto mb-2" />
          <Skeleton className="h-3 w-12 mx-auto" />
        </div>
      </div>
    </div>
  );
}

// Full Page Loading
export function PageLoadingSkeleton() {
  return (
    <div className="min-h-screen flex items-center justify-center" role="status">
      <div className="flex flex-col items-center gap-4">
        <div className="w-10 h-10 rounded-full border-2 border-accent-line border-t-accent animate-spin motion-reduce:animate-none" />
        <p className="text-ink-3 font-english text-sm">Loading…</p>
      </div>
    </div>
  );
}
