import { Volume2, VolumeX } from "lucide-react";
import { setSoundsMuted, useSoundsMuted } from "@/lib/sounds";

// `onDark` is for headers that stay black in both modes.
export default function SoundToggle({ onDark = false }) {
  const isMuted = useSoundsMuted();
  const Icon = isMuted ? VolumeX : Volume2;

  return (
    <button
      type="button"
      onClick={() => setSoundsMuted(!isMuted)}
      aria-label={isMuted ? "Turn sounds on" : "Turn sounds off"}
      className={`flex size-10 shrink-0 items-center justify-center rounded-full border transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current ${
        onDark
          ? "border-white/15 bg-white/10 text-white"
          : "border-zinc-200 bg-zinc-100 text-zinc-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
      }`}
    >
      <Icon className="size-4" />
    </button>
  );
}
