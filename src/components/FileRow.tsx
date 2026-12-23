"use client";

import { useEffect, useRef, useState } from "react";
import type { FileItem } from "@/lib/types";
import { formatBytes, formatDate, getFileName } from "@/lib/format";
import { FileIcon } from "./Icons";

export interface FileActions {
  onPreview: (file: FileItem) => void;
  onViewRaw: (key: string) => void;
  onDownload: (key: string) => void;
  onRename: (key: string, newName: string) => Promise<boolean>;
  onDelete: (key: string) => void;
}

const btn =
  "px-3 py-1.5 text-xs rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200";

export default function FileRow({
  file,
  showFullPath,
  actions,
}: {
  file: FileItem;
  showFullPath: boolean;
  actions: FileActions;
}) {
  const fileName = getFileName(file.key);
  const name = showFullPath ? `/${file.key}` : fileName;

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(fileName);
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!editing || !inputRef.current) return;
    const input = inputRef.current;
    input.focus();
    const dot = fileName.lastIndexOf(".");
    input.setSelectionRange(0, dot > 0 ? dot : fileName.length);
  }, [editing, fileName]);

  function startEdit() {
    setDraft(fileName);
    setEditing(true);
  }

  function cancelEdit() {
    setEditing(false);
    setDraft(fileName);
  }

  async function submitRename() {
    const trimmed = draft.trim();
    if (!trimmed || trimmed === fileName) {
      cancelEdit();
      return;
    }
    setSaving(true);
    const ok = await actions.onRename(file.key, trimmed);
    setSaving(false);
    if (ok) setEditing(false);
  }

  return (
    <div className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-zinc-900/60 transition-colors">
      {editing ? (
        <form
          className="flex items-center gap-2 min-w-0 flex-1"
          onSubmit={(e) => {
            e.preventDefault();
            void submitRename();
          }}
        >
          <FileIcon />
          <input
            ref={inputRef}
            type="text"
            value={draft}
            disabled={saving}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") cancelEdit();
            }}
            aria-label="New filename"
            className="flex-1 min-w-0 px-2.5 py-1 text-sm font-mono rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-100 focus:outline-none focus:border-emerald-500"
          />
          <button
            type="submit"
            disabled={saving}
            className="px-3 py-1.5 text-xs rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-medium shrink-0"
          >
            {saving ? "Saving..." : "Save"}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={cancelEdit}
            className={`${btn} shrink-0`}
          >
            Cancel
          </button>
        </form>
      ) : (
        <>
          <button
            onClick={() => actions.onPreview(file)}
            className="flex items-center gap-3 min-w-0 flex-1 text-left group"
          >
            <FileIcon />
            <div className="min-w-0">
              <p className="text-sm font-mono text-zinc-100 group-hover:text-emerald-400 truncate transition-colors">
                {name}
              </p>
              <p className="text-xs text-zinc-500">
                {formatBytes(file.size)}
                {file.lastModified ? ` · ${formatDate(file.lastModified)}` : ""}
              </p>
            </div>
          </button>
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button onClick={() => actions.onPreview(file)} className={btn}>
              Preview
            </button>
            <button onClick={startEdit} className={btn}>
              Rename
            </button>
            <button onClick={() => actions.onViewRaw(file.key)} className={btn}>
              Raw
            </button>
            <button onClick={() => actions.onDownload(file.key)} className={btn}>
              Download
            </button>
            <button
              onClick={() => actions.onDelete(file.key)}
              className="px-3 py-1.5 text-xs rounded-lg bg-red-950/70 text-red-400 hover:bg-red-900"
            >
              Delete
            </button>
          </div>
        </>
      )}
    </div>
  );
}

