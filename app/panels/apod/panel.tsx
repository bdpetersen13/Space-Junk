import Image from "next/image";
import type { ReactNode } from "react";
import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { PanelState } from "@/components/dashboard/panel-state";
import { RetryButton } from "@/components/dashboard/retry-button.client";
import { retryApod } from "./actions";
import { getApod } from "./data";
import { ApodNavigation } from "./navigation.client";

type ApodState = "loading" | "empty" | "error" | "ready";

function ApodFrame({ state, children, navigation, view }: {
  state: ApodState;
  children: ReactNode;
  navigation?: ReactNode;
  view?: PanelView;
}) {
  return (
    <PanelFrame
      id="apod"
      title="APOD"
      label="Astronomy Picture of the Day"
      state={state}
      view={view}
      expandedHref="/panels/apod"
    >
      <div className="apod-body">
        {children}
        {navigation}
      </div>
    </PanelFrame>
  );
}

export function ApodLoading({ view }: { view?: PanelView }) {
  return (
    <ApodFrame state="loading" view={view}>
      <div className="apod-content">
        <div className="apod-media skeleton" aria-hidden="true" />
        <div className="apod-copy apod-skeleton" role="status">
          <span className="sr-only">Loading Astronomy Picture of the Day</span>
          <span className="skeleton" aria-hidden="true" />
          <span className="skeleton" aria-hidden="true" />
          <span className="skeleton" aria-hidden="true" />
          <span className="skeleton" aria-hidden="true" />
        </div>
      </div>
    </ApodFrame>
  );
}

export async function ApodPanel({ selectedDate, today, view = "dashboard" }: {
  selectedDate?: string;
  today: string;
  view?: PanelView;
}) {
  const result = await getApod(selectedDate);
  const ArticleHeading = view === "expanded" ? "h2" : "h3";
  const navigation = (
    <ApodNavigation
      date={selectedDate ?? (result.status === "ready" ? result.data.date : today)}
      today={today}
    />
  );

  if (result.status === "empty") {
    return (
      <ApodFrame state="empty" navigation={navigation} view={view}>
        <PanelState
          state="empty"
          headingLevel={view === "expanded" ? 2 : 3}
          title="No picture of the day"
          detail={selectedDate ? `NASA APOD has no article for ${selectedDate}.` : "NASA APOD has no article available right now."}
        />
      </ApodFrame>
    );
  }

  if (result.status === "error") {
    return (
      <ApodFrame state="error" navigation={navigation} view={view}>
        <PanelState
          state="error"
          headingLevel={view === "expanded" ? 2 : 3}
          title={result.kind === "rate_limit" ? "APOD data paused" : "APOD unavailable"}
          error={result}
        >
          <form action={retryApod}>
            <RetryButton />
          </form>
        </PanelState>
      </ApodFrame>
    );
  }

  const { title, date, explanation, articleUrl, media } = result.data;
  return (
    <ApodFrame state="ready" navigation={navigation} view={view}>
      <div className="apod-content" key={date}>
        <div className="apod-media">
          {media.kind === "image" && (
            <Image
              src={media.src}
              alt={media.alt}
              fill
              unoptimized
              loading="eager"
            />
          )}
          {media.kind === "video" && (
            <video
              aria-label={title}
              src={media.src}
              poster={media.poster}
              controls
              playsInline
              preload="none"
            />
          )}
          {media.kind === "embed" && (
            <iframe
              src={media.src}
              title={title}
              allow="encrypted-media; picture-in-picture"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
              sandbox="allow-scripts allow-same-origin allow-presentation"
            />
          )}
          {media.kind === "unavailable" && (
            <p className="apod-media-note">
              {media.mediaType === "video" ? "Video available on NASA" : "No image supplied"}
            </p>
          )}
        </div>
        <div className="apod-copy">
          <time dateTime={date}>{date}</time>
          <ArticleHeading className="apod-article-title">{title}</ArticleHeading>
          {explanation && (
            <div className="apod-explanation" tabIndex={view === "expanded" ? undefined : 0} role="region" aria-label="APOD explanation">
              <p>{explanation}</p>
            </div>
          )}
          <a className="apod-source" href={articleUrl}>Open on NASA <span aria-hidden="true">↗</span></a>
        </div>
      </div>
    </ApodFrame>
  );
}
