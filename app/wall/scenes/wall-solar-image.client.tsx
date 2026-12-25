"use client";

import Image from "next/image";
import { useState } from "react";
import styles from "../wall.module.css";

export function WallSolarImage({
  src,
  alt,
  title,
}: {
  src: string;
  alt: string;
  title: string;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <div className={styles.solarFrame}>
      {failed ? (
        <p className={styles.solarFallback}>Solar disc image unavailable ({title})</p>
      ) : (
        <Image
          className={styles.solarImg}
          src={src}
          alt={alt}
          width={280}
          height={280}
          unoptimized
          onError={() => setFailed(true)}
        />
      )}
    </div>
  );
}
