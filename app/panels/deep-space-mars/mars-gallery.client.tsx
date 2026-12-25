"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { DeepSpaceGlyph } from "@/components/deep-space/deep-space-glyph";
import type { MarsRawImage } from "@/lib/sources/mars/raw";
import styles from "./mars.module.css";

const captureTimeFmt = new Intl.DateTimeFormat("en-GB", {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "UTC",
  hourCycle: "h23",
});

export function MarsRoverGallery({
  roverName,
  images,
  unoptimized = false,
}: {
  roverName: string;
  images: readonly MarsRawImage[];
  unoptimized?: boolean;
}) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [failedThumbs, setFailedThumbs] = useState<Record<string, boolean>>({});
  const [failedLarge, setFailedLarge] = useState<Record<string, boolean>>({});
  const triggerRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const closeRef = useRef<HTMLButtonElement | null>(null);

  const activeImage = selectedIndex !== null ? images[selectedIndex] ?? null : null;

  useEffect(() => {
    if (selectedIndex === null) return;
    closeRef.current?.focus();
    const openedFrom = selectedIndex;

    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setSelectedIndex(null);
        triggerRefs.current[openedFrom]?.focus();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        setSelectedIndex((current) =>
          current === null ? null : (current - 1 + images.length) % images.length,
        );
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        setSelectedIndex((current) =>
          current === null ? null : (current + 1) % images.length,
        );
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [images.length, selectedIndex]);

  return (
    <>
      <div className={styles.thumbGrid}>
        {images.map((image, idx) => {
          const utcText = `${captureTimeFmt.format(image.takenAtMs)} UTC`;
          const thumbFailed = Boolean(failedThumbs[image.id]);
          return (
            <button
              key={image.id}
              ref={(el) => { triggerRefs.current[idx] = el; }}
              type="button"
              className={styles.thumbCard}
              aria-label={`${roverName} ${image.instrument}, Sol ${image.sol}, ${utcText}`}
              onClick={() => setSelectedIndex(idx)}
            >
              <div className={styles.thumbFrame}>
                {!thumbFailed ? (
                  <Image
                    src={image.smallUrl}
                    alt={`${roverName} raw frame from ${image.instrument} on Sol ${image.sol}`}
                    width={320}
                    height={240}
                    unoptimized={unoptimized}
                    className={styles.thumbImg}
                    onError={() => setFailedThumbs((prev) => ({ ...prev, [image.id]: true }))}
                  />
                ) : (
                  <span className={styles.thumbFallback}>
                    <DeepSpaceGlyph name="rover" />
                    <span>Sol {image.sol}</span>
                  </span>
                )}
              </div>
              <span className={styles.thumbOverlay}>
                <span className={styles.instrument}>{image.instrument}</span>
                <span className={styles.captureMeta}>Sol {image.sol} · {utcText}</span>
              </span>
            </button>
          );
        })}
      </div>

      {activeImage && (
        <div
          className={styles.lightboxBackdrop}
          role="dialog"
          aria-modal="true"
          aria-label={`${roverName} raw image, Sol ${activeImage.sol}`}
        >
          <div className={styles.lightboxModal}>
            <div className={styles.lightboxHeader}>
              <div>
                <p className={styles.lightboxTitle}>
                  {roverName} · {activeImage.instrument} · Sol {activeImage.sol}
                </p>
                <p className={styles.lightboxTime}>
                  Captured <time dateTime={activeImage.takenAtUtc}>{captureTimeFmt.format(activeImage.takenAtMs)} UTC</time>
                </p>
              </div>
              <button
                ref={closeRef}
                type="button"
                className={styles.closeBtn}
                onClick={() => {
                  const restoreIdx = selectedIndex ?? 0;
                  setSelectedIndex(null);
                  triggerRefs.current[restoreIdx]?.focus();
                }}
              >
                Close (Esc)
              </button>
            </div>

            <div className={styles.lightboxFrame}>
              {!failedLarge[activeImage.id] ? (
                <Image
                  key={activeImage.largeUrl}
                  src={activeImage.largeUrl}
                  alt={activeImage.caption ?? `${roverName} raw image from ${activeImage.instrument} on Sol ${activeImage.sol}`}
                  width={1200}
                  height={900}
                  unoptimized={unoptimized}
                  className={styles.lightboxImg}
                  onError={() => setFailedLarge((prev) => ({ ...prev, [activeImage.id]: true }))}
                />
              ) : (
                <p className={styles.largeFallback}>Full-resolution frame unavailable in preview.</p>
              )}
            </div>

            <div className={styles.lightboxFooter} role="status" aria-live="polite">
              <p className={styles.lightboxCaption}>
                {activeImage.caption ?? activeImage.title ?? `${roverName} raw image acquired on Sol ${activeImage.sol}.`}
              </p>
              <div className={styles.lightboxMetaRow}>
                <span>Credit: NASA/JPL-Caltech</span>
                {images.length > 1 && (
                  <div className={styles.stepControls}>
                    <button
                      type="button"
                      className={styles.stepBtn}
                      onClick={() =>
                        setSelectedIndex((current) =>
                          current === null ? 0 : (current - 1 + images.length) % images.length,
                        )
                      }
                    >
                      Previous
                    </button>
                    <span>
                      {(selectedIndex ?? 0) + 1} / {images.length}
                    </span>
                    <button
                      type="button"
                      className={styles.stepBtn}
                      onClick={() =>
                        setSelectedIndex((current) =>
                          current === null ? 0 : (current + 1) % images.length,
                        )
                      }
                    >
                      Next
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
