"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { formatPrice } from "@/lib/data";
import { apiBrowser, ApiError } from "@/lib/api-client";
import { buildGoogleCalendarUrl } from "@/lib/calendar";
import { useAvailableSlots } from "@/hooks/useAvailableSlots";
import type { Booking, BookingStatus, Staff } from "@/types";
import Topbar from "@/components/dashboard/Topbar";
import { bookingStatusBadge } from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import {
  X,
  Calendar,
  User,
  Clock,
  MessageCircle,
  AlignLeft,
  ChevronRight,
  ChevronLeft,
  Search,
  CheckCircle,
  XCircle,
  RotateCcw,
  UserPlus,
  CheckCheck,
  UserX,
  MoreHorizontal,
  Phone,
  type LucideIcon,
} from "lucide-react";
import BottomSheet, { useSheet } from "@/components/dashboard/BottomSheet";

function formatTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString("en-GH", { hour: "2-digit", minute: "2-digit", hour12: true, timeZone: "UTC" });
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("en-GH", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
}

const CALENDAR_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const HOURS = ["9am", "10am", "11am", "12pm", "1pm", "2pm", "3pm", "4pm", "5pm", "6pm"];

const ACTIVE_STATUSES: BookingStatus[] = ["pending", "confirmed", "rescheduled"];

// Booking times are stored with UTC-labelled fields but authored/displayed as
// plain wall-clock (see formatTime/formatDate above using timeZone: "UTC") —
// calendar date math stays in UTC throughout to match that convention.
function hourStringToInt(hour: string): number {
  const digits = hour.replace("am", "").replace("pm", "");
  return parseInt(digits, 10) + (hour.includes("pm") && digits !== "12" ? 12 : 0);
}

function startOfWeekUTC(d: Date): Date {
  const monday = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = monday.getUTCDay();
  monday.setUTCDate(monday.getUTCDate() + (day === 0 ? -6 : 1 - day));
  return monday;
}

function addDaysUTC(d: Date, days: number): Date {
  const copy = new Date(d);
  copy.setUTCDate(copy.getUTCDate() + days);
  return copy;
}

function toDateKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function formatWeekDayLabel(d: Date): string {
  return d.toLocaleDateString("en-GH", { month: "short", day: "numeric", timeZone: "UTC" });
}

interface BookingDrawerProps {
  booking: Booking;
  staff: Staff[];
  // Service staff can see the bookings assigned to them but not act on
  // them (spec §7.4: "view own bookings" yes, "manage bookings" no). The
  // API enforces this independently — every booking mutation route is
  // requireRole(["Owner", "Management"]) — so this only stops us offering
  // buttons that would come back 403.
  readOnly?: boolean;
  vendorSlug: string;
  vendorName: string;
  vendorLocation: string;
  onClose: () => void;
  onUpdate: (id: string, patch: Record<string, unknown>) => Promise<Booking | null>;
}

