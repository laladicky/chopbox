import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/theme-provider";

// Same day and night switch as the student app. `onDark` is for headers that stay black in both modes.
export default function RiderThemeToggle({ onDark = false }) {
  const { theme, setTheme } = useTheme();
  const isDark = theme === "dark"
    || (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      className={`relative flex h-10 w-[4.5rem] shrink-0 items-center rounded-full border p-1 transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-500 ${
        onDark
          ? "border-white/15 bg-white/10"
          : "border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900"
      }`}
    >
      <span
        className={`flex size-8 items-center justify-center rounded-full bg-white text-zinc-950 shadow-sm transition-transform duration-300 ${
          isDark ? "translate-x-8" : "translate-x-0"
        }`}
      >
        {isDark ? <Moon className="size-4" /> : <Sun className="size-4" />}
      </span>
    </button>
  );
}
