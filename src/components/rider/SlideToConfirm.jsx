import { useRef, useState } from "react";
import { ChevronsRight, RefreshCw } from "lucide-react";

const HANDLE = 64;
const CONFIRM_AT = 0.9;

// A slider that only confirms when dragged to the end, so a stray tap does nothing.
// Keyboards and screen readers can press it like a button.
export default function SlideToConfirm({ label, disabledLabel, busyLabel, disabled, isBusy, onConfirm }) {
  const trackRef = useRef(null);
  const dragRef = useRef(null);
  const [offset, setOffset] = useState(0);
  const isBlocked = disabled || isBusy;

  const handlePointerDown = (event) => {
    if (isBlocked || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { startX: event.clientX, max: trackRef.current.clientWidth - HANDLE - 8, offset: 0 };
  };

  const handlePointerMove = (event) => {
    const drag = dragRef.current;
    if (!drag) return;
    drag.offset = Math.min(Math.max(event.clientX - drag.startX, 0), drag.max);
    setOffset(drag.offset);
  };

  const endDrag = (canConfirm) => {
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;
    setOffset(0);
    if (canConfirm && drag.offset >= drag.max * CONFIRM_AT) onConfirm();
  };

  return (
    <div
      ref={trackRef}
      className={`relative h-[4.5rem] w-full select-none overflow-hidden rounded-full p-1 transition-colors ${
        isBlocked
          ? "bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
          : "bg-zinc-950 text-white dark:bg-white dark:text-zinc-950"
      }`}
    >
      <span aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center pl-16 pr-5 text-center text-base font-black">
        {isBusy ? busyLabel : disabled ? disabledLabel : label}
      </span>
      <button
        type="button"
        disabled={isBlocked}
        aria-label={isBusy ? busyLabel : disabled ? disabledLabel : label.replace("Slide to confirm", "Confirm")}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={() => endDrag(true)}
        onPointerCancel={() => endDrag(false)}
        onClick={(event) => {
          // A tap or mouse click has a click count; a keyboard or screen reader press doesn't.
          if (event.detail === 0 && !isBlocked) onConfirm();
        }}
        style={{ transform: `translateX(${offset}px)` }}
        className={`relative flex size-16 touch-none items-center justify-center rounded-full focus-visible:outline-4 focus-visible:-outline-offset-8 focus-visible:outline-zinc-500 ${
          offset === 0 ? "transition-transform duration-200 motion-reduce:transition-none" : ""
        } ${isBlocked ? "bg-white text-zinc-500 dark:bg-zinc-950" : "cursor-grab bg-white text-zinc-950 active:cursor-grabbing dark:bg-zinc-950 dark:text-white"}`}
      >
        {isBusy ? <RefreshCw className="size-6 animate-spin" /> : <ChevronsRight className="size-7" />}
      </button>
    </div>
  );
}
