import { Skeleton } from "@/components/ui/skeleton";

export default function AppLoading() {
  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-4 w-32 bg-surface" />
          <Skeleton className="h-8 w-72 bg-surface" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-9 w-32 bg-surface" />
          <Skeleton className="h-9 w-32 bg-surface" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Skeleton className="h-64 rounded-md bg-obsidian border border-border lg:col-span-2" />
        <Skeleton className="h-64 rounded-md bg-obsidian border border-border" />
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        <Skeleton className="h-56 rounded-md bg-obsidian border border-border" />
        <Skeleton className="h-56 rounded-md bg-obsidian border border-border" />
        <Skeleton className="h-56 rounded-md bg-obsidian border border-border" />
      </div>
    </div>
  );
}
