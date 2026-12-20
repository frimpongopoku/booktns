import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { apiServer } from "@/lib/api-client.server";
import { getFeedbackInboxEmail } from "@/lib/feedback";
import { storefrontLink } from "@/lib/storefront-link";
import type { StaffMembership } from "@/types";
import MoreMenu from "@/components/dashboard/MoreMenu";

export const metadata: Metadata = { title: "More" };

interface DashboardContext {
  vendor: {
    slug: string;
    storefrontPublished: boolean;
    customDomain: string | null;
    customDomainVerified: boolean;
  };
  orderBadgeCount: number;
}

// The phone dashboard's More tab (see components/dashboard/MobileNav.tsx).
// Every role can open it — it's where the storefront link and Log out live
// on a phone. On desktop the sidebar already holds all of it, so a wide
// screen that lands here just gets pointed back.
export default async function MorePage() {
  const session = await getSession();
  if (!session) redirect("/login");

  // The same two calls the dashboard layout makes; the layout can't hand
  // its results to a page, and they're cheap.
  const [context, memberships] = await Promise.all([
    apiServer<DashboardContext>("/vendor/dashboard-context"),
    apiServer<{ memberships: StaffMembership[] }>("/auth/memberships").then((r) => r.memberships),
  ]);
  const { url, label } = storefrontLink(context.vendor);
  const current = memberships.find((m) => m.vendorId === session.vendorId);

  return (
    <>
      <div className="lg:hidden">
        <MoreMenu
          vendorName={session.vendorName}
          vendorSlug={context.vendor.slug}
          vendorLogoUrl={current?.vendorLogoUrl ?? null}
          storefrontUrl={url}
          storefrontLabel={label}
          storefrontPublished={context.vendor.storefrontPublished}
          memberships={memberships}
          currentVendorId={session.vendorId}
          staffName={session.staffName}
          supportEmail={getFeedbackInboxEmail()}
          role={session.role}
          orderBadgeCount={context.orderBadgeCount}
        />
      </div>
      <div className="hidden lg:block py-16 text-center">
        <p className="text-sm" style={{ color: "var(--tx2)" }}>
          Everything from this page is in the sidebar on a larger screen.
        </p>
        <Link href="/dashboard" className="inline-block mt-3 text-sm font-medium" style={{ color: "var(--ac)" }}>
          Back to Overview
        </Link>
      </div>
    </>
  );
}
