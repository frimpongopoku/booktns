import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { TONES, type Tone } from "@/components/dashboard/mobile-nav-items";

// The pieces of the phone dashboard's grouped lists (More, the + sheet):
// a tinted icon tile, and a titled card of rows divided by hairlines.

export function ToneIcon({ icon: Icon, tone, size = "md" }: { icon: LucideIcon; tone: Tone; size?: "md" | "lg" }) {
  const box = size === "lg" ? "w-10 h-10 rounded-[12px]" : "w-[30px] h-[30px] rounded-[9px]";
  return (
    <span
      className={`${box} flex items-center justify-center flex-shrink-0`}
      style={{ background: TONES[tone].bg, color: TONES[tone].fg }}
      aria-hidden="true"
    >
      <Icon size={size === "lg" ? 19 : 17} />
    </span>
  );
}

export function RowGroup({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section>
      {title && (
        <h2 className="text-[13px] font-semibold px-1.5 mb-1.5" style={{ color: "var(--tx3)" }}>
          {title}
        </h2>
      )}
      <div className="bk-group">{children}</div>
    </section>
  );
}
