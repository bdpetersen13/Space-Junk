import { parse, type DefaultTreeAdapterTypes } from "parse5";
import type { PanelError } from "@/lib/panel-result";
import { catalogId, celestrakEpoch, decimal } from "./csv";

type Node = DefaultTreeAdapterTypes.Node;
type Element = DefaultTreeAdapterTypes.Element;

export type SocratesObject = { id: number; name: string; status: string | null };
export type SocratesPair = {
  primary: SocratesObject;
  secondary: SocratesObject;
  tca: number;
  rangeKm: number;
  relativeSpeedKmS: number;
  maxProbability: number;
  dilutionKm: number;
};
export type SocratesRun = {
  metadata: {
    dataAt: number;
    startAt: number;
    endAt: number;
    thresholdKm: number;
    primaries: number;
    secondaries: number;
    conjunctions: number;
  };
  pairs: SocratesPair[];
  excluded: number;
};

const headerLabels = ["tca", "range", "relative speed", "max prob"];
const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const metadataPattern = /Data current as of ([^,]+? UTC)\s+Computation Interval:\s*Start\s*=\s*([^,]+? UTC)\s*,?\s*Stop\s*=\s*([^,]+? UTC)\s+Computation Threshold:\s*([\d.]+)\s*km\s+Considering:\s*([,\d]+)\s+Primaries\s*,\s*([,\d]+)\s+Secondaries\s*\(([,\d]+)\s+Conjunctions?\)/i;

function schema(detail: string): PanelError {
  return { status: "error", kind: "schema", detail: `CelesTrak SOCRATES returned ${detail}.` };
}

function descendants(node: Node, tag: string, stopTag?: string): Element[] {
  if (!("childNodes" in node)) return [];
  return node.childNodes.flatMap((child) => {
    if ("tagName" in child && child.tagName === tag) return [child];
    return "tagName" in child && child.tagName === stopTag ? [] : descendants(child, tag, stopTag);
  });
}

function text(node: Node): string {
  if ("value" in node) return node.value;
  if ("tagName" in node && ["script", "style"].includes(node.tagName)) return "";
  return "childNodes" in node ? node.childNodes.map(text).join(" ").replace(/\s+/g, " ").trim() : "";
}

function metadataDate(value: string) {
  const match = /^(\d{4}) ([a-z]{3}) (\d{1,2}) (\d\d:\d\d:\d\d) UTC$/i.exec(value);
  if (!match) return NaN;
  const [, year, mon, day, time] = match;
  const month = monthNames.findIndex((name) => name.toLowerCase() === mon.toLowerCase()) + 1;
  if (!month) return NaN;
  const epoch = celestrakEpoch(`${year}-${String(month).padStart(2, "0")}-${day.padStart(2, "0")}T${time}Z`);
  return epoch === null ? NaN : Date.parse(epoch);
}

function parseMetadata(document: Node): SocratesRun["metadata"] | null {
  const match = metadataPattern.exec(text(document));
  if (!match) return null;
  const [, dataTime, start, end, threshold, primaryCount, secondaryCount, conjunctionCount] = match;
  const dataAt = metadataDate(dataTime);
  const startAt = metadataDate(start);
  const endAt = metadataDate(end);
  const thresholdKm = decimal(threshold);
  const [primaries, secondaries, conjunctions] = [primaryCount, secondaryCount, conjunctionCount].map((count) => Number(count.replaceAll(",", "")));
  if (![dataAt, startAt, endAt, thresholdKm].every(Number.isFinite) || endAt < startAt ||
      ![primaries, secondaries, conjunctions].every(Number.isSafeInteger)) return null;
  return { dataAt, startAt, endAt, thresholdKm, primaries, secondaries, conjunctions };
}

function readObject(idCell: string, nameCell: string): SocratesObject | null {
  const id = catalogId(idCell);
  const marker = /\s*\[([^\]]+)\]$/.exec(nameCell);
  const name = (marker ? nameCell.slice(0, marker.index) : nameCell).trim();
  return id && name ? { id, name, status: marker?.[1] ?? null } : null;
}

function readPair(cells: string[]): SocratesPair | null {
  const primary = readObject(cells[1], cells[2]);
  const secondary = readObject(cells[8], cells[9]);
  const epoch = celestrakEpoch(cells[4].replace(" ", "T"));
  const [rangeKm, relativeSpeedKmS, maxProbability, dilutionKm] = [cells[5], cells[6], cells[11], cells[12]].map(decimal);
  if (!primary || !secondary || !epoch || ![rangeKm, relativeSpeedKmS, maxProbability, dilutionKm].every((value) => Number.isFinite(value) && value >= 0) ||
      maxProbability > 1) return null;
  return { primary, secondary, tca: Date.parse(epoch), rangeKm, relativeSpeedKmS, maxProbability, dilutionKm };
}

export function parseSocrates(input: string): { status: "ready"; data: SocratesRun } | PanelError {
  const document = parse(input);
  const table = descendants(document, "table").find((candidate) => {
    const labels = descendants(candidate, "th", "table").map((cell) => text(cell).toLowerCase());
    return headerLabels.every((label) => labels.some((cell) => cell.includes(label)));
  });
  if (!table) return schema("unexpected conjunction table headers");

  const metadata = parseMetadata(document);
  if (!metadata) return schema("unexpected run metadata");

  const cells = descendants(table, "td", "table").map(text);
  const pairColumns = 13;
  if (cells.length % pairColumns !== 0) return schema("incomplete conjunction rows");
  const pairs: SocratesPair[] = [];
  let excluded = 0;
  for (let offset = 0; offset < cells.length; offset += pairColumns) {
    const pair = readPair(cells.slice(offset, offset + pairColumns));
    if (!pair) return schema("an invalid conjunction row");
    if (pair.relativeSpeedKmS < 0.5) excluded++;
    else pairs.push(pair);
  }
  pairs.sort((left, right) => left.rangeKm - right.rangeKm);
  return { status: "ready", data: { metadata, pairs, excluded } };
}