function BookingDrawer({ booking, staff, vendorSlug, vendorName, vendorLocation, readOnly = false, onClose, onUpdate }: BookingDrawerProps) {
  const [note, setNote] = useState(booking.notes);
  // Only one of these panels is meaningful open at a time — a single field
  // (rather than 3 independent booleans) makes that the only representable
  // state, instead of leaving "assign staff and reschedule both open" possible.
  const [activePanel, setActivePanel] = useState<"note" | "assignStaff" | "reschedule" | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [rescheduleTime, setRescheduleTime] = useState<string | null>(null);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [confirmingNoShow, setConfirmingNoShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [isExiting, setIsExiting] = useState(false);
  const close = () => { setIsExiting(true); setTimeout(onClose, 260); };
  // Phone only: the secondary actions live in a sheet behind "⋯".
  const actionSheet = useSheet<"actions">();
  const panelAnchorRef = useRef<HTMLDivElement>(null);

  // On a phone the picker a sheet action opens sits below the fold, so
  // scroll it to the top. Phone only: the desktop drawer stays as it was.
  useEffect(() => {
    if (!activePanel || !window.matchMedia("(max-width: 1023.98px)").matches) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    panelAnchorRef.current?.scrollIntoView({ block: "start", behavior: reduceMotion ? "auto" : "smooth" });
  }, [activePanel]);

  const isActive = ACTIVE_STATUSES.includes(booking.status);
  const isPastAppointment = new Date(booking.startTime) <= new Date();
  const durationMinutes = Math.round(
    (new Date(booking.endTime).getTime() - new Date(booking.startTime).getTime()) / 60_000
  );
  const staffId = booking.assignedStaffId ?? booking.staffPreferenceId;
  const calendarUrl = buildGoogleCalendarUrl({
    title: `${booking.customerName} — ${booking.services.map((s) => s.name).join(" + ")}`,
    startTime: booking.startTime,
    endTime: booking.endTime,
    details: `${vendorName} — Booking ${booking.slug} via Booktns`,
    location: vendorLocation,
  });

  const { slots: rescheduleSlots, loading: loadingSlots } = useAvailableSlots({
    vendorSlug,
    date: rescheduleDate || null,
    durationMinutes,
    staffId,
    excludeBookingId: booking.id,
  });
  useEffect(() => {
    setRescheduleTime(null);
  }, [rescheduleDate]);

  const runAction = async (patch: Record<string, unknown>) => {
    setBusy(true);
    await onUpdate(booking.id, patch);
    setBusy(false);
  };

  const confirmReschedule = async () => {
    if (!rescheduleDate || !rescheduleTime) return;
    const [year, month, day] = rescheduleDate.split("-").map(Number);
    const [hour, minute] = rescheduleTime.split(":").map(Number);
    const startTime = new Date(Date.UTC(year, month - 1, day, hour, minute));
    const endTime = new Date(startTime.getTime() + durationMinutes * 60_000);
    setBusy(true);
    const updated = await onUpdate(booking.id, {
      startTime: startTime.toISOString(),
      endTime: endTime.toISOString(),
      status: "rescheduled",
    });
    setBusy(false);
    if (updated) setActivePanel(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex">
      <div
        className={`flex-1 cursor-pointer ${isExiting ? "anim-fade-out" : "anim-fade-in"}`}
        style={{ background: "rgba(0,0,0,0.35)" }}
        onClick={close}
      />
      <div
        className={`w-full max-w-sm max-sm:max-w-none flex flex-col overflow-hidden ${isExiting ? "anim-slide-out-right" : "anim-slide-right"}`}
        style={{ background: "var(--bg)", borderLeft: "1px solid var(--bd)", boxShadow: "var(--shadow-lg)" }}
      >
        <div
          className="flex items-center justify-between px-5 py-4 flex-shrink-0 max-lg:pl-2 max-lg:pt-[max(1rem,env(safe-area-inset-top))]"
          style={{ borderBottom: "1px solid var(--bd)" }}
        >
          <button
            type="button"
            onClick={close}
            aria-label="Back to bookings"
            className="lg:hidden bk-press w-11 h-11 -my-1 rounded-full flex items-center justify-center flex-shrink-0"
            style={{ color: "var(--tx)" }}
          >
            <ChevronLeft size={22} />
          </button>
          <div className="max-lg:flex-1 max-lg:min-w-0">
            <p className="text-xs font-medium" style={{ color: "var(--tx3)" }}>Booking</p>
            <p className="font-display text-base font-medium" style={{ fontFamily: "var(--font-display)", color: "var(--tx)" }}>
              {booking.slug}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {bookingStatusBadge(booking.status)}
            <button onClick={close} aria-label="Close" className="max-lg:hidden p-1.5 rounded-full hover:bg-[var(--bg3)] transition-colors" style={{ color: "var(--tx3)" }}>
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          <div className="flex flex-col gap-4">
            {/* Customer */}
            <div className="p-3 rounded-[var(--r)]" style={{ background: "var(--bg2)" }}>
              <p className="text-[10px] font-semibold uppercase tracking-wider mb-2" style={{ color: "var(--tx3)" }}>Customer</p>
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-semibold text-white flex-shrink-0" style={{ background: "var(--ac)" }}>
                  {booking.customerName[0]}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium" style={{ color: "var(--tx)" }}>{booking.customerName}</p>
                  <p className="text-xs" style={{ color: "var(--tx3)" }}>{booking.customerPhone}</p>
                  {booking.customerEmail && (
                    <p className="text-xs truncate" style={{ color: "var(--tx3)" }}>{booking.customerEmail}</p>
                  )}
                </div>
                <a
                  href={`https://wa.me/${booking.customerPhone.replace("+", "")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="max-lg:hidden ml-auto p-1.5 rounded-full hover:bg-[var(--bg3)]"
                  style={{ color: "var(--green)" }}
                  aria-label="Message on WhatsApp"
                >
                  <MessageCircle size={16} />
                </a>
              </div>
              {/* Phone only: calling or messaging is one thumb-sized tap. */}
              <div className="lg:hidden grid grid-cols-2 gap-2 mt-3">
                <a
                  href={`tel:${booking.customerPhone}`}
                  className="bk-press h-11 rounded-[14px] flex items-center justify-center gap-2 text-sm font-semibold"
                  style={{ background: "var(--bg3)", color: "var(--tx)" }}
                >
                  <Phone size={16} />
                  Call
                </a>
                <a
                  href={whatsappLink(booking.customerPhone)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bk-press h-11 rounded-[14px] flex items-center justify-center gap-2 text-sm font-semibold"
                  style={{ background: "var(--green-bg)", color: "var(--green)" }}
                >
                  <MessageCircle size={16} />
                  WhatsApp
                </a>
              </div>
            </div>

            {/* Services */}
            <div className="p-3 rounded-[var(--r)]" style={{ background: "var(--bg2)" }}>
              <p className="text-[10px] font-semibold uppercase tracking-wider mb-2" style={{ color: "var(--tx3)" }}>Services</p>
              <div className="flex flex-col gap-1.5">
                {booking.services.map((s) => (
                  <div key={s.id} className="flex items-center justify-between">
                    <span className="text-sm" style={{ color: "var(--tx)" }}>{s.name}</span>
                    <span className="text-sm font-medium" style={{ color: "var(--tx2)" }}>{formatPrice(s.priceAtBooking)}</span>
                  </div>
                ))}
                <div className="flex items-center justify-between pt-2 mt-1" style={{ borderTop: "1px solid var(--bds)" }}>
                  <span className="text-xs font-semibold" style={{ color: "var(--tx3)" }}>Total</span>
                  <span className="text-sm font-semibold" style={{ color: "var(--tx)" }}>
                    {formatPrice(booking.services.reduce((sum, s) => sum + s.priceAtBooking, 0))}
                  </span>
                </div>
              </div>
            </div>

            {/* Products flagged */}
            {booking.products.length > 0 && (
              <div className="p-3 rounded-[var(--r)]" style={{ background: "var(--bg2)" }}>
                <p className="text-[10px] font-semibold uppercase tracking-wider mb-2" style={{ color: "var(--tx3)" }}>Products flagged</p>
                <div className="flex flex-col gap-1.5">
                  {booking.products.map((p) => (
                    <div key={p.id} className="flex items-center justify-between">
                      <span className="text-sm" style={{ color: "var(--tx)" }}>{p.name} × {p.quantity}</span>
                      <span className="text-sm font-medium" style={{ color: "var(--tx2)" }}>{formatPrice(p.priceAtBooking * p.quantity)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Appointment */}
            <div className="p-3 rounded-[var(--r)]" style={{ background: "var(--bg2)" }}>
              <p className="text-[10px] font-semibold uppercase tracking-wider mb-2" style={{ color: "var(--tx3)" }}>Appointment</p>
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2">
                  <Calendar size={14} style={{ color: "var(--tx3)" }} />
                  <span className="text-sm" style={{ color: "var(--tx)" }}>{formatDate(booking.startTime)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock size={14} style={{ color: "var(--tx3)" }} />
                  <span className="text-sm" style={{ color: "var(--tx)" }}>
                    {formatTime(booking.startTime)} — {formatTime(booking.endTime)}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <User size={14} style={{ color: "var(--tx3)" }} />
                  <span className="text-sm" style={{ color: "var(--tx)" }}>
                    {booking.assignedStaffName ?? (booking.staffPreferenceName ? `${booking.staffPreferenceName} (preferred)` : "Unassigned")}
                  </span>
                </div>
                <a
                  href={calendarUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 mt-1 text-xs font-medium w-fit hover:underline"
                  style={{ color: "var(--ac)" }}
                >
                  <Calendar size={12} />
                  Add to my calendar
                </a>
              </div>
            </div>

            <div ref={panelAnchorRef} aria-hidden="true" />

            {/* Assign staff picker */}
            {activePanel === "assignStaff" && (
              <div className="flex flex-col gap-2">
                {staff.map((s) => (
                  <button
                    key={s.id}
                    disabled={busy}
                    onClick={async () => { await runAction({ assignedStaffId: s.id }); setActivePanel(null); }}
                    className="flex items-center gap-2.5 p-2.5 rounded-[var(--r)] text-left disabled:opacity-50"
                    style={{
                      background: booking.assignedStaffId === s.id ? "var(--ac-bg)" : "var(--bg2)",
                      border: `1px solid ${booking.assignedStaffId === s.id ? "var(--ac)" : "var(--bds)"}`,
                    }}
                  >
                    <span className="text-sm font-medium" style={{ color: "var(--tx)" }}>{s.name}</span>
                  </button>
                ))}
                <Button variant="ghost" size="sm" onClick={() => setActivePanel(null)}>Cancel</Button>
              </div>
            )}

            {/* Reschedule picker */}
            {activePanel === "reschedule" && (
              <div className="flex flex-col gap-2 p-3 rounded-[var(--r)]" style={{ background: "var(--bg2)" }}>
                <input
                  type="date"
                  value={rescheduleDate}
                  min={new Date().toISOString().slice(0, 10)}
                  onChange={(e) => setRescheduleDate(e.target.value)}
                  className="px-3 py-2 rounded-[var(--r)] text-sm focus:outline-none focus:ring-1 focus:ring-[var(--ac)]"
                  style={{ background: "var(--bg)", color: "var(--tx)", border: "1px solid var(--bd)" }}
                />
                {loadingSlots ? (
                  <p className="text-xs text-center py-2" style={{ color: "var(--tx3)" }}>Checking availability…</p>
                ) : rescheduleDate && rescheduleSlots.length === 0 ? (
                  <p className="text-xs text-center py-2" style={{ color: "var(--tx3)" }}>No times available this day</p>
                ) : (
                  <div className="grid grid-cols-3 gap-1.5">
                    {rescheduleSlots.map((slot) => (
                      <button
                        key={slot}
                        onClick={() => setRescheduleTime(slot)}
                        className="px-2 py-1.5 rounded text-xs text-center"
                        style={{
                          background: rescheduleTime === slot ? "var(--ac)" : "var(--bg)",
                          color: rescheduleTime === slot ? "white" : "var(--tx2)",
                          border: "1px solid var(--bds)",
                        }}
                      >
                        {slot}
                      </button>
                    ))}
                  </div>
                )}
                <div className="flex gap-2 mt-1">
                  <Button variant="secondary" size="sm" onClick={() => setActivePanel(null)}>Cancel</Button>
                  <Button size="sm" loading={busy} disabled={!rescheduleTime} onClick={confirmReschedule}>Confirm new time</Button>
                </div>
              </div>
            )}

            {/* Notes */}
            {booking.notes && activePanel !== "note" && (
              <div className="p-3 rounded-[var(--r)]" style={{ background: "var(--bg2)" }}>
                <p className="text-[10px] font-semibold uppercase tracking-wider mb-2" style={{ color: "var(--tx3)" }}>Notes</p>
                <p className="text-sm" style={{ color: "var(--tx2)" }}>{booking.notes}</p>
              </div>
            )}

            {activePanel === "note" && (
              <div className="flex flex-col gap-2">
                <textarea
                  className="w-full px-3 py-2 text-sm rounded-[var(--r)] resize-none focus:outline-none focus:ring-1 focus:ring-[var(--ac)]"
                  rows={3}
                  placeholder="Add a note…"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  style={{ background: "var(--bg2)", color: "var(--tx)", border: "1px solid var(--bd)" }}
                />
                <div className="flex gap-2">
                  <Button variant="secondary" size="sm" onClick={() => setActivePanel(null)}>Cancel</Button>
                  <Button size="sm" loading={busy} onClick={async () => { await runAction({ notes: note }); setActivePanel(null); }}>
                    Save Note
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Actions */}
        {readOnly ? (
          <div className="flex-shrink-0 p-4" style={{ borderTop: "1px solid var(--bd)" }}>
            <p className="text-xs text-center" style={{ color: "var(--tx3)" }}>
              You&apos;re seeing this because it&apos;s assigned to you. Ask an owner or manager to
              confirm, reschedule or cancel it.
            </p>
          </div>
        ) : (
        <>
        {/* Phone: the one next step at the thumb, everything else behind ⋯. */}
        <div
          className="lg:hidden flex-shrink-0 px-4 pt-3 flex gap-2.5"
          style={{ borderTop: "1px solid var(--bd)", paddingBottom: "calc(0.75rem + env(safe-area-inset-bottom, 0px))" }}
        >
          <button
            type="button"
            onClick={() => actionSheet.show("actions")}
            aria-label="More actions"
            aria-haspopup="dialog"
            className="bk-press w-[52px] h-[52px] flex-shrink-0 rounded-[16px] flex items-center justify-center"
            style={{ border: "1px solid var(--bd)", background: "var(--bg2)", color: "var(--tx)" }}
          >
            <MoreHorizontal size={20} />
          </button>
          {booking.status === "pending" ? (
            <Button className="flex-1 h-[52px] !rounded-[16px] !text-base !font-semibold" loading={busy} onClick={() => runAction({ status: "confirmed" })}>
              {!busy && <CheckCircle size={18} />}
              Confirm booking
            </Button>
          ) : isActive ? (
            <Button className="flex-1 h-[52px] !rounded-[16px] !text-base !font-semibold" loading={busy} onClick={() => runAction({ status: "completed" })}>
              {!busy && <CheckCheck size={18} />}
              Mark complete
            </Button>
          ) : (
            <Button variant="secondary" className="flex-1 h-[52px] !rounded-[16px] !text-base !font-semibold" onClick={() => setActivePanel("note")}>
              <AlignLeft size={18} />
              Add a note
            </Button>
          )}
        </div>

        <div className="max-lg:hidden flex-shrink-0 p-4 grid grid-cols-2 gap-2" style={{ borderTop: "1px solid var(--bd)" }}>
          {booking.status === "pending" && (
            <Button variant="primary" size="sm" className="col-span-2" loading={busy} onClick={() => runAction({ status: "confirmed" })}>
              <CheckCircle size={14} />
              Confirm Booking
            </Button>
          )}
          {isActive && booking.status !== "pending" && (
            <Button variant="primary" size="sm" className="col-span-2" loading={busy} onClick={() => runAction({ status: "completed" })}>
              <CheckCheck size={14} />
              Mark Complete
            </Button>
          )}
          {isActive && (
            <>
              <Button variant="secondary" size="sm" onClick={() => setActivePanel((p) => (p === "assignStaff" ? null : "assignStaff"))}>
                <UserPlus size={14} />
                Assign Staff
              </Button>
              <Button variant="secondary" size="sm" onClick={() => setActivePanel((p) => (p === "reschedule" ? null : "reschedule"))}>
                <RotateCcw size={14} />
                Reschedule
              </Button>
            </>
          )}
          <Button variant="ghost" size="sm" className="col-span-2" onClick={() => setActivePanel("note")}>
            <AlignLeft size={14} />
            Add Note
          </Button>
          {isActive && booking.status !== "pending" && isPastAppointment && (
            <Button variant="secondary" size="sm" className="col-span-2" loading={busy} onClick={() => setConfirmingNoShow(true)}>
              <UserX size={14} />
              Mark No-Show
            </Button>
          )}
          {isActive && (
            <Button variant="danger" size="sm" className="col-span-2" onClick={() => setConfirmingCancel(true)}>
              <XCircle size={14} />
              Cancel Booking
            </Button>
          )}
        </div>
        </>
        )}
      </div>

      {actionSheet.open === "actions" && (
        <BottomSheet label="Booking actions" closing={actionSheet.closing} onClose={actionSheet.close}>
          <div className="bk-group">
            {isActive && (
              <>
                <SheetAction icon={UserPlus} label="Assign staff" onClick={() => { actionSheet.dismiss(); setActivePanel("assignStaff"); }} />
                <SheetAction icon={RotateCcw} label="Reschedule" onClick={() => { actionSheet.dismiss(); setActivePanel("reschedule"); }} />
              </>
            )}
            <SheetAction icon={AlignLeft} label={booking.notes ? "Edit note" : "Add a note"} onClick={() => { actionSheet.dismiss(); setActivePanel("note"); }} />
            <SheetAction
              icon={Calendar}
              label="Add to my calendar"
              href={calendarUrl}
              onClick={actionSheet.dismiss}
            />
            {isActive && booking.status !== "pending" && isPastAppointment && (
              <SheetAction icon={UserX} label="Mark no-show" onClick={() => { actionSheet.dismiss(); setConfirmingNoShow(true); }} />
            )}
            {isActive && (
              <SheetAction
                icon={XCircle}
                label={booking.status === "pending" ? "Decline booking" : "Cancel booking"}
                danger
                onClick={() => { actionSheet.dismiss(); setConfirmingCancel(true); }}
              />
            )}
          </div>
        </BottomSheet>
      )}

      {confirmingCancel && (
        <ConfirmDialog
          title="Cancel booking"
          message={`Cancel ${booking.customerName}'s booking? This can't be undone.`}
          confirmLabel="Cancel booking"
          danger
          onConfirm={async () => { await runAction({ status: "cancelled" }); setConfirmingCancel(false); }}
          onCancel={() => setConfirmingCancel(false)}
        />
      )}

      {confirmingNoShow && (
        <ConfirmDialog
          title="Mark as no-show"
          message={`Mark ${booking.customerName} as a no-show? The customer won't be notified — this is just for your records.`}
          confirmLabel="Mark no-show"
          danger
          onConfirm={async () => { await runAction({ status: "no_show" }); setConfirmingNoShow(false); }}
          onCancel={() => setConfirmingNoShow(false)}
        />
      )}
    </div>
  );
}

function SheetAction({
  icon: Icon,
  label,
  onClick,
  href,
  danger = false,
}: {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  href?: string;
  danger?: boolean;
}) {
  const className = "bk-row flex items-center gap-3 min-h-[54px] px-4 text-left text-[15px] font-medium";
  const style = { color: danger ? "#B91C1C" : "var(--tx)" };
  if (href) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" onClick={onClick} className={className} style={style}>
        <Icon size={19} />
        {label}
      </a>
    );
  }
  return (
    <button type="button" onClick={onClick} className={className} style={style}>
      <Icon size={19} />
      {label}
    </button>
  );
}

