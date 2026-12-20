"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOut } from "firebase/auth";
import { ChevronRight, LogOut, MessageSquare, Moon } from "lucide-react";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import FeedbackButton from "@/components/shared/FeedbackButton";
import { useTheme } from "@/components/shared/ThemeProvider";
import VendorSwitcher from "@/components/dashboard/VendorSwitcher";
import QrCodeCard from "@/components/dashboard/QrCodeCard";
import BottomSheet, { useSheet } from "@/components/dashboard/BottomSheet";
import ShareStorefrontButton from "@/components/dashboard/ShareStorefrontButton";
import { RowGroup, ToneIcon } from "@/components/dashboard/MobileRow";
import { mobileNavLayout } from "@/components/dashboard/mobile-nav-items";
import { getFirebaseAuth } from "@/lib/firebase-client";
import type { StaffMembership, StaffRole } from "@/types";

interface MoreMenuProps {
  vendorName: string;
  vendorSlug: string;
  vendorLogoUrl: string | null;
  storefrontUrl: string;
  storefrontLabel: string;
  storefrontPublished: boolean;
  memberships: StaffMembership[];
  currentVendorId: string;
  staffName: string;
  supportEmail: string;
  role: StaffRole;
  orderBadgeCount: number;
}

// The phone dashboard's More tab: the shop card (where the sidebar's
// storefront link lives on a phone), every page that isn't in the tab bar
// in labelled groups, and the account actions the sidebar footer holds.
export default function MoreMenu({
  vendorName,
  vendorSlug,
  vendorLogoUrl,
  storefrontUrl,
  storefrontLabel,
  storefrontPublished,
  memberships,
  currentVendorId,
  staffName,
  supportEmail,
  role,
  orderBadgeCount,
}: MoreMenuProps) {
  const router = useRouter();
  const sheet = useSheet<"qr" | "shops">();
  const [confirmingLogout, setConfirmingLogout] = useState(false);
  const { moreGroups } = mobileNavLayout(role);
  const canSwitch = memberships.length > 1;

  const handleLogout = async () => {
    // Our session cookie is the only session — DELETE just clears it.
    await fetch("/api/auth/session", { method: "DELETE" });
    await signOut(getFirebaseAuth()).catch(() => {});
    router.push("/login");
  };

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-[28px]/[34px] font-bold tracking-tight px-1" style={{ color: "var(--tx)" }}>
        More
      </h1>

      <section className="rounded-[22px] p-4" style={{ background: "var(--tx)", color: "var(--bg)" }}>
        <div className="flex items-center gap-3">
          <span
            className="w-11 h-11 rounded-[13px] overflow-hidden flex items-center justify-center text-lg font-bold flex-shrink-0"
            style={{ background: "var(--ac)", color: "white" }}
            aria-hidden="true"
          >
            {vendorLogoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={vendorLogoUrl} alt="" className="w-full h-full object-cover" />
            ) : (
              vendorName[0]?.toUpperCase()
            )}
          </span>
          <span className="flex-1 min-w-0">
            <span className="block font-semibold truncate">{vendorName}</span>
            <span className="block text-[13px] truncate opacity-75">
              {storefrontPublished ? storefrontLabel : "Not published yet — preview only"}
            </span>
          </span>
          {canSwitch && (
            <button
              type="button"
              onClick={() => sheet.show("shops")}
              className="bk-press h-11 px-3.5 rounded-full text-[13px] font-semibold flex-shrink-0"
              style={{ border: "1px solid color-mix(in srgb, var(--bg) 30%, transparent)" }}
            >
              Switch
            </button>
          )}
        </div>
        <div className="grid grid-cols-3 gap-2 mt-3.5">
          <a
            href={storefrontUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="bk-press h-11 rounded-[12px] flex items-center justify-center text-[13px] font-semibold"
            style={{ background: "color-mix(in srgb, var(--bg) 14%, transparent)" }}
          >
            {storefrontPublished ? "Open shop" : "Preview"}
          </a>
          <ShareStorefrontButton url={storefrontUrl} vendorName={vendorName} variant="tile" />
          <button
            type="button"
            onClick={() => sheet.show("qr")}
            className="bk-press h-11 rounded-[12px] flex items-center justify-center text-[13px] font-semibold"
            style={{ background: "color-mix(in srgb, var(--bg) 14%, transparent)" }}
          >
            QR code
          </button>
        </div>
      </section>

      {moreGroups.map((group) => (
        <RowGroup key={group.title} title={group.title}>
          {group.items.map((item) => (
            <Link key={item.href} href={item.href} className="bk-row flex items-center gap-3 min-h-[52px] px-3.5">
              <ToneIcon icon={item.icon} tone={item.tone} />
              <span className="flex-1 text-[15px] font-medium" style={{ color: "var(--tx)" }}>
                {item.label}
              </span>
              {item.countsOrders && orderBadgeCount > 0 && (
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full text-white" style={{ background: "var(--ac)" }}>
                  {orderBadgeCount} new
                </span>
              )}
              <ChevronRight size={16} className="flex-shrink-0" style={{ color: "var(--tx3)" }} />
            </Link>
          ))}
        </RowGroup>
      ))}

      <RowGroup title="You">
        <DarkModeRow />
        <FeedbackButton
          source="dashboard"
          supportEmail={supportEmail}
          knownSender
          renderTrigger={(open) => (
            <button type="button" onClick={open} className="bk-row flex items-center gap-3 min-h-[52px] px-3.5 text-left">
              <ToneIcon icon={MessageSquare} tone="neutral" />
              <span className="flex-1 text-[15px] font-medium" style={{ color: "var(--tx)" }}>Give feedback</span>
            </button>
          )}
        />
        <button
          type="button"
          onClick={() => setConfirmingLogout(true)}
          className="bk-row flex items-center gap-3 min-h-[56px] px-3.5 text-left"
        >
          <ToneIcon icon={LogOut} tone="neutral" />
          <span className="flex-1 min-w-0">
            <span className="block text-[15px] font-medium" style={{ color: "#B91C1C" }}>Log out</span>
            <span className="block text-xs truncate" style={{ color: "var(--tx3)" }}>Signed in as {staffName}</span>
          </span>
        </button>
      </RowGroup>

      {sheet.open === "qr" && (
        <BottomSheet label="QR code" title="Your QR code" closing={sheet.closing} onClose={sheet.close}>
          <QrCodeCard slug={vendorSlug} vendorName={vendorName} published={storefrontPublished} />
        </BottomSheet>
      )}

      {sheet.open === "shops" && (
        <BottomSheet label="Switch shop" title="Your shops" closing={sheet.closing} onClose={sheet.close}>
          <div className="bk-group">
            <VendorSwitcher memberships={memberships} currentVendorId={currentVendorId} variant="inline" />
          </div>
        </BottomSheet>
      )}

      {confirmingLogout && (
        <ConfirmDialog
          title="Log out"
          message="Are you sure you want to log out?"
          confirmLabel="Log out"
          danger
          onConfirm={handleLogout}
          onCancel={() => setConfirmingLogout(false)}
        />
      )}
    </div>
  );
}

function DarkModeRow() {
  const { theme, setTheme } = useTheme();
  const isDark = theme === "dark";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      onClick={() => setTheme(isDark ? "light" : "dark")}
      className="bk-row flex items-center gap-3 min-h-[52px] px-3.5 text-left"
    >
      <ToneIcon icon={Moon} tone="neutral" />
      <span className="flex-1 text-[15px] font-medium" style={{ color: "var(--tx)" }}>Dark mode</span>
      <span
        className="relative w-[46px] h-7 rounded-full transition-colors duration-200 flex-shrink-0"
        style={{ background: isDark ? "var(--ac)" : "var(--bg3)" }}
        aria-hidden="true"
      >
        <span
          className="absolute top-0.5 left-0.5 w-6 h-6 rounded-full bg-white shadow transition-transform duration-200"
          style={{ transform: isDark ? "translateX(18px)" : "translateX(0)", transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)" }}
        />
      </span>
    </button>
  );
}
