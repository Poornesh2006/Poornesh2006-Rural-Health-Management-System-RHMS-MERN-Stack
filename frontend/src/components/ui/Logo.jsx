import { cn } from "../../lib/cn";

/** The RHMS mark: a heart with a cross. Decorative; put the name next to it as text. */
export function LogoMark({ size = 40, className }) {
  return (
    <svg aria-hidden="true" className={cn("shrink-0", className)} height={size} viewBox="0 0 256 256" width={size}>
      <rect fill="#0f766e" height="256" rx="56" width="256" />
      <path d="M128 208C70 170 42 138 42 101c0-27 20-47 46-47 17 0 31 8 40 22 9-14 23-22 40-22 26 0 46 20 46 47 0 37-28 69-86 107Z" fill="#fff" />
      <path d="M116 88h24v24h24v24h-24v24h-24v-24H92v-24h24Z" fill="#0f766e" />
    </svg>
  );
}
