// Handles quoted names with commas, doubled quotes and CRLF records.
export function readCsv(input: string) {
  const records: string[][] = [];
  let record: string[] = [];
  let field = "";
  let state: "field" | "quoted" | "closed" = "field";
  const csv = input.replace(/^\uFEFF/, "");

  function finishRecord() {
    record.push(field);
    if (record.length > 1 || record[0] !== "") records.push(record);
    record = [];
    field = "";
  }

  for (let index = 0; index < csv.length; index++) {
    const character = csv[index];
    if (state === "quoted") {
      if (character !== '"') field += character;
      else if (csv[index + 1] === '"') { field += '"'; index++; }
      else state = "closed";
      continue;
    }
    if (character === "\n" || character === "\r") {
      if (character === "\r" && csv[index + 1] === "\n") index++;
      finishRecord();
    } else if (character === ",") {
      record.push(field);
      field = "";
    } else if (state === "closed") return null;
    else if (character === '"') {
      if (field !== "") return null;
      state = "quoted";
      continue;
    } else field += character;
    state = "field";
  }

  if (state === "quoted") return null;
  finishRecord();
  return records;
}

export function decimal(value: string | undefined) {
  if (!value || !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value.trim())) return NaN;
  const number = Number(value);
  return Number.isFinite(number) ? number : NaN;
}

export function catalogId(value: string | undefined) {
  return value && /^\d{1,9}$/.test(value) && Number(value) > 0 ? Number(value) : null;
}

export function celestrakEpoch(value: string | undefined) {
  if (!value || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z?$/.test(value)) return null;
  const utc = value.endsWith("Z") ? value : `${value}Z`;
  const timestamp = Date.parse(utc);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 19) === utc.slice(0, 19) ? utc : null;
}
