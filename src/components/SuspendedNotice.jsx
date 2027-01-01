export default function SuspendedNotice({ children, className = "" }) {
  return (
    <div
      role="status"
      className={`rounded-3xl border-2 border-zinc-950 bg-white px-5 py-4 text-sm leading-6 text-zinc-700 dark:border-white dark:bg-zinc-900 dark:text-zinc-200 ${className}`}
    >
      <p className="font-black text-zinc-950 dark:text-white">Your account is suspended</p>
      <p>{children} Please contact ChopBox support.</p>
    </div>
  );
}
