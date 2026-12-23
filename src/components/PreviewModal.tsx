"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import { highlightLines, isJavaFile, type TokenType } from "@/lib/highlight";
import type { PreviewState } from "@/lib/types";

const TOKEN_CLASSES: Record<TokenType, string> = {
  plain: "text-zinc-200",
  comment: "text-zinc-500 italic",
  string: "text-emerald-400",
  keyword: "text-violet-400",
  type: "text-amber-300",
  annotation: "text-yellow-400",
  number: "text-orange-400",
  method: "text-sky-400",
  constant: "text-orange-300",
  operator: "text-cyan-300",
  punctuation: "text-zinc-400",
};

export default function PreviewModal({
  preview,
  onClose,
  onViewRaw,
  onDownload,
  onError,
}: {
  preview: PreviewState;
  onClose: () => void;
  onViewRaw: (key: string) => void;
  onDownload: (key: string) => void;
  onError: (msg: string) => void;
}) {
  const [copied, setCopied] = useState(false);
  const [imageErrorKey, setImageErrorKey] = useState<string | null>(null);
  const isImage = preview.kind === "image";
  const imageError = isImage && imageErrorKey === preview.key;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const highlightedLines = useMemo(
    () => (isImage ? null : highlightLines(preview.key, preview.content)),
    [isImage, preview.key, preview.content]
  );

  const lines = useMemo(
    () =>
      !isImage && highlightedLines === null && preview.content
        ? preview.content.split(/\r?\n/)
        : [],
    [isImage, highlightedLines, preview.content]
  );

  const showJavaBadge = !isImage && isJavaFile(preview.key);

  async function copy() {
    try {
      await navigator.clipboard.writeText(preview.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onError("Clipboard access failed.");
    }
  }

  const btn =
    "px-3 py-1.5 text-xs rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200";

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[88vh] rounded-2xl border border-zinc-800 bg-zinc-950 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 bg-zinc-900 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <p className="text-sm font-mono text-zinc-100 truncate min-w-0">
              /{preview.key}
            </p>
            {isImage && (
              <span className="shrink-0 text-[11px] font-mono px-2 py-0.5 rounded-full bg-zinc-800 border border-zinc-700 text-emerald-300">
                Image
              </span>
            )}
            {showJavaBadge && (
              <span className="shrink-0 text-[11px] font-mono px-2 py-0.5 rounded-full bg-zinc-800 border border-zinc-700 text-amber-300">
                Java
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {!isImage && !preview.loading && !preview.error && (
              <button
                onClick={copy}
                className="px-3 py-1.5 text-xs rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium transition-colors"
              >
                {copied ? "Copied!" : "Copy Code"}
              </button>
            )}
            <button onClick={() => onViewRaw(preview.key)} className={btn}>
              Raw
            </button>
            <button onClick={() => onDownload(preview.key)} className={btn}>
              Download
            </button>
            <button
              onClick={onClose}
              className="px-3 py-1.5 text-xs rounded-lg border border-zinc-700 hover:bg-zinc-800 text-zinc-300"
            >
              Close
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-4 bg-zinc-950 font-mono text-xs leading-6">
          {preview.loading ? (
            <div className="py-12 text-center text-zinc-400">
              {isImage ? "Loading image preview..." : "Loading file contents..."}
            </div>
          ) : preview.error ? (
            <div className="py-10 text-center text-zinc-400">
              <p>{preview.error}</p>
            </div>
          ) : isImage ? (
            imageError || !preview.imageUrl ? (
              <div className="py-10 text-center text-zinc-400">
                <p>Could not render image preview. Try Raw or Download.</p>
              </div>
            ) : (
              <div className="flex items-center justify-center min-h-[240px] rounded-xl border border-zinc-800 bg-[repeating-conic-gradient(#18181b_0%_25%,#09090b_0%_50%)] bg-[length:20px_20px] p-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={preview.imageUrl}
                  alt={preview.key}
                  className="max-w-full max-h-[70vh] object-contain rounded"
                  onError={() => setImageErrorKey(preview.key)}
                />
              </div>
            )
          ) : (
            <table className="w-full border-collapse">
              <tbody>
                {highlightedLines !== null
                  ? highlightedLines.map((tokens, i) => (
                      <tr key={i} className="hover:bg-zinc-900/60">
                        <td className="select-none pr-4 text-right text-zinc-600 align-top w-10">
                          {i + 1}
                        </td>
                        <td className="whitespace-pre text-zinc-200">
                          {tokens.length === 0
                            ? " "
                            : tokens.map((token, j) =>
                                token.type === "plain" ? (
                                  <Fragment key={j}>{token.value}</Fragment>
                                ) : (
                                  <span
                                    key={j}
                                    className={TOKEN_CLASSES[token.type]}
                                  >
                                    {token.value}
                                  </span>
                                )
                              )}
                        </td>
                      </tr>
                    ))
                  : lines.map((line, i) => (
                      <tr key={i} className="hover:bg-zinc-900/60">
                        <td className="select-none pr-4 text-right text-zinc-600 align-top w-10">
                          {i + 1}
                        </td>
                        <td className="whitespace-pre text-zinc-200">
                          {line || " "}
                        </td>
                      </tr>
                    ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

