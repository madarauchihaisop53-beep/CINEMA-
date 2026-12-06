import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/PageHeader";
import { GenreBrowser } from "@/components/content/GenreBrowser";

export const metadata: Metadata = {
  title: "Browse by Genre",
  description: "Explore movies and TV shows by genre on CINEMA+.",
};

export default function GenresPage() {
  return (
    <div className="pb-14">
      <PageHeader
        title="Browse by Genre"
        subtitle="Pick a genre and explore — switch between movies and TV shows at any time."
      />
      <div className="mx-auto w-full max-w-[1800px] px-4 sm:px-6 lg:px-10">
        <GenreBrowser />
      </div>
    </div>
  );
}
