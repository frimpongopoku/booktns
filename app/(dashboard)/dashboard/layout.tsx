import type { Metadata, Viewport } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getFeedbackInboxEmail } from "@/lib/feedback";
import { apiServer, ApiError } from "@/lib/api-client.server";
import { storefrontLink } from "@/lib/storefront-link";
import type { StaffMembership } from "@/types";
import Sidebar from "@/components/dashboard/Sidebar";
import MobileNav from "@/components/dashboard/MobileNav";
import { Ban } from "lucide-react";
import PlatformCredit from "@/components/shared/PlatformCredit";

// The browser tab for every dashboard page used to just say "Booktns —
// Beauty Booking for Vendors" (the root layout's default) regardless of
// which shop's dashboard you were in or which page — indistinguishable
// tabs when a staff member has several shops open, or several dashboard
// tabs open at once. vendorName comes straight off the session's JWT
// payload (set at login, see lib/auth.ts), so this costs nothing extra —
// no DB call, just the same cookie read every dashboard page already does.
// Each page.tsx supplies its own `metadata.title` (a plain string, e.g.
// "Bookings") which Next slots into the "%s" below; a page with no title of
// its own falls back to `default`, not the template.
export async function generateMetadata(): Promise<Metadata> {
  const session = await getSession();
  if (!session) return { title: "Dashboard" };
  return {
    title: { template: `%s · ${session.vendorName}`, default: session.vendorName },
  };
}

// Lets the phone shell paint under the notch and home indicator; MobileNav
// and its sheets pad themselves back out with env(safe-area-inset-*), which
// reads as 0 without this. Scoped to the dashboard so the storefront's own
// layout is untouched. Merges with the root layout's themeColor.
export const viewport: Viewport = {
  viewportFit: "cover",
};

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  // Two calls to the NestJS API for the whole dashboard shell — badge
  // counts/vendor state (VendorService.dashboardContext) and every shop
  // this Google account is staff at, for the sidebar switcher
  // (AuthService.memberships). Run together since neither depends on the
  // other's result.
  let dashboardContext;
  let memberships: StaffMembership[];
  try {
    [dashboardContext, memberships] = await Promise.all([
      apiServer<{
        vendor: { slug: string; storefrontPublished: boolean; customDomain: string | null; customDomainVerified: boolean; suspended: boolean; suspendedReason: string | null };
        bookingBadgeCount: number;
        orderBadgeCount: number;
      }>("/vendor/dashboard-context"),
      apiServer<{ memberships: StaffMembership[] }>("/auth/memberships").then((r) => r.memberships),
    ]);
  } catch (err) {
    // A stale or forged cookie verifies locally (getSession above only
    // checks the signature) — the API is what actually re-checks the
    // vendor still exists. 401/404 from it means this session is no longer
    // good for anything.
    if (err instanceof ApiError && (err.status === 401 || err.status === 404)) redirect("/login");
    throw err;
  }
  const { vendor, bookingBadgeCount, orderBadgeCount } = dashboardContext;

  const { url: storefrontUrl, label: storefrontLabel } = storefrontLink(vendor);

  return (
    // h-dvh rather than h-screen: on a phone 100vh is the height with the
    // browser's URL bar collapsed, which put the bottom of every page under
    // it. On desktop the two are the same.
    <div
      className="bk-dash flex h-dvh overflow-hidden"
      style={{
        background: "var(--bg)",
        paddingLeft: "env(safe-area-inset-left, 0px)",
        paddingRight: "env(safe-area-inset-right, 0px)",
      }}
    >
      <Sidebar
        staffName={session.staffName}
        role={session.role}
        vendorName={session.vendorName}
        memberships={memberships}
        currentVendorId={session.vendorId}
        supportEmail={getFeedbackInboxEmail()}
        bookingBadgeCount={bookingBadgeCount}
        orderBadgeCount={orderBadgeCount}
        storefrontUrl={storefrontUrl}
        storefrontLabel={storefrontLabel}
        storefrontPublished={vendor.storefrontPublished}
      />
      {/* flex column so the platform credit at the bottom stays docked to
          the viewport on short pages (Overview with no data, an empty list)
          instead of riding up under the last card. */}
      <main
        className="flex-1 overflow-y-auto overscroll-contain pb-[calc(5.5rem+env(safe-area-inset-bottom,0px))] pt-[env(safe-area-inset-top,0px)] lg:pb-0 lg:pt-0 flex flex-col"
        style={{ background: "var(--bg)" }}
      >
        {/* The vendor's own view of a suspension. Shoppers see a neutral
            "unavailable" page; the reason is surfaced only here, to them. */}
        {vendor.suspended && (
          <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-6">
            <div
              className="flex items-start gap-3 p-4 rounded-[var(--rl)]"
              style={{ background: "rgba(185,28,28,0.08)", border: "1px solid rgba(185,28,28,0.35)" }}
            >
              <Ban size={17} className="mt-0.5 flex-shrink-0" style={{ color: "#B91C1C" }} />
              <div>
                <p className="text-sm font-semibold" style={{ color: "#B91C1C" }}>
                  Your storefront has been suspended
                </p>
                <p className="text-sm mt-1" style={{ color: "var(--tx2)" }}>
                  {vendor.suspendedReason}
                </p>
                <p className="text-xs mt-2" style={{ color: "var(--tx3)" }}>
                  Customers can&apos;t reach your storefront. Your bookings and orders are unaffected and
                  still here. Reply from Settings → Help &amp; Support to sort this out.
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 py-6">
          {children}
        </div>

        <footer className="mt-auto w-full max-w-5xl mx-auto px-4 sm:px-6 pb-8 pt-4">
          <PlatformCredit />
        </footer>
      </main>
      <MobileNav
        bookingBadgeCount={bookingBadgeCount}
        orderBadgeCount={orderBadgeCount}
        role={session.role}
        vendorName={session.vendorName}
        storefrontUrl={storefrontUrl}
      />
    </div>
  );
}
