/*
 * Fonts are bundled with the app (no Google Fonts call), so text looks the
 * same on every phone, works offline, and nothing is sent to a third party.
 *
 * Each @fontsource file declares a unicode-range, so the browser downloads a
 * font only when the page actually shows that script: an English-only user
 * never downloads the Tamil font.
 *
 * Adding a language with another script? Add its Noto Sans font here
 * (npm i @fontsource/noto-sans-devanagari for Hindi, -telugu, -kannada ...)
 * and put the family name in tailwind.config.js and index.css.
 */
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "@fontsource/noto-sans-tamil/400.css";
import "@fontsource/noto-sans-tamil/500.css";
import "@fontsource/noto-sans-tamil/600.css";
import "@fontsource/noto-sans-tamil/700.css";
