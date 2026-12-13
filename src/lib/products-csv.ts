export type CsvProductRow = {
  lineNumber: number;
  values: Record<string, string>;
};

const columnAliases: Record<string, string> = {
  name: "name",
  productname: "name",
  sku: "sku",
  slug: "slug",
  category: "category",
  categories: "category",
  description: "description",
  shortdescription: "description",
  longdescription: "description",
  regularprice: "regularPrice",
  price: "regularPrice",
  stock: "stock",
  stockquantity: "stock",
  status: "status",
  published: "status",
  image: "image",
  imageurl: "image",
  images: "image",
};

const requiredColumns = ["name", "sku", "category", "regularPrice", "stock", "image"];

function parseRecords(source: string) {
  const records: { lineNumber: number; values: string[] }[] = [];
  let record: string[] = [];
  let field = "";
  let quoted = false;
  let closedQuote = false;
  let lineNumber = 1;
  let recordLine = 1;

  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];

    if (quoted) {
      if (character === '"') {
        if (source[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          quoted = false;
          closedQuote = true;
        }
      } else {
        field += character;
        if (character === "\n") lineNumber += 1;
        if (character === "\r" && source[index + 1] !== "\n") lineNumber += 1;
      }
      continue;
    }

    if (closedQuote && character !== "," && character !== "\r" && character !== "\n" && !/\s/.test(character)) {
      throw new Error(`Unexpected character after a quoted value on line ${lineNumber}.`);
    }
    if (closedQuote && /\s/.test(character) && character !== "\r" && character !== "\n") continue;

    if (character === '"') {
      if (field.length > 0) throw new Error(`Unexpected quote on line ${lineNumber}.`);
      quoted = true;
    } else if (character === ",") {
      record.push(field);
      field = "";
      closedQuote = false;
    } else if (character === "\r" || character === "\n") {
      record.push(field);
      if (record.some((value) => value.trim() !== "")) records.push({ lineNumber: recordLine, values: record });
      record = [];
      field = "";
      closedQuote = false;
      if (character === "\r" && source[index + 1] === "\n") index += 1;
      lineNumber += 1;
      recordLine = lineNumber;
    } else {
      field += character;
    }
  }

  if (quoted) throw new Error(`Unclosed quoted value starting on line ${recordLine}.`);
  record.push(field);
  if (record.some((value) => value.trim() !== "")) records.push({ lineNumber: recordLine, values: record });
  return records;
}

export function parseProductsCsv(source: string): CsvProductRow[] {
  const records = parseRecords(source.replace(/^\uFEFF/, ""));
  if (records.length < 2) throw new Error("The CSV must include a header row and at least one product.");

  const headers = records[0].values.map((header) => {
    const key = header.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
    return columnAliases[key] ?? "";
  });
  const seenColumns = new Set<string>();
  for (const header of headers) {
    if (!header) continue;
    if (seenColumns.has(header)) throw new Error(`The CSV contains more than one column for "${header}".`);
    seenColumns.add(header);
  }
  const missingColumns = requiredColumns.filter((column) => !seenColumns.has(column));
  if (missingColumns.length) {
    throw new Error(`Missing required CSV columns: ${missingColumns.join(", ")}.`);
  }

  const rows = records.slice(1).map(({ lineNumber, values }) => {
    if (values.length > headers.length && values.slice(headers.length).some((value) => value.trim() !== "")) {
      throw new Error(`Too many columns on line ${lineNumber}. Check that values containing commas are quoted.`);
    }
    const rowValues: Record<string, string> = {};
    headers.forEach((header, index) => {
      if (header) rowValues[header] = values[index] ?? "";
    });
    return { lineNumber, values: rowValues };
  });

  if (rows.length > 500) throw new Error("Import up to 500 products per CSV file.");
  return rows;
}
