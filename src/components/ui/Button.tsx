import Link from "next/link";

type Variant = "primary" | "secondary" | "ghost" | "danger";

const styles: Record<Variant, string> = {
  primary:
    "bg-accent text-accent-ink hover:bg-[#ffd479] border border-transparent font-bold",
  secondary:
    "bg-white/12 text-white hover:bg-white/20 border border-white/15 font-semibold",
  ghost:
    "bg-transparent text-zinc-200 hover:bg-white/10 border border-white/10 font-semibold",
  danger:
    "bg-red-600/90 text-white hover:bg-red-500 border border-transparent font-semibold",
};

const sizes = {
  sm: "px-3.5 py-2 text-sm rounded-lg",
  md: "px-5 py-2.5 text-base rounded-xl",
  lg: "px-7 py-3.5 text-lg rounded-xl",
};

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: keyof typeof sizes;
}

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      data-tv-focus
      className={`inline-flex items-center justify-center gap-2 transition-colors ${styles[variant]} ${sizes[size]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export interface LinkButtonProps
  extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
  variant?: Variant;
  size?: keyof typeof sizes;
}

export function LinkButton({
  href,
  variant = "primary",
  size = "md",
  className = "",
  children,
  ...rest
}: LinkButtonProps) {
  return (
    <Link
      href={href}
      data-tv-focus
      className={`inline-flex items-center justify-center gap-2 transition-colors ${styles[variant]} ${sizes[size]} ${className}`}
      {...rest}
    >
      {children}
    </Link>
  );
}
