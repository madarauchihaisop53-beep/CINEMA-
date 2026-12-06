import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/PageHeader";
import { RecentlyWatchedView } from "@/components/content/ProgressViews";

export const metadata: Metadata = {
  title: "Recently Watched",
  description: "Your playback history on this device.",
};

export default function RecentlyWatchedPage() {
  return (
    <div>
      <PageHeader
        title="Recently Watched"
        subtitle="Everything you have played on this device, newest first."
      />
      <RecentlyWatchedView />
    </div>
  );
}
