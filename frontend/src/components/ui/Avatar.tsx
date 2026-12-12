import { useState } from "react";

import { resolveImageUrl } from "../../services/api";
import { getInitials } from "../../utils/format";

interface AvatarProps {
  name: string;
  imageUrl?: string | null;
  size?: "sm" | "md" | "lg";
}

/** Candidate/user photo with an initials fallback (also used on image load error). */
function Avatar({ name, imageUrl, size = "md" }: AvatarProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const src = resolveImageUrl(imageUrl);
  const showImage = Boolean(src) && failedUrl !== src;

  return (
    <span className={`vg-avatar ${size !== "md" ? `vg-avatar--${size}` : ""}`.trim()}>
      {showImage && src ? (
        <img
          src={src}
          alt={`Photo of ${name}`}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailedUrl(src)}
        />
      ) : (
        <span aria-hidden="true">{getInitials(name)}</span>
      )}
    </span>
  );
}

export default Avatar;
