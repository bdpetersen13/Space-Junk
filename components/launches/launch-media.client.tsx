"use client";

import Image from "next/image";
import { useState } from "react";
import type { LaunchImage } from "@/lib/sources/ll2/launches";
import styles from "./launches-ui.module.css";

export function LaunchMedia({
  image,
  alt,
  compact = false,
}: {
  image: LaunchImage | null;
  alt: string;
  compact?: boolean;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const src = image?.url && failedSrc !== image.url ? image.url : null;

  return (
    <figure className={compact ? `${styles.mediaFigure} ${styles.mediaCompact}` : styles.mediaFigure}>
      <div className={src ? styles.photoFrame : styles.fallbackFrame}>
        {src ? (
          <Image
            src={src}
            alt={alt}
            fill
            unoptimized
            className={styles.photo}
            onError={() => setFailedSrc(src)}
          />
        ) : (
          <Image
            src="/assets/launches-icons/launch-pad.png"
            alt=""
            width={96}
            height={96}
            unoptimized
          />
        )}
      </div>
      {src && (image?.credit || image?.licenseName) && (
        <figcaption className={styles.credit}>
          {image.credit && <span>Credit: {image.credit}</span>}
          {image.credit && image.licenseName && <span aria-hidden="true"> · </span>}
          {image.licenseName && (
            image.licenseUrl ? (
              <a href={image.licenseUrl}>{image.licenseName}</a>
            ) : (
              <span>{image.licenseName}</span>
            )
          )}
        </figcaption>
      )}
    </figure>
  );
}
