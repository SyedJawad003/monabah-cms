"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { parseProductsCsv, type CsvProductRow } from "@/lib/products-csv";

const template = [
  "Name,SKU,Slug,Category,Description,Regular price,Stock,Status,Images",
  '"Everyday Tote",NEW-TOTE-001,everyday-tote,Bags,"A versatile everyday tote.",2499.00,10,publish,/products/mb-1.webp',
].join("\r\n");

type ImportResponse = {
  error?: string;
  issues?: { lineNumber: number; message: string }[];
  created?: number;
  updated?: number;
};

export default function ProductImporter() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [rows, setRows] = useState<CsvProductRow[]>([]);
  const [error, setError] = useState("");
  const [issues, setIssues] = useState<ImportResponse["issues"]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function selectFile(selected: File | undefined) {
    setError("");
    setIssues([]);
    setMessage("");
    setFile(null);
    setRows([]);
    if (!selected) return;

    try {
      if (selected.size > 5 * 1024 * 1024) throw new Error("Choose a CSV file smaller than 5 MB.");
      const parsed = parseProductsCsv(await selected.text());
      setFile(selected);
      setRows(parsed);
    } catch (parseError) {
      setError(parseError instanceof Error ? parseError.message : "Could not read this CSV file.");
    }
  }

  function downloadTemplate() {
    const url = URL.createObjectURL(new Blob([template], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "monabah-products-template.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function importProducts() {
    if (!file) return;
    setBusy(true);
    setError("");
    setIssues([]);
    setMessage("");
    try {
      const formData = new FormData();
      formData.set("file", file);
      const response = await fetch("/api/products/import", { method: "POST", body: formData });
      const result = await response.json() as ImportResponse;
      if (!response.ok) {
        setIssues(result.issues ?? []);
        throw new Error(result.error ?? "Could not import these products.");
      }
      setMessage(`Import complete: ${result.created ?? 0} created, ${result.updated ?? 0} updated.`);
      setFile(null);
      setRows([]);
      if (inputRef.current) inputRef.current.value = "";
      router.refresh();
    } catch (importError) {
      setError(importError instanceof Error ? importError.message : "Could not import these products.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel product-import-panel" aria-labelledby="product-import-heading">
      <div>
        <p className="eyebrow">Catalog tools</p>
        <h2 id="product-import-heading">Import products from CSV</h2>
        <p className="product-import-help">
          WooCommerce-style columns are supported. Existing products with the same SKU are updated; new SKUs are added.
          Images must use a CMS product path or an existing Vercel Blob URL.
        </p>
      </div>
      <div className="product-import-actions">
        <label className="button button--outline product-import-file">
          Choose CSV
          <input
            ref={inputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={(event) => {
              const selected = event.target.files?.[0];
              event.target.value = "";
              void selectFile(selected);
            }}
            aria-label="Choose products CSV file"
          />
        </label>
        <button className="button button--outline" type="button" onClick={downloadTemplate}>Download template</button>
        <button className="button button--dark" type="button" onClick={() => void importProducts()} disabled={!file || busy}>
          {busy ? "Importing..." : `Import ${rows.length || ""} products`}
        </button>
      </div>
      {file && (
        <p className="product-import-summary" role="status">
          {file.name} · {rows.length} products ready. Prices in “Regular price” are in PKR; the first image is used.
        </p>
      )}
      {error && <p className="form-error" role="alert">{error}</p>}
      {issues && issues.length > 0 && (
        <ul className="product-import-issues" aria-label="CSV validation errors">
          {issues.map((issue) => <li key={`${issue.lineNumber}-${issue.message}`}>Row {issue.lineNumber}: {issue.message}</li>)}
        </ul>
      )}
      {message && <p className="form-success" role="status">{message}</p>}
      {rows.length > 0 && (
        <div className="product-import-preview">
          <strong>Preview</strong>
          <ul>
            {rows.slice(0, 3).map((row) => (
              <li key={row.lineNumber}>Row {row.lineNumber}: {row.values.name || "(unnamed)"} · {row.values.sku || "(no SKU)"}</li>
            ))}
          </ul>
          {rows.length > 3 && <small>and {rows.length - 3} more…</small>}
        </div>
      )}
    </section>
  );
}
