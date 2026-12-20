import Link from "next/link";
import { ArrowRight, CheckCircle, ChevronDown } from "lucide-react";
import { bookingStatusBadge } from "@/components/ui/Badge";
import ShareStorefrontButton from "@/components/dashboard/ShareStorefrontButton";
import type { BookingStatus } from "@/types";

interface WaitingItem {
  count: number;
  label: string;
  href: string;
}

interface ScheduleRow {
  id: string;
  time: string;
  // Set only when the list is the "coming up" fallback rather than today.
  day: string | null;
  customerName: string;
  services: string;
  status: BookingStatus;
  notStarted: boolean;
}

interface GlanceStat {
  label: string;
  value: number;
  hint: string;
  // null when this role can't open the page behind it.
  href: string | null;
  alert: boolean;
}

interface MobileOverviewProps {
  vendorName: string;
  storefrontUrl: string;
  dateLabel: string;
  waiting: WaitingItem[];
  todayCount: number;
  bookingNoun: string;
  showingUpcoming: boolean;
  schedule: ScheduleRow[];
  glance: GlanceStat[];
}

const SETTLED: BookingStatus[] = ["completed", "cancelled", "no_show"];

// The phone Overview (below lg; the desktop one in page.tsx is untouched).
// Leads with what's waiting on the vendor, then today's schedule as a
// timeline, then a strip of counts that scrolls sideways.
export default function MobileOverview({
  vendorName,
  storefrontUrl,
  dateLabel,
  waiting,
  todayCount,
  bookingNoun,
  showingUpcoming,
  schedule,
  glance,
}: MobileOverviewProps) {
  const pending = waiting.filter((item) => item.count > 0);
  const pendingTotal = pending.reduce((sum, item) => sum + item.count, 0);
  const nextIndex = schedule.findIndex((row) => row.notStarted && !SETTLED.includes(row.status));
  const plural = (n: number) => `${n} ${n === 1 ? bookingNoun : `${bookingNoun}s`}`;
  const scheduleTitle = showingUpcoming ? "Coming up" : `Today · ${plural(todayCount)}`;

  return (
    <div className="lg:hidden flex flex-col gap-5">
      <header className="flex items-center justify-between gap-3">
        <Link href="/dashboard/more" className="flex items-center gap-2.5 min-h-11 min-w-0">
          <span
            className="w-9 h-9 rounded-[10px] flex items-center justify-center text-[15px] font-bold flex-shrink-0"
            style={{ background: "var(--ac)", color: "white" }}
            aria-hidden="true"
          >
            {vendorName[0]?.toUpperCase()}
          </span>
          <span className="min-w-0">
            <span className="block text-xs" style={{ color: "var(--tx3)" }}>Your shop</span>
            <span className="flex items-center gap-1 font-semibold" style={{ color: "var(--tx)" }}>
              <span className="truncate">{vendorName}</span>
              <ChevronDown size={16} className="flex-shrink-0" />
            </span>
          </span>
        </Link>
        <ShareStorefrontButton url={storefrontUrl} vendorName={vendorName} variant="icon" />
      </header>

      <div>
        <p className="text-sm" style={{ color: "var(--tx3)" }}>{dateLabel}</p>
        <h1 className="text-[28px]/[34px] font-bold tracking-tight mt-0.5" style={{ color: "var(--tx)" }}>
          Overview
        </h1>
      </div>

      {pending.length > 0 ? (
        <section className="rounded-[22px] p-4 pt-[18px] pb-3.5 anim-fade-up" style={{ background: "var(--ac)", color: "white" }}>
          <p className="text-[40px]/[44px] font-bold tracking-tight tabular-nums">{pendingTotal}</p>
          <p className="text-base font-semibold mt-0.5">{pendingTotal === 1 ? "thing is" : "things are"} waiting for you</p>
          <p className="text-[13px] mt-1 opacity-85">Answer them so customers know where they stand</p>
          <div className="flex flex-col gap-1.5 mt-3.5">
            {pending.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="bk-press flex items-center justify-between min-h-[46px] px-3.5 rounded-[14px] text-sm font-semibold"
                style={{ background: "rgba(255,255,255,0.15)" }}
              >
                Review {item.count} {item.label}
                <ArrowRight size={18} />
              </Link>
            ))}
          </div>
        </section>
      ) : (
        <section
          className="rounded-[20px] p-4 flex items-center gap-3 anim-fade-up"
          style={{ background: "var(--bg2)", border: "1px solid var(--bds)" }}
        >
          <span className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: "var(--green-bg)" }}>
            <CheckCircle size={20} style={{ color: "var(--green)" }} />
          </span>
          <div className="min-w-0">
            <p className="text-[15px] font-semibold" style={{ color: "var(--tx)" }}>You&apos;re all caught up</p>
            <p className="text-[13px]" style={{ color: "var(--tx3)" }}>
              Nothing waiting on you · {todayCount === 0 ? `no ${bookingNoun}s today` : `${plural(todayCount)} today`}
            </p>
          </div>
        </section>
      )}

      <section className="rounded-[20px] pt-1.5 pb-2" style={{ background: "var(--bg2)", border: "1px solid var(--bds)" }}>
        <div className="flex items-center justify-between px-4 pt-1">
          <h2 className="text-[15px] font-semibold" style={{ color: "var(--tx)" }}>{scheduleTitle}</h2>
          <Link href="/dashboard/bookings" className="text-sm font-semibold py-2.5" style={{ color: "var(--ac)" }}>
            See all
          </Link>
        </div>
        {schedule.length === 0 ? (
          <p className="px-4 pt-2 pb-4 text-sm" style={{ color: "var(--tx3)" }}>
            Nothing booked today or coming up. Share your booking link to fill your diary.
          </p>
        ) : (
          schedule.map((row, index) => {
            const isNext = index === nextIndex;
            return (
              <Link key={row.id} href="/dashboard/bookings" className="bk-row flex items-center gap-3 px-4 py-2.5 min-h-[56px]">
                <span
                  className="w-[52px] flex-shrink-0 text-right text-[13px] font-semibold leading-tight"
                  style={{ color: isNext ? "var(--ac)" : "var(--tx2)" }}
                >
                  {row.day && <span className="block text-[11px] font-medium" style={{ color: "var(--tx3)" }}>{row.day}</span>}
                  {row.time}
                </span>
                <span
                  className="w-[3px] self-stretch rounded-full flex-shrink-0"
                  style={{ background: isNext ? "var(--ac)" : "var(--bds)" }}
                  aria-hidden="true"
                />
                <span className="flex-1 min-w-0">
                  <span className="block font-semibold truncate" style={{ color: "var(--tx)" }}>{row.customerName}</span>
                  <span className="block text-[13px] truncate" style={{ color: "var(--tx3)" }}>{row.services}</span>
                </span>
                <span className="flex-shrink-0">{bookingStatusBadge(row.status)}</span>
              </Link>
            );
          })
        )}
      </section>

      <section>
        <h2 className="text-[13px] font-semibold mb-2.5" style={{ color: "var(--tx3)" }}>At a glance</h2>
        <div className="bk-chips flex gap-2.5 overflow-x-auto -mx-4 px-4 sm:-mx-6 sm:px-6 snap-x snap-mandatory">
          {glance.map((stat) => {
            const body = (
              <>
                <p className="text-xs" style={{ color: "var(--tx3)" }}>{stat.label}</p>
                <p className="text-[22px] font-bold tracking-tight mt-1 tabular-nums" style={{ color: stat.alert ? "#B91C1C" : "var(--tx)" }}>
                  {stat.value}
                </p>
                <p className="text-xs mt-0.5" style={{ color: "var(--tx3)" }}>{stat.hint}</p>
              </>
            );
            const className = "snap-start flex-[0_0_148px] rounded-[18px] p-3.5";
            const style = { background: "var(--bg2)", border: "1px solid var(--bds)" };
            return stat.href ? (
              <Link key={stat.label} href={stat.href} className={`bk-press ${className}`} style={style}>
                {body}
              </Link>
            ) : (
              <div key={stat.label} className={className} style={style}>
                {body}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
