"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { House, CalendarDays, LayoutGrid, Plus, ChevronRight, type LucideIcon } from "lucide-react";
import type { StaffRole } from "@/types";
import BottomSheet, { useSheet } from "@/components/dashboard/BottomSheet";
import ShareStorefrontButton from "@/components/dashboard/ShareStorefrontButton";
import { ToneIcon } from "@/components/dashboard/MobileRow";
import { createActions, mobileNavLayout } from "@/components/dashboard/mobile-nav-items";

// The phone dashboard's tab bar (below lg; Sidebar.tsx covers lg and up and
// nothing here renders there): Home, Bookings, a raised + that opens the
// Create sheet, one shop-specific tab, and More (/dashboard/more, which
// holds every other page plus the storefront link and account actions).
// What goes where lives in mobile-nav-items.ts.

interface MobileNavProps {
  bookingBadgeCount?: number;
  orderBadgeCount?: number;
  role: StaffRole;
  vendorName: string;
  storefrontUrl: string;
}

export default function MobileNav({
  bookingBadgeCount = 0,
  orderBadgeCount = 0,
  role,
  vendorName,
  storefrontUrl,
}: MobileNavProps) {
  const pathname = usePathname();
  const sheet = useSheet<"create">();

  const isActive = (href: string) => {
    if (href === "/dashboard") return pathname === "/dashboard";
    return pathname.startsWith(href);
  };

  const { shopTab, moreHrefs } = mobileNavLayout(role);
  const actions = createActions(role);
  const moreActive = isActive("/dashboard/more") || moreHrefs.some(isActive);
  const shopTabBadge = shopTab?.countsOrders ? orderBadgeCount : 0;
  // Orders' badge rides on More when Orders isn't a tab of its own.
  const moreBadge = !shopTab?.countsOrders && moreHrefs.includes("/dashboard/orders") ? orderBadgeCount : 0;
  const columns = 3 + (shopTab ? 1 : 0) + (actions.length > 0 ? 1 : 0);
  const createOpen = sheet.isOpen("create");

  return (
    <>
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bk-tabbar"
        aria-label="Dashboard"
        style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
      >
        <div className="grid h-[60px] px-1" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
          <TabLink href="/dashboard" label="Home" icon={House} active={isActive("/dashboard")} />
          <TabLink
            href="/dashboard/bookings"
            label="Bookings"
            icon={CalendarDays}
            active={isActive("/dashboard/bookings")}
            badge={bookingBadgeCount}
          />

          {actions.length > 0 && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => (createOpen ? sheet.close() : sheet.show("create"))}
                aria-haspopup="dialog"
                aria-expanded={createOpen}
                aria-label="Create new"
                className="bk-fab -mt-5 w-14 h-14 rounded-full flex items-center justify-center text-white"
                data-open={createOpen}
              >
                <Plus size={26} strokeWidth={2.4} className="bk-fab-icon" />
              </button>
            </div>
          )}

          {shopTab && (
            <TabLink href={shopTab.href} label={shopTab.label} icon={shopTab.icon} active={isActive(shopTab.href)} badge={shopTabBadge} />
          )}

          <TabLink href="/dashboard/more" label="More" icon={LayoutGrid} active={moreActive} badge={moreBadge} />
        </div>
      </nav>

      {sheet.open === "create" && (
        <BottomSheet label="Create new" title="Create" closing={sheet.closing} onClose={sheet.close}>
          <div className="bk-group">
            {actions.map((action) => (
              <Link
                key={action.href}
                href={action.href}
                onClick={sheet.dismiss}
                className="bk-row flex items-center gap-3 min-h-[62px] px-3.5 py-2"
              >
                <ToneIcon icon={action.icon} tone={action.tone} size="lg" />
                <span className="flex-1 min-w-0">
                  <span className="block text-[15px] font-semibold" style={{ color: "var(--tx)" }}>{action.label}</span>
                  <span className="block text-[13px] truncate" style={{ color: "var(--tx3)" }}>{action.hint}</span>
                </span>
                <ChevronRight size={16} className="flex-shrink-0" style={{ color: "var(--tx3)" }} />
              </Link>
            ))}
          </div>
          <div className="mt-3">
            <ShareStorefrontButton url={storefrontUrl} vendorName={vendorName} variant="row" />
          </div>
        </BottomSheet>
      )}
    </>
  );
}

function TabLink({
  href,
  label,
  icon: Icon,
  active,
  badge = 0,
}: {
  href: string;
  label: string;
  icon: LucideIcon;
  active: boolean;
  badge?: number;
}) {
  return (
    <Link href={href} aria-current={active ? "page" : undefined} className="bk-tab" data-active={active}>
      <span className="bk-tab-icon relative">
        <Icon size={23} strokeWidth={active ? 2.2 : 1.9} />
        {badge > 0 && (
          <span
            className="absolute -top-1.5 left-[15px] min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-semibold leading-[18px] text-center text-white tabular-nums"
            style={{ background: "var(--ac)", boxShadow: "0 0 0 2px var(--bg2)" }}
          >
            {badge > 99 ? "99+" : badge}
          </span>
        )}
      </span>
      <span className="max-w-full truncate px-0.5">{label}</span>
    </Link>
  );
}
