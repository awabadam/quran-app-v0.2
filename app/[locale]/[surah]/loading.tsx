import { SurahHeaderSkeleton, VerseSkeleton } from "@/components/Skeleton";

export default function Loading() {
  return (
    <main className="relative min-h-screen pt-20">
      <div className="flex flex-col items-center justify-center px-4">
        <div className="w-full max-w-3xl">
          {/* Surah Header Skeleton */}
          <div className="mt-4">
            <SurahHeaderSkeleton />
          </div>
          
          {/* Bismillah Skeleton */}
          <div className="mt-8 flex justify-center">
            <div className="h-16 w-64 bg-surface-2 rounded-xl animate-pulse motion-reduce:animate-none" />
          </div>
          
          {/* Verses Skeleton */}
          <div className="mt-8 mb-12">
            <VerseSkeleton />
          </div>
        </div>
      </div>
    </main>
  );
}
