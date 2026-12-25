"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { FirstLightChip } from "@/components/deep-space/deep-space-chip";
import { DeepSpaceGlyph } from "@/components/deep-space/deep-space-glyph";
import type { SpotlightEntry } from "./manifest";
import styles from "./spotlight.module.css";

const dateFmt = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

function formatYmd(ymd: string): string {
  const ms = Date.parse(`${ymd}T00:00:00Z`);
  return Number.isFinite(ms) ? dateFmt.format(ms) : ymd;
}

export function SpotlightCarousel({
  entries,
  updatedOn,
  unoptimized = false,
}: {
  entries: readonly SpotlightEntry[];
  updatedOn: string;
  unoptimized?: boolean;
}) {
  const [index, setIndex] = useState(0);
  const [failedIds, setFailedIds] = useState<Record<string, boolean>>({});
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const thumbRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  const entry = entries[index] ?? entries[0];
  const imageFailed = Boolean(failedIds[entry.id]);

  function markFailed(id: string) {
    setFailedIds((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
  }

  function selectSlide(next: number) {
    const wrapped = (next + entries.length) % entries.length;
    setIndex(wrapped);
    thumbRefs.current[wrapped]?.focus();
  }

  function onThumbKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      selectSlide(index - 1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      selectSlide(index + 1);
    } else if (event.key === "Home") {
      event.preventDefault();
      selectSlide(0);
    } else if (event.key === "End") {
      event.preventDefault();
      selectSlide(entries.length - 1);
    }
  }

  useEffect(() => {
    if (!lightboxOpen) return;
    closeButtonRef.current?.focus();
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setLightboxOpen(false);
        thumbRefs.current[index]?.focus();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        setIndex((current) => (current - 1 + entries.length) % entries.length);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        setIndex((current) => (current + 1) % entries.length);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [entries.length, index, lightboxOpen]);

  return (
    <div className={styles.carousel}>
      <div className={styles.headerRow}>
        <p className={styles.releaseLine}>
          First light: Roman Space Telescope · Released <time dateTime={entry.releasedOn}>{formatYmd(entry.releasedOn)}</time>
        </p>
        <FirstLightChip />
      </div>

      <div className={styles.stage} data-slide-id={entry.id} data-media-state={imageFailed ? "fallback" : entry.media.kind}>
        {entry.media.kind === "image" && !imageFailed ? (
          <div className={styles.imageStage}>
            <Image
              key={entry.media.src}
              src={entry.media.src}
              alt={entry.alt}
              width={entry.media.width ?? 1600}
              height={entry.media.height ?? 1000}
              unoptimized={unoptimized}
              className={styles.mainImage}
              onError={() => markFailed(entry.id)}
            />
            <button
              type="button"
              className={styles.expandButton}
              onClick={() => setLightboxOpen(true)}
            >
              Inspect image
            </button>
          </div>
        ) : (
          <div className={styles.textCard}>
            <p className={styles.textCardKind}>
              <DeepSpaceGlyph name="telescope" />
              <span>
                {entry.media.kind === "video"
                  ? "Coronagraph demonstration video"
                  : "Press image unavailable · text card"}
              </span>
            </p>
            <p className={styles.textCardTitle}>{entry.title}</p>
            <p className={styles.textCardSummary}>{entry.summary}</p>
            <p className={styles.textCardCredit}>Credit: {entry.credit}</p>
            <a className={styles.articleLink} href={entry.media.kind === "video" ? entry.media.pageUrl : entry.articleUrl}>
              {entry.media.kind === "video" ? "Watch coronagraph sequence on NASA" : "Read NASA's article"}{" "}
              <span aria-hidden="true">↗</span>
            </a>
          </div>
        )}
      </div>

      <div className={styles.thumbStrip} role="tablist" aria-label="Spotlight releases">
        {entries.map((item, pos) => {
          const selected = pos === index;
          const itemFailed = Boolean(failedIds[item.id]);
          return (
            <button
              key={item.id}
              ref={(el) => { thumbRefs.current[pos] = el; }}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-label={item.title}
              tabIndex={selected ? 0 : -1}
              className={selected ? `${styles.thumbButton} ${styles.thumbSelected}` : styles.thumbButton}
              onClick={() => setIndex(pos)}
              onKeyDown={onThumbKeyDown}
            >
              {item.media.kind === "image" && !itemFailed ? (
                <Image
                  src={item.media.src}
                  alt=""
                  width={120}
                  height={80}
                  unoptimized={unoptimized}
                  className={styles.thumbImage}
                  onError={() => markFailed(item.id)}
                />
              ) : (
                <span className={styles.thumbText}>
                  <DeepSpaceGlyph name="telescope" />
                  <span>{item.media.kind === "video" ? "Video" : pos + 1}</span>
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className={styles.copy}>
        <div className={styles.copyHeader}>
          <h3 className={styles.slideTitle}>{entry.title}</h3>
          <p className={styles.missionLine}>
            {entry.mission} · <time dateTime={entry.releasedOn}>{formatYmd(entry.releasedOn)}</time>
          </p>
        </div>
        <p className={styles.summary}>{entry.summary}</p>
        <p className={styles.credit}>Credit: {entry.credit}</p>
        <div className={styles.links}>
          <a className={styles.articleLink} href={entry.articleUrl}>
            Read NASA&apos;s article <span aria-hidden="true">↗</span>
          </a>
          {entry.apodDate && (
            <Link className={styles.apodLink} href={`/panels/apod?apod=${entry.apodDate}`}>
              Featured on APOD {formatYmd(entry.apodDate)} <span aria-hidden="true">›</span>
            </Link>
          )}
        </div>
      </div>

      <p className={styles.footer}>
        Spotlight curated by Space Junk · Updated <time dateTime={updatedOn}>{formatYmd(updatedOn)}</time>
      </p>

      {lightboxOpen && entry.media.kind === "image" && !imageFailed && (
        <div className={styles.lightboxBackdrop} role="dialog" aria-modal="true" aria-label={entry.title}>
          <div className={styles.lightboxContent}>
            <div className={styles.lightboxTop}>
              <p className={styles.lightboxTitle}>{entry.title}</p>
              <button
                ref={closeButtonRef}
                type="button"
                className={styles.closeButton}
                onClick={() => {
                  setLightboxOpen(false);
                  thumbRefs.current[index]?.focus();
                }}
              >
                Close (Esc)
              </button>
            </div>
            <div className={styles.lightboxStage}>
              <Image
                src={entry.media.src}
                alt={entry.alt}
                width={entry.media.width ?? 1920}
                height={entry.media.height ?? 1200}
                unoptimized={unoptimized}
                className={styles.lightboxImage}
                onError={() => {
                  markFailed(entry.id);
                  setLightboxOpen(false);
                }}
              />
            </div>
            <p className={styles.credit}>Credit: {entry.credit}</p>
          </div>
        </div>
      )}
    </div>
  );
}
