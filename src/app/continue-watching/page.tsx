import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/PageHeader";
import { ContinueWatchingView } from "@/components/content/ProgressViews";

export const metadata: Metadata = {
  title: "Continue Watching",
  description: "Pick up where you left off — based on real playback progress saved on this device.",
};

export default function ContinueWatchingPage() {
  return (
    <div>
      <PageHeader
        title="Continue Watching"
        subtitle="Based on real playback progress reported by the player. Nothing is guessed or estimated."
      />
      <ContinueWatchingView />
    </div>
  );
}
