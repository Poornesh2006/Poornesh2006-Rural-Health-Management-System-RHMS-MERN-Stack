import { cn } from "../../lib/cn";
import { initialsOf } from "../../utils/names";

/* Colours with enough contrast for white letters, in light and dark mode. */
const COLOURS = ["#0f766e", "#1d4ed8", "#7c3aed", "#be185d", "#b45309", "#15803d", "#0e7490", "#9f1239"];
const colourOf = (name) => COLOURS[[...name].reduce((sum, letter) => (sum * 31 + letter.codePointAt(0)) % 9973, 7) % COLOURS.length];

/** A round picture: the person's photo if one is saved, else their initials on a colour that stays the same. Decorative; show the name next to it. */
export function Avatar({ name = "", url = "", size = 56, className }) {
  const box = { width: size, height: size };
  if (url) return <img alt="" className={cn("shrink-0 rounded-full object-cover", className)} src={url} style={box} />;
  return (
    <span aria-hidden="true" className={cn("inline-flex shrink-0 select-none items-center justify-center rounded-full font-bold tracking-wide text-white", className)} style={{ ...box, backgroundColor: colourOf(name), fontSize: size * 0.36 }}>
      {initialsOf(name)}
    </span>
  );
}
