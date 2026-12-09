"use client";

import { useState } from "react";
import { ArrowDownToLine, Check, Link2 } from "lucide-react";

interface DetailActionsProps {
  downloadUrl: string;
  dominantColor: string;
}

export function DetailActions({
  downloadUrl,
  dominantColor,
}: DetailActionsProps) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedColor, setCopiedColor] = useState(false);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Ignore
    }
  };

  const copyColor = async () => {
    try {
      await navigator.clipboard.writeText(dominantColor);
      setCopiedColor(true);
      setTimeout(() => setCopiedColor(false), 1500);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={copyColor}
        className="inline-flex items-center gap-1.5 rounded-[2px] border border-white/10 bg-white/[0.03] px-3 py-2 font-mono text-[11px] text-zinc-300 transition-colors hover:border-white/25 hover:text-white"
      >
        <span
          className="h-2.5 w-2.5 rounded-full ring-1 ring-white/25"
          style={{ backgroundColor: dominantColor }}
        />
        <span>{copiedColor ? "copied" : dominantColor}</span>
      </button>

      <button
        type="button"
        onClick={copyLink}
        className="inline-flex items-center gap-1.5 rounded-[2px] border border-white/10 bg-white/[0.03] px-3 py-2 font-mono text-[11px] text-zinc-300 transition-colors hover:border-white/25 hover:text-white"
      >
        {copiedLink ? (
          <>
            <Check className="h-3.5 w-3.5" />
            <span>copied</span>
          </>
        ) : (
          <>
            <Link2 className="h-3.5 w-3.5" />
            <span>copy link</span>
          </>
        )}
      </button>

      <a
        href={downloadUrl}
        download
        className="inline-flex items-center gap-2 rounded-[2px] bg-zinc-100 px-4 py-2 font-mono text-[12px] font-medium text-zinc-950 transition-colors hover:bg-white"
      >
        <ArrowDownToLine className="h-3.5 w-3.5" />
        <span>download original</span>
      </a>
    </div>
  );
}
