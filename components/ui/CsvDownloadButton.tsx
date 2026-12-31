"use client";

import { downloadTextFile, toCsv, type CsvValue } from "@/lib/csv";

interface CsvDownloadButtonProps {
  label: string;
  filename: string;
  headers: string[];
  rows: CsvValue[][];
  className?: string;
}

export function CsvDownloadButton({
  label,
  filename,
  headers,
  rows,
  className = "btn btn-secondary",
}: CsvDownloadButtonProps) {
  return (
    <button
      type="button"
      className={className}
      onClick={() => downloadTextFile(filename, toCsv(headers, rows))}
    >
      <span aria-hidden="true">⤓</span> {label}
    </button>
  );
}
