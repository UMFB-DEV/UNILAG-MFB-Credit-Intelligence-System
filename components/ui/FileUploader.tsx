"use client";

import { useState, type DragEvent } from "react";

interface FileUploaderProps {
  fileName?: string | null;
  onFile: (file: File | null) => void;
  busy?: boolean;
}

export function FileUploader({ fileName, onFile, busy = false }: FileUploaderProps) {
  const [dragOver, setDragOver] = useState(false);

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragOver(false);
    if (busy) {
      return;
    }
    const file = event.dataTransfer.files?.[0];
    if (file) {
      onFile(file);
    }
  }

  return (
    <div className="uploader-field">
      <label
        className={`file-uploader${dragOver ? " drag-over" : ""}${busy ? " busy" : ""}`}
        onDragOver={(event) => {
          event.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
      >
        <input
          type="file"
          accept=".csv,.xlsx,.xls"
          className="sr-only"
          disabled={busy}
          onChange={(event) => {
            const file = event.target.files?.[0] ?? null;
            if (file) {
              onFile(file);
            }
            event.target.value = "";
          }}
        />
        <span className="uploader-icon" aria-hidden="true">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
            <path
              d="M12 16V5m0 0L7.5 9.5M12 5l4.5 4.5M5 15.5v1.75A1.75 1.75 0 0 0 6.75 19h10.5A1.75 1.75 0 0 0 19 17.25V15.5"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
        <span className="uploader-text">
          <span className="uploader-title">Drag and drop file here</span>
          <span className="uploader-hint">CSV, XLSX or XLS • one statement file</span>
        </span>
        <span className="btn btn-secondary uploader-browse">Browse files</span>
      </label>
      {fileName ? (
        <div className="file-chip">
          <span className="file-chip-name" title={fileName}>
            {fileName}
          </span>
          <button
            type="button"
            className="file-remove"
            onClick={() => onFile(null)}
            aria-label="Remove selected file"
            disabled={busy}
          >
            ✕
          </button>
        </div>
      ) : null}
    </div>
  );
}
