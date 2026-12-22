"use client";

import Image from "next/image";
import { useId, useRef, useState, type KeyboardEvent } from "react";
import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import type { SolarImage } from "./data";
import styles from "./imagery.module.css";

type LoadState = "loading" | "ready" | "error";

export function SolarImagery({
  frame, images, view,
}: {
  frame: { id: string; title: string; expandedHref: string };
  images: SolarImage[];
  view?: PanelView;
}) {
  const id = useId();
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);
  const [active, setActive] = useState({
    index: 0, attempt: 0, src: images[0].src, status: "loading" as LoadState,
  });
  const { index, attempt } = active;
  const current = images[index];
  const status = current.src === active.src ? active.status : "loading";
  const src = attempt && current.src === active.src ? `${current.src}&retry=${attempt}` : current.src;

  function select(next: number) {
    if (next !== index) setActive({ index: next, attempt: 0, src: images[next].src, status: "loading" });
  }

  function navigate(event: KeyboardEvent<HTMLButtonElement>) {
    let next: number;
    switch (event.key) {
      case "ArrowLeft": next = (index - 1 + images.length) % images.length; break;
      case "ArrowRight": next = (index + 1) % images.length; break;
      case "Home": next = 0; break;
      case "End": next = images.length - 1; break;
      default: return;
    }
    event.preventDefault();
    select(next);
    tabs.current[next]?.focus();
  }

  function record(nextStatus: LoadState) {
    setActive((previous) => previous.index === index && previous.attempt === attempt
      ? { ...previous, src: current.src, status: nextStatus }
      : previous);
  }

  return (
    <PanelFrame {...frame} state={status} view={view}>
      <div className={styles.content}>
        <div className={styles.tabs} role="tablist" aria-label="Solar image instrument">
          {images.map((image, position) => (
            <button
              key={image.id}
              id={`${id}-tab-${image.id}`}
              ref={(element) => { tabs.current[position] = element; }}
              role="tab"
              type="button"
              aria-selected={index === position}
              aria-controls={`${id}-panel-${image.id}`}
              tabIndex={index === position ? 0 : -1}
              onClick={() => select(position)}
              onKeyDown={navigate}
            >
              {image.title}
            </button>
          ))}
        </div>
        {images.map((image, position) => (
          <div
            key={image.id}
            id={`${id}-panel-${image.id}`}
            role="tabpanel"
            aria-labelledby={`${id}-tab-${image.id}`}
            tabIndex={0}
            hidden={index !== position}
          >
            {index === position && (
              <figure className={styles.figure}>
                <div className={styles.media}>
                  {status === "error" ? (
                    <div className={styles.unavailable}>
                      <Image src="/assets/sun-icons/image-unavailable.png" width={200} height={200} alt="" unoptimized />
                      <p role="status">{image.provider} image unavailable</p>
                      <a href={image.src} onClick={(event) => {
                        event.preventDefault();
                        setActive({ index, attempt: attempt + 1, src: current.src, status: "loading" });
                        tabs.current[index]?.focus();
                      }}>Retry image</a>
                    </div>
                  ) : (
                    <Image
                      key={src}
                      src={src}
                      width={1024}
                      height={1024}
                      unoptimized
                      loading="eager"
                      alt={image.alt}
                      onLoad={() => record("ready")}
                      onError={() => record("error")}
                    />
                  )}
                  {status === "loading" && <p className={styles.loadingImage} role="status">Loading solar image…</p>}
                </div>
                <figcaption className={styles.caption}>
                  {status === "ready" && <p className={styles.metadata}>Latest available image</p>}
                  <p>{image.description}</p>
                  <p className={styles.metadata}>{image.credit}</p>
                </figcaption>
              </figure>
            )}
          </div>
        ))}
      </div>
    </PanelFrame>
  );
}