const STATUS_CHIPS: { value: BookingStatus | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "confirmed", label: "Confirmed" },
  { value: "rescheduled", label: "Rescheduled" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
  { value: "no_show", label: "No-show" },
];

function whatsappLink(phone: string): string {
  return `https://wa.me/${phone.replace("+", "")}`;
}

// A booking as a card, for the phone list. A pending request carries its
// two next steps — message the customer, or confirm — right on the card.
function MobileBookingCard({
  booking,
  urgent,
  readOnly,
  onOpen,
  onConfirm,
}: {
  booking: Booking;
  urgent: boolean;
  readOnly: boolean;
  onOpen: () => void;
  onConfirm: () => Promise<Booking | null>;
}) {
  const [confirming, setConfirming] = useState(false);
  const items = booking.services.map((item) => item.name).join(" + ");
  const staffLine = booking.assignedStaffName
    ? `With ${booking.assignedStaffName}`
    : booking.staffPreferenceName
      ? `Asked for ${booking.staffPreferenceName}`
      : "No staff assigned yet";
  const date = new Date(booking.startTime);

  return (
    <article
      className="rounded-[20px] p-3.5"
      style={{ background: "var(--bg2)", border: `1px solid ${urgent ? "var(--amber)" : "var(--bds)"}` }}
    >
      <button type="button" onClick={onOpen} className="w-full flex gap-3 items-start text-left">
        <span className="w-[54px] flex-shrink-0 rounded-[14px] py-1.5 text-center" style={{ background: "var(--bg3)" }}>
          <span className="block text-[11px] font-semibold uppercase" style={{ color: "var(--tx3)" }}>
            {date.toLocaleDateString("en-GH", { weekday: "short", timeZone: "UTC" })} {date.getUTCDate()}
          </span>
          <span className="block text-[13px] font-bold tabular-nums" style={{ color: "var(--tx)" }}>
            {date.toLocaleTimeString("en-GH", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "UTC" }).replace(/\s?(am|pm)/i, "")}
          </span>
          <span className="block text-[10px] font-semibold uppercase" style={{ color: "var(--tx3)" }}>
            {date.getUTCHours() < 12 ? "am" : "pm"}
          </span>
        </span>
        <span className="flex-1 min-w-0">
          <span className="flex items-center justify-between gap-2">
            <span className="font-semibold truncate" style={{ color: "var(--tx)" }}>{booking.customerName}</span>
            <span className="flex-shrink-0">{bookingStatusBadge(booking.status)}</span>
          </span>
          <span className="block text-[13px] truncate mt-0.5" style={{ color: "var(--tx2)" }}>{items}</span>
          <span className="block text-xs mt-1" style={{ color: "var(--tx3)" }}>{staffLine}</span>
        </span>
      </button>
      {booking.status === "pending" && !readOnly && (
        <div className="grid grid-cols-2 gap-2 mt-3">
          <a
            href={whatsappLink(booking.customerPhone)}
            target="_blank"
            rel="noopener noreferrer"
            className="bk-press h-11 rounded-[14px] flex items-center justify-center gap-1.5 text-sm font-semibold"
            style={{ border: "1px solid var(--bd)", color: "var(--tx)" }}
          >
            <MessageCircle size={16} style={{ color: "var(--green)" }} />
            WhatsApp
          </a>
          <Button
            className="h-11 !rounded-[14px] !text-sm !font-semibold"
            loading={confirming}
            onClick={async () => {
              setConfirming(true);
              await onConfirm();
              setConfirming(false);
            }}
          >
            {!confirming && <CheckCircle size={16} />}
            Confirm
          </Button>
        </div>
      )}
    </article>
  );
}

