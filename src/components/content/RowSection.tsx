import { MediaRow } from "./MediaRow";
import { PosterCardItem } from "./PosterCard";

/** Server-side row helper: maps TMDb list items into card items. */
export function RowSection({
  title,
  items,
  seeAllHref,
  cardHref,
}: {
  title: string;
  items: PosterCardItem[];
  seeAllHref?: string;
  cardHref?: (item: PosterCardItem) => string;
}) {
  return (
    <div className="py-3">
      <MediaRow title={title} items={items} seeAllHref={seeAllHref} cardHref={cardHref} />
    </div>
  );
}
