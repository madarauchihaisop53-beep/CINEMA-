import { LinkButton } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center">
      <p className="text-6xl">🎬</p>
      <h1 className="mt-6 text-display text-6xl text-white">Lost in the credits</h1>
      <p className="mt-4 text-zinc-300">
        We couldn’t find that page or title. It may have been moved, or the ID doesn’t exist
        on TMDb.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <LinkButton href="/" size="lg">Back to Home</LinkButton>
        <LinkButton href="/search" variant="secondary" size="lg">Search</LinkButton>
      </div>
    </div>
  );
}