interface BookingsClientProps {
  initialBookings: Booking[];
  staff: Staff[];
  vendorSlug: string;
  vendorName: string;
  vendorLocation: string;
  // Request time, ISO. Used as the fixed "now" the list sorts around; see
  // the sort in this component for why it isn't computed client-side.
  now: string;
  // True for Service staff, who receive only their own bookings and can't
  // change them. See app/(dashboard)/dashboard/bookings/page.tsx.
  readOnly?: boolean;
}

export default function BookingsClient({ initialBookings, staff, vendorSlug, vendorName, vendorLocation, now, readOnly = false }: BookingsClientProps) {
  const [bookingList, setBookingList] = useState<Booking[]>(initialBookings);
  const [tab, setTab] = useState<"list" | "calendar">("list");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<BookingStatus | "all">("all");
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [weekOffset, setWeekOffset] = useState(0);

  const selectedBooking = bookingList.find((b) => b.id === selectedBookingId) ?? null;

  const todayKey = useMemo(() => toDateKey(new Date()), []);
  const weekStart = useMemo(
    () => addDaysUTC(startOfWeekUTC(new Date()), weekOffset * 7),
    [weekOffset]
  );
  const weekDates = useMemo(
    () => CALENDAR_DAYS.map((_, i) => addDaysUTC(weekStart, i)),
    [weekStart]
  );

  // Built once per bookingList/week change rather than re-scanned for every
  // one of the 60 cells the calendar tab renders. Keyed by date + hour, with
  // an array per cell so multiple same-hour bookings are all shown.
  const calendarBookingsByDateHour = useMemo(() => {
    const map = new Map<string, Booking[]>();
    for (const b of bookingList) {
      const bDate = b.startTime.slice(0, 10);
      const bHour = new Date(b.startTime).getUTCHours();
      const key = `${bDate}|${bHour}`;
      const existing = map.get(key);
      if (existing) existing.push(b);
      else map.set(key, [b]);
    }
    return map;
  }, [bookingList]);

  // Bookings that fall within the displayed week but outside the fixed
  // Mon–Sat / 9am–6pm grid (e.g. a Sunday booking) would otherwise be
  // silently missing from the calendar with no indication — flag them.
  const outOfGridCount = useMemo(() => {
    const fullWeekKeys = new Set(Array.from({ length: 7 }, (_, i) => toDateKey(addDaysUTC(weekStart, i))));
    const gridDayKeys = new Set(weekDates.map(toDateKey));
    const gridHours = new Set(HOURS.map(hourStringToInt));
    return bookingList.filter((b) => {
      const bDate = b.startTime.slice(0, 10);
      if (!fullWeekKeys.has(bDate)) return false;
      const bHour = new Date(b.startTime).getUTCHours();
      return !(gridDayKeys.has(bDate) && gridHours.has(bHour));
    }).length;
  }, [bookingList, weekStart, weekDates]);

  const updateBooking = async (id: string, patch: Record<string, unknown>): Promise<Booking | null> => {
    setError(null);
    try {
      // Through the BFF proxy (/api/admin -> NestJS PATCH /bookings/:id) —
      // see lib/api-client.ts for why browser code never calls the API host
      // directly for anything authenticated.
      const { booking } = await apiBrowser<{ booking: Booking }>(`/bookings/${id}`, { method: "PATCH", body: patch });
      setBookingList((prev) => prev.map((b) => (b.id === id ? booking : b)));
      return booking;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't reach the server. Check your connection and try again.");
      return null;
    }
  };

  // Chronological by appointment time, not by when the booking happened to
  // be created — the server orders by createdAt, which put a booking made
  // today for next month above one made yesterday for tomorrow.
  //
  // Upcoming first, soonest at the top, because that's what a vendor opens
  // this page to deal with. Past appointments follow, most recent first, so
  // "who came in yesterday" is one scroll away rather than buried under
  // every appointment the shop has ever taken. A single ascending or
  // descending sort gets one of those two halves badly wrong.
  //
  // The now-pivot comes from the server rather than Date.now() so the
  // server render and the client hydration sort identically — computing it
  // here would let a booking starting during page load land on a different
  // side of the boundary in each pass, which is a hydration mismatch.
  const nowMs = new Date(now).getTime();

  const searchMatches = bookingList.filter(
    (b) =>
      b.customerName.toLowerCase().includes(search.toLowerCase()) ||
      b.services.some((s) => s.name.toLowerCase().includes(search.toLowerCase())),
  );
  const filtered = searchMatches.filter((b) => statusFilter === "all" || b.status === statusFilter);

  // Three groups, because they are three different jobs, not one list with a
  // status column. A pending request is work the vendor owes someone an
  // answer on; a confirmed upcoming booking is something to prepare for; a
  // past one is a record. Sorting them into one chronological run buried the
  // requests — the only group that is actually urgent — among appointments
  // needing no action at all.
  //
  // A pending request is grouped by what it *is*, not when it is: one for
  // next month still needs answering today, so it belongs at the top rather
  // than sorted below tomorrow's confirmed booking.
  const byTimeAsc = (a: Booking, b: Booking) =>
    new Date(a.startTime).getTime() - new Date(b.startTime).getTime();
  const byTimeDesc = (a: Booking, b: Booking) =>
    new Date(b.startTime).getTime() - new Date(a.startTime).getTime();

  const isPast = (b: Booking) => new Date(b.startTime).getTime() < nowMs;

  // "Finished" statuses are records regardless of date — a booking cancelled
  // this morning for next week is history, not something to prepare for.
  const isSettled = (b: Booking) =>
    b.status === "completed" || b.status === "cancelled" || b.status === "no_show";

  const needsAnswer = filtered.filter((b) => b.status === "pending").sort(byTimeAsc);
  const upcoming = filtered
    .filter((b) => b.status !== "pending" && !isSettled(b) && !isPast(b))
    .sort(byTimeAsc);
  const past = filtered
    .filter((b) => b.status !== "pending" && (isSettled(b) || isPast(b)))
    .sort(byTimeDesc);

  const groups: { key: string; title: string; hint: string; items: Booking[]; urgent?: boolean }[] = [
    {
      key: "needs-answer",
      title: "Needs your answer",
      hint: "Customers waiting on you to confirm or decline",
      items: needsAnswer,
      urgent: true,
    },
    { key: "upcoming", title: "Coming up", hint: "Confirmed and on the way", items: upcoming },
    { key: "past", title: "Past", hint: "Completed, cancelled and no-shows", items: past },
  ].filter((g) => g.items.length > 0);

  return (
    <div>
      <Topbar
        title="Bookings"
        subtitle={`${bookingList.length} total bookings`}
        actions={
          // Phone only: the List / Calendar switch sits beside the title.
          // Desktop keeps its tab row below.
          <div role="tablist" aria-label="View" className="lg:hidden flex p-[3px] rounded-[12px]" style={{ background: "var(--bg3)" }}>
            {(["list", "calendar"] as const).map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                className="bk-press h-9 px-3.5 rounded-[9px] text-sm font-semibold capitalize"
                style={tab === t ? { background: "var(--bg)", color: "var(--tx)", boxShadow: "0 1px 3px rgba(0,0,0,0.08)" } : { color: "var(--tx3)" }}
              >
                {t}
              </button>
            ))}
          </div>
        }
      />

      {error && (
        <div className="px-3 py-2 mb-4 rounded-[var(--r)] text-sm" style={{ background: "rgba(185,28,28,0.08)", color: "#B91C1C" }}>
          {error}
        </div>
      )}

      {/* Tabs */}
      <div className="max-lg:hidden flex gap-1 p-1 rounded-[var(--r)] mb-5 w-fit" style={{ background: "var(--bg2)" }}>
        {(["list", "calendar"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className="px-4 py-1.5 rounded-[var(--r)] text-sm font-medium transition-all capitalize"
            style={
              tab === t
                ? { background: "var(--bg)", color: "var(--tx)", boxShadow: "0 1px 3px rgba(0,0,0,0.08)" }
                : { color: "var(--tx3)" }
            }
          >
            {t}
          </button>
        ))}
      </div>

      {tab === "list" && (
        <>
          {/* Filters */}
          <div className="flex gap-3 mb-4 flex-wrap">
            <div
              className="flex items-center gap-2 px-3 py-2 rounded-[var(--r)] flex-1 min-w-[200px] max-lg:min-h-[46px] max-lg:rounded-[14px] max-lg:px-3.5"
              style={{ background: "var(--bg2)", border: "1px solid var(--bds)" }}
            >
              <Search size={14} style={{ color: "var(--tx3)" }} />
              <input
                type="text"
                placeholder="Search customer or service…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="flex-1 bg-transparent text-sm focus:outline-none"
                style={{ color: "var(--tx)" }}
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as BookingStatus | "all")}
              className="max-lg:hidden px-3 py-2 rounded-[var(--r)] text-sm focus:outline-none"
              style={{ background: "var(--bg2)", color: "var(--tx)", border: "1px solid var(--bds)" }}
            >
              <option value="all">All statuses</option>
              <option value="pending">Pending</option>
              <option value="confirmed">Confirmed</option>
              <option value="rescheduled">Rescheduled</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
              <option value="no_show">No-show</option>
            </select>
          </div>

          {/* Phone only: thumb-sized status chips with counts, in place of
              the select above. */}
          <div
            className="lg:hidden bk-chips flex gap-2 overflow-x-auto -mx-4 px-4 sm:-mx-6 sm:px-6 -mt-1 mb-4"
            role="tablist"
            aria-label="Filter by status"
          >
            {STATUS_CHIPS.map((chip) => {
              const on = statusFilter === chip.value;
              const count = chip.value === "all" ? searchMatches.length : searchMatches.filter((b) => b.status === chip.value).length;
              if (count === 0 && !on && chip.value !== "all") return null;
              return (
                <button
                  key={chip.value}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  onClick={() => setStatusFilter(chip.value)}
                  className="bk-press flex-shrink-0 h-[38px] px-3.5 rounded-full text-sm font-semibold flex items-center gap-1.5"
                  style={
                    on
                      ? { background: "var(--tx)", color: "var(--bg)", border: "1px solid var(--tx)" }
                      : { background: "var(--bg2)", color: "var(--tx)", border: "1px solid var(--bd)" }
                  }
                >
                  {chip.label}
                  <span className="text-xs opacity-75 tabular-nums">{count}</span>
                </button>
              );
            })}
          </div>

          {groups.length === 0 ? (
            <div
              className="py-16 text-center rounded-[var(--rl)]"
              style={{ background: "var(--bg2)", border: "1px solid var(--bds)" }}
            >
              <p className="text-sm" style={{ color: "var(--tx3)" }}>No bookings match your search</p>
            </div>
          ) : (
            <div className="flex flex-col gap-5">
              {groups.map((group) => (
                <div key={group.key}>
                  <div className="flex items-baseline gap-2 mb-2 px-1">
                    <h3 className="text-sm font-semibold" style={{ color: "var(--tx)" }}>
                      {group.title}
                    </h3>
                    <span
                      className="text-xs font-semibold px-1.5 py-0.5 rounded-full"
                      style={
                        group.urgent
                          ? { background: "var(--amber-bg)", color: "var(--amber)" }
                          : { background: "var(--bg3)", color: "var(--tx3)" }
                      }
                    >
                      {group.items.length}
                    </span>
                    <span className="text-xs truncate" style={{ color: "var(--tx3)" }}>
                      {group.hint}
                    </span>
                  </div>

                  {/* Phone only: one card per booking. */}
                  <div className="lg:hidden grid md:grid-cols-2 gap-2.5">
                    {group.items.map((booking) => (
                      <MobileBookingCard
                        key={booking.id}
                        booking={booking}
                        urgent={Boolean(group.urgent)}
                        readOnly={readOnly}
                        onOpen={() => setSelectedBookingId(booking.id)}
                        onConfirm={() => updateBooking(booking.id, { status: "confirmed" })}
                      />
                    ))}
                  </div>

                  <div
                    className="max-lg:hidden rounded-[var(--rl)] overflow-hidden"
                    style={{
                      // The one group that needs acting on gets a coloured
                      // edge, so it reads as urgent at a glance rather than
                      // being three identical panels.
                      border: group.urgent ? "1px solid var(--amber)" : "1px solid var(--bds)",
                    }}
                  >
                    <div
                      className="hidden md:grid grid-cols-[1fr_2fr_1fr_1fr_auto] gap-4 px-5 py-3 text-xs font-semibold uppercase tracking-wide"
                      style={{ background: "var(--bg2)", color: "var(--tx3)" }}
                    >
                      <span>Time</span>
                      <span>Customer &amp; Service</span>
                      <span>Staff</span>
                      <span>Status</span>
                      <span />
                    </div>

                    <div className="flex flex-col gap-0.5 p-2" style={{ background: "var(--bg)" }}>
                      {group.items.map((booking) => (
                    <button
                      key={booking.id}
                      className="w-full grid md:grid-cols-[1fr_2fr_1fr_1fr_auto] gap-2 md:gap-4 px-3 py-3 text-left rounded-lg hover:bg-[var(--bg2)] transition-colors items-center"
                      onClick={() => setSelectedBookingId(booking.id)}
                    >
                      <div>
                        <p className="text-xs font-medium" style={{ color: "var(--tx3)" }}>{formatDate(booking.startTime)}</p>
                        <p className="text-sm font-semibold" style={{ color: "var(--tx)" }}>{formatTime(booking.startTime)}</p>
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate" style={{ color: "var(--tx)" }}>{booking.customerName}</p>
                        <p className="text-xs truncate" style={{ color: "var(--tx3)" }}>
                          {booking.services.map((s) => s.name).join(" + ")}
                        </p>
                      </div>
                      <p className="text-sm hidden md:block" style={{ color: "var(--tx2)" }}>
                        {booking.assignedStaffName ?? "Unassigned"}
                      </p>
                      <div className="hidden md:flex">{bookingStatusBadge(booking.status)}</div>
                      <ChevronRight size={16} style={{ color: "var(--tx3)" }} className="hidden md:block" />
                    </button>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {tab === "calendar" && (
        <div>
          {/* Week navigation */}
          <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setWeekOffset((w) => w - 1)}
                className="p-1.5 rounded-[var(--r)] hover:bg-[var(--bg2)] transition-colors"
                style={{ border: "1px solid var(--bds)", color: "var(--tx2)" }}
                aria-label="Previous week"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                onClick={() => setWeekOffset((w) => w + 1)}
                className="p-1.5 rounded-[var(--r)] hover:bg-[var(--bg2)] transition-colors"
                style={{ border: "1px solid var(--bds)", color: "var(--tx2)" }}
                aria-label="Next week"
              >
                <ChevronRight size={16} />
              </button>
              {weekOffset !== 0 && (
                <button
                  onClick={() => setWeekOffset(0)}
                  className="text-xs font-medium px-2.5 py-1.5 rounded-[var(--r)]"
                  style={{ background: "var(--ac-bg)", color: "var(--ac)" }}
                >
                  This week
                </button>
              )}
              <p className="text-sm font-medium ml-1" style={{ color: "var(--tx)" }}>
                {formatWeekDayLabel(weekDates[0])} – {formatWeekDayLabel(weekDates[5])}
              </p>
            </div>
            {outOfGridCount > 0 && (
              <p className="text-xs" style={{ color: "var(--tx3)" }}>
                {outOfGridCount} booking{outOfGridCount === 1 ? "" : "s"} this week outside Mon–Sat, 9am–6pm — see List tab
              </p>
            )}
          </div>

          <div className="overflow-x-auto">
            <div className="rounded-[var(--rl)] overflow-hidden min-w-[600px]" style={{ border: "1px solid var(--bds)" }}>
              <div
                className="grid text-xs font-semibold uppercase tracking-wide"
                style={{ gridTemplateColumns: "60px repeat(6, 1fr)", background: "var(--bg2)", borderBottom: "1px solid var(--bds)" }}
              >
                <div className="px-2 py-3 text-center" style={{ color: "var(--tx3)" }} />
                {weekDates.map((d, i) => {
                  const isToday = toDateKey(d) === todayKey;
                  return (
                    <div key={toDateKey(d)} className="px-2 py-3 text-center" style={{ color: isToday ? "var(--ac)" : "var(--tx3)" }}>
                      <span>{CALENDAR_DAYS[i]}</span>
                      <span className="block font-bold text-sm" style={{ color: isToday ? "var(--ac)" : "var(--tx)" }}>
                        {d.getUTCDate()}
                      </span>
                    </div>
                  );
                })}
              </div>

              {HOURS.map((hour) => (
                <div
                  key={hour}
                  className="grid"
                  style={{ gridTemplateColumns: "60px repeat(6, 1fr)", borderBottom: "1px solid var(--bds)", background: "var(--bg)" }}
                >
                  <div className="px-2 py-3 text-xs text-right pr-3" style={{ color: "var(--tx3)", borderRight: "1px solid var(--bds)" }}>
                    {hour}
                  </div>
                  {weekDates.map((d, di) => {
                    const dayKey = toDateKey(d);
                    const hourInt = hourStringToInt(hour);
                    const cellBookings = calendarBookingsByDateHour.get(`${dayKey}|${hourInt}`) ?? [];
                    const isToday = dayKey === todayKey;

                    return (
                      <div
                        key={dayKey}
                        className="p-1 min-h-[52px] flex flex-col gap-1"
                        style={{
                          borderRight: di < 5 ? "1px solid var(--bds)" : undefined,
                          background: isToday ? "var(--ac-bg)" : undefined,
                        }}
                      >
                        {cellBookings.map((booking) => (
                          <button
                            key={booking.id}
                            onClick={() => setSelectedBookingId(booking.id)}
                            className="w-full text-left px-2 py-1.5 rounded text-xs font-medium truncate"
                            style={{
                              background: booking.status === "confirmed" ? "var(--ac-bg)" : "var(--bds)",
                              color: booking.status === "confirmed" ? "var(--ac)" : "var(--tx2)",
                            }}
                            title={`${booking.customerName} · ${booking.assignedStaffName ?? "Unassigned"}`}
                          >
                            <span className="block truncate">{booking.customerName.split(" ")[0]}</span>
                            {booking.assignedStaffName && (
                              <span className="block font-normal opacity-75 truncate">{booking.assignedStaffName}</span>
                            )}
                          </button>
                        ))}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {selectedBooking && (
        <BookingDrawer
          booking={selectedBooking}
          staff={staff}
          vendorSlug={vendorSlug}
          vendorName={vendorName}
          vendorLocation={vendorLocation}
          readOnly={readOnly}
          onClose={() => setSelectedBookingId(null)}
          onUpdate={updateBooking}
        />
      )}
    </div>
  );
}
