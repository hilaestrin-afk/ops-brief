"use client";
/**
 * "Copy as text": one press puts the brief on the clipboard as plain text.
 * The same text is always on the page under "Show as text", so it can be
 * selected by hand where copying isn't allowed or JavaScript is off.
 */
import { useState } from "react";

export function CopyText({ text, label = "Copy as text" }: { text: string; label?: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("failed");
    }
  }

  return (
    <div className="copy-text">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="button mono text-xs" onClick={copy}>
          {label}
        </button>
        <span role="status" className="mono text-xs text-muted">
          {state === "copied" ? "Copied. Paste it into Slack, Confluence or an email." : state === "failed" ? "Couldn't copy. Open Show as text and copy it from there." : ""}
        </span>
      </div>
      <details className="mt-2">
        <summary className="mono cursor-pointer text-xs uppercase tracking-widest underline underline-offset-4">Show as text</summary>
        <textarea
          readOnly
          aria-label="The brief as plain text"
          className="mono mt-2 h-64 w-full rounded-sm border border-fg bg-bg p-3 text-xs"
          value={text}
        />
      </details>
    </div>
  );
}
