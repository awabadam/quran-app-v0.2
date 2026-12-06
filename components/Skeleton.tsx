"use client";

// Base Skeleton Component
interface SkeletonProps {
  className?: string;
  style?: React.CSSProperties;
}

function Skeleton({ className = "", style }: SkeletonProps) {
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
