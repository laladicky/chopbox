import { useEffect, useState } from "react";
import { CircleUserRound } from "lucide-react";

export default function ProfileAvatar({ src, name, size = "md", className = "" }) {
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [src]);

  const classes = ["profile-avatar", `profile-avatar-${size}`, className].filter(Boolean).join(" ");
  const label = name ? `${name} profile photo` : "Profile photo";

  return (
    <span className={classes} aria-label={label} role="img">
      {src && !imageFailed ? (
        <img src={src} alt={label} onError={() => setImageFailed(true)} />
      ) : (
        <CircleUserRound size={size === "lg" ? 42 : size === "sm" ? 18 : 26} strokeWidth={1.8} />
      )}
    </span>
  );
}
