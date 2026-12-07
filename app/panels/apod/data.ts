import "server-only";
import { parseFragment, type DefaultTreeAdapterTypes } from "parse5";
import type { PanelError, PanelResult } from "@/lib/panel-result";
import { fetchJson } from "@/lib/server/fetch-json";
import { isApodDate } from "./dates";

const apodEndpoint = "https://science.nasa.gov/wp-json/wp/v2/apod-basic";
export const apodCacheTag = "nasa-apod";

type ApodMedia =
  | { kind: "image"; src: string; alt: string }
  | { kind: "video"; src: string; poster?: string }
  | { kind: "embed"; src: string }
  | { kind: "unavailable"; mediaType: "image" | "video" };

type ApodArticle = {
  date: string;
  title: string;
  explanation: string;
  articleUrl: string;
  media: ApodMedia;
};

const schemaError: PanelError = {
  status: "error",
  kind: "schema",
  detail: "NASA APOD returned an unexpected article format.",
};

type HtmlElement = DefaultTreeAdapterTypes.Element;
type HtmlParent = DefaultTreeAdapterTypes.ParentNode;
type HtmlChild = DefaultTreeAdapterTypes.ChildNode;

function htmlText(node: HtmlChild): string {
  if ("value" in node) return node.value;
  if (!("tagName" in node) || node.tagName === "script" || node.tagName === "style") {
    return "";
  }
  if (node.tagName === "br") return "\n";

  const content = node.childNodes.map(htmlText).join("");
  return node.tagName === "p" ? `\n${content}\n` : content;
}

function plainText(value: unknown): string {
  return typeof value === "string"
    ? parseFragment(value).childNodes.map(htmlText).join("").trim()
    : "";
}

function parseUrl(value: string): URL | undefined {
  try {
    return new URL(value);
  } catch {
    return undefined;
  }
}

function httpsUrl(value: unknown): URL | undefined {
  if (typeof value !== "string") return;
  const url = parseUrl(value.startsWith("//") ? `https:${value}` : value);
  if (url?.protocol === "https:" && !url.username && !url.password) return url;
}

function htmlElements(node: HtmlParent): HtmlElement[] {
  return node.childNodes.flatMap((child) =>
    "tagName" in child ? [child, ...htmlElements(child)] : [],
  );
}

function elementSrc(element: HtmlElement) {
  return httpsUrl(element.attrs.find(({ name }) => name === "src")?.value);
}

function isSupportedEmbed(url: URL) {
  if (["www.youtube.com", "youtube.com", "www.youtube-nocookie.com"].includes(url.hostname)) {
    return url.pathname.startsWith("/embed/");
  }
  return url.hostname === "player.vimeo.com" && url.pathname.startsWith("/video/");
}

function videoMedia(html: unknown, poster?: string): ApodMedia {
  // APOD Basic's url and permalink point to the article, including on video days.
  // NASA supplies the player markup in basic_html. Extract only playable URLs.
  const elements = typeof html === "string" ? htmlElements(parseFragment(html)) : [];
  for (const element of elements) {
    const src = elementSrc(element);

    if (element.tagName === "iframe" && src && isSupportedEmbed(src)) {
      return { kind: "embed", src: src.href };
    }

    if (element.tagName === "video") {
      const videoUrl = src ?? htmlElements(element)
        .filter(({ tagName }) => tagName === "source")
        .map(elementSrc)
        .find(Boolean);
      if (videoUrl) return { kind: "video", src: videoUrl.href, poster };
    }
  }
  return { kind: "unavailable", mediaType: "video" };
}

export async function getApod(selectedDate?: string): Promise<PanelResult<ApodArticle>> {
  // The current APOD Basic endpoint is public. APOD_API_URL lets the browser
  // tests point this same server-side request at a local fixture.
  const endpoint = parseUrl(process.env.APOD_API_URL ?? apodEndpoint);
  if (!endpoint) {
    return { status: "error", kind: "request", detail: "The NASA APOD endpoint is invalid." };
  }
  endpoint.searchParams.set("per_page", "1");
  if (selectedDate) {
    const dateCode = selectedDate.slice(2).replaceAll("-", "");
    endpoint.searchParams.set("date_from", dateCode);
    endpoint.searchParams.set("date_to", dateCode);
  }

  const result = await fetchJson(endpoint, {
    source: "NASA APOD",
    revalidate: 3600,
    tag: apodCacheTag,
  });
  if (result.status === "error") return result;
  if (!Array.isArray(result.data)) return schemaError;
  if (result.data.length === 0) return { status: "empty" };

  const item: unknown = result.data[0];
  if (typeof item !== "object" || item === null || Array.isArray(item)) return schemaError;

  const { date, title, explanation, media_type, hdurl, alt, basic_html, permalink, url } =
    item as Record<string, unknown>;
  const articleTitle = plainText(title);
  const articleUrl = httpsUrl(permalink) ?? httpsUrl(url);
  if (
    !isApodDate(date) ||
    (selectedDate !== undefined && date !== selectedDate) ||
    !articleTitle ||
    !articleUrl ||
    (media_type !== "image" && media_type !== "video" && media_type !== "iframe")
  ) {
    return schemaError;
  }

  const image = httpsUrl(hdurl)?.href;
  const media: ApodMedia = media_type !== "image"
    ? videoMedia(basic_html, image)
    : image
      ? { kind: "image", src: image, alt: plainText(alt) || articleTitle }
      : { kind: "unavailable", mediaType: "image" };

  return {
    status: "ready",
    data: {
      date,
      title: articleTitle,
      explanation: plainText(explanation).replace(/^Explanation:\s*/i, ""),
      articleUrl: articleUrl.href,
      media,
    },
  };
}
