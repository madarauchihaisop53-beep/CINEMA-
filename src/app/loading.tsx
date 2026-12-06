import { Spinner, RowSkeleton } from "@/components/ui/Spinner";

export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-[1800px] px-4 py-12 sm:px-6 lg:px-10">
      <Spinner label="Loading CINEMA+" />
      <div className="mt-10 space-y-10">
        <RowSkeleton />
        <RowSkeleton />
      </div>
    </div>
  );
}
