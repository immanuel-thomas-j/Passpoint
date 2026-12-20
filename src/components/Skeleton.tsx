import React from 'react';

export const SkeletonBlock: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`animate-pulse rounded-lg bg-slate-200/70 ${className}`} />
);

export const AppShellSkeleton: React.FC = () => (
  <div className="flex h-screen overflow-hidden bg-[#f2f6fa] lg:gap-3 lg:p-3">
    {/* Fixed Sidebar Skeleton */}
    <aside className="hidden h-full w-60 shrink-0 flex-col rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs lg:flex">
      <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
        <SkeletonBlock className="h-9 w-9 rounded-xl" />
        <div className="flex-1 space-y-1.5">
          <SkeletonBlock className="h-3.5 w-24" />
          <SkeletonBlock className="h-2.5 w-28" />
        </div>
      </div>

      <div className="mt-5 space-y-2.5">
        <SkeletonBlock className="h-9 w-full rounded-lg" />
        <SkeletonBlock className="h-3 w-20 mt-4" />
        <SkeletonBlock className="h-8 w-full rounded-lg" />
        <SkeletonBlock className="h-8 w-full rounded-lg" />
        <SkeletonBlock className="h-8 w-full rounded-lg" />
        <SkeletonBlock className="h-3 w-24 mt-4" />
        <SkeletonBlock className="h-8 w-full rounded-lg" />
        <SkeletonBlock className="h-8 w-full rounded-lg" />
      </div>

      <div className="mt-auto border-t border-slate-100 pt-3">
        <div className="flex items-center gap-2.5">
          <SkeletonBlock className="h-8 w-8 rounded-full" />
          <div className="flex-1 space-y-1">
            <SkeletonBlock className="h-3 w-24" />
            <SkeletonBlock className="h-2.5 w-20" />
          </div>
        </div>
        <SkeletonBlock className="mt-3 h-8 w-full rounded-lg" />
      </div>
    </aside>

    {/* Right Column Skeleton */}
    <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden lg:gap-3">
      <div className="flex shrink-0 items-center justify-between border-b border-slate-200/80 bg-white px-5 py-3 lg:rounded-2xl lg:border lg:shadow-xs">
        <div className="space-y-1.5">
          <SkeletonBlock className="h-2.5 w-28" />
          <SkeletonBlock className="h-4 w-36" />
        </div>
        <div className="flex gap-2">
          <SkeletonBlock className="h-8 w-24 rounded-lg" />
          <SkeletonBlock className="h-8 w-8 rounded-lg" />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4 lg:px-1 lg:py-0">
        <div className="mx-auto max-w-6xl space-y-4">
          {/* 4 Metric Card Skeletons */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs"
              >
                <div className="flex items-center justify-between">
                  <SkeletonBlock className="h-3 w-24" />
                  <SkeletonBlock className="h-5 w-5 rounded" />
                </div>
                <SkeletonBlock className="mt-4 h-7 w-28" />
                <SkeletonBlock className="mt-2 h-3 w-36" />
              </div>
            ))}
          </div>

          {/* Banner Skeleton */}
          <div className="rounded-2xl border border-slate-200/80 bg-[#eaf1f8]/60 p-5">
            <div className="flex justify-between">
              <div className="space-y-2">
                <SkeletonBlock className="h-3.5 w-56" />
                <SkeletonBlock className="h-3 w-72" />
              </div>
              <div className="hidden gap-2 sm:flex">
                <SkeletonBlock className="h-8 w-28 rounded-lg" />
                <SkeletonBlock className="h-8 w-32 rounded-lg" />
              </div>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="rounded-xl border border-slate-200/70 bg-white p-4">
                  <SkeletonBlock className="h-3 w-24" />
                  <SkeletonBlock className="mt-2 h-6 w-20" />
                </div>
              ))}
            </div>
          </div>

          {/* 2-Column Content Skeleton */}
          <div className="grid gap-4 lg:grid-cols-12">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 lg:col-span-7">
              <SkeletonBlock className="h-4 w-48" />
              <SkeletonBlock className="mt-4 h-56 w-full rounded-xl" />
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 lg:col-span-5">
              <SkeletonBlock className="h-4 w-36" />
              <div className="mt-4 space-y-3">
                {[0, 1, 2, 3].map((i) => (
                  <SkeletonBlock key={i} className="h-12 w-full rounded-xl" />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
);
