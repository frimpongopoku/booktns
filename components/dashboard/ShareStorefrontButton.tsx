"use client";

import { useState } from "react";
import { Check, Share2 } from "lucide-react";
import { ToneIcon } from "@/components/dashboard/MobileRow";

interface ShareStorefrontButtonProps {
  url: string;
  vendorName: string;
  // "icon": a round 44px button (Home's header). "tile": a translucent tile
  // for the dark shop card in More. "row": a full list row (the + sheet).
  variant: "icon" | "tile" | "row";
}

// Opens the phone's own share sheet where there is one (every modern mobile
// browser), so the link goes straight into WhatsApp; copies it everywhere
// else.
export default function ShareStorefrontButton({ url, vendorName, variant }: ShareStorefrontButtonProps) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);

  const share = async () => {
    setFailed(false);
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: vendorName, text: `Book with ${vendorName}`, url });
        return;
      } catch (err) {
        // Dismissing the share sheet is a choice, not a failure.
        if (err instanceof DOMException && err.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setFailed(true);
    }
  };

  const Icon = copied ? Check : Share2;

  if (variant === "icon") {
    return (
      <button
        type="button"
        onClick={share}
        aria-label={copied ? "Booking link copied" : "Share your booking link"}
        className="bk-press w-11 h-11 rounded-full flex items-center justify-center flex-shrink-0"
        style={{ background: "var(--bg2)", border: "1px solid var(--bd)", color: copied ? "var(--green)" : "var(--tx)" }}
      >
        <Icon size={19} />
      </button>
    );
  }

  if (variant === "tile") {
    return (
      <button
        type="button"
        onClick={share}
        className="bk-press h-11 rounded-[12px] flex items-center justify-center text-[13px] font-semibold"
        style={{ background: "color-mix(in srgb, var(--bg) 14%, transparent)", color: "inherit" }}
      >
        <span aria-live="polite">{copied ? "Copied" : "Share link"}</span>
      </button>
    );
  }

  return (
    <div className="bk-group">
      <button type="button" onClick={share} className="bk-row flex items-center gap-3 min-h-[62px] px-3.5 py-2 text-left">
        <ToneIcon icon={Icon} tone="green" size="lg" />
        <span className="flex-1 min-w-0">
          <span className="block text-[15px] font-semibold" style={{ color: "var(--tx)" }} aria-live="polite">
            {failed ? "Couldn't copy the link" : copied ? "Link copied" : "Share your booking link"}
          </span>
          <span className="block text-[13px]" style={{ color: "var(--tx3)" }}>
            {failed ? "Long-press it on the More tab instead" : "Opens your phone's share sheet, so it goes straight to WhatsApp"}
          </span>
        </span>
      </button>
    </div>
  );
}
