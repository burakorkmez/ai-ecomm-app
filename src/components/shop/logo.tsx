import Link from "next/link";
import { cn } from "@/lib/utils";

export const STORE_NAME = "Maison";

// Two nested arches on a baseline: a doorway, "maison". Stroke-only so it inherits text color.
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth={1.6} aria-hidden className={className}>
      <path d="M6.5 28V14.5a9.5 9.5 0 0 1 19 0V28" />
      <path d="M11.5 28V15.5a4.5 4.5 0 0 1 9 0V28" />
      <path d="M3 28h26" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" aria-label={`${STORE_NAME} home`} className={cn("flex items-center gap-2.5", className)}>
      <LogoMark className="size-8" />
      <span className="flex flex-col leading-none">
        <span className="font-heading text-2xl font-medium tracking-tight">{STORE_NAME}</span>
        <span className="mt-1 hidden text-[0.55rem] whitespace-nowrap uppercase sm:block tracking-[0.32em] opacity-60">Goods for living</span>
      </span>
    </Link>
  );
}
