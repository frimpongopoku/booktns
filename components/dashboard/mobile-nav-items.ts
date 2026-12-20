import {
  ShoppingBag,
  Package,
  Wallet,
  Settings,
  Users,
  Scissors,
  Images,
  Video,
  UserPlus,
  Upload,
  type LucideIcon,
} from "lucide-react";
import type { StaffRole } from "@/types";

// What the phone shell (below lg) shows where. Shared by MobileNav (the tab
// bar and its + sheet) and MoreMenu (the More tab), so a page can never be
// in the tab bar and in More at once, or in neither.
//
// Role gating mirrors Sidebar.tsx. The page guards are the enforcement;
// this only avoids advertising doors that won't open.

export type Tone = "accent" | "amber" | "green" | "neutral";

export const TONES: Record<Tone, { bg: string; fg: string }> = {
  accent: { bg: "var(--ac-bg)", fg: "var(--ac)" },
  amber: { bg: "var(--amber-bg)", fg: "var(--amber)" },
  green: { bg: "var(--green-bg)", fg: "var(--green)" },
  neutral: { bg: "var(--bg3)", fg: "var(--tx2)" },
};

export interface MobileDestination {
  label: string;
  href: string;
  icon: LucideIcon;
  roles: StaffRole[];
  group: string;
  tone: Tone;
  // Shows the order badge count next to it.
  countsOrders?: boolean;
}

export interface CreateAction {
  label: string;
  hint: string;
  href: string;
  icon: LucideIcon;
  tone: Tone;
}

const MANAGERS: StaffRole[] = ["Owner", "Management"];
const OWNER: StaffRole[] = ["Owner"];

const DESTINATIONS: MobileDestination[] = [
  { label: "Orders", href: "/dashboard/orders", icon: ShoppingBag, roles: MANAGERS, group: "Business", tone: "green", countsOrders: true },
  { label: "Services", href: "/dashboard/services", icon: Scissors, roles: MANAGERS, group: "Your shop", tone: "accent" },
  { label: "Products", href: "/dashboard/products", icon: Package, roles: MANAGERS, group: "Your shop", tone: "amber" },
  { label: "Gallery", href: "/dashboard/media", icon: Images, roles: MANAGERS, group: "Your shop", tone: "green" },
  { label: "Videos", href: "/dashboard/videos", icon: Video, roles: MANAGERS, group: "Your shop", tone: "neutral" },
  { label: "Get paid", href: "/dashboard/payments", icon: Wallet, roles: OWNER, group: "Business", tone: "green" },
  { label: "Staff", href: "/dashboard/staff", icon: Users, roles: OWNER, group: "Business", tone: "accent" },
  { label: "Settings", href: "/dashboard/settings", icon: Settings, roles: OWNER, group: "Business", tone: "neutral" },
];

// Orders is the one tab between the + and More — what a shop opens most
// after its bookings. Service staff get no such tab (and no +).
const SHOP_TAB_HREF = "/dashboard/orders";

export function mobileNavLayout(role: StaffRole): {
  shopTab: MobileDestination | null;
  moreGroups: { title: string; items: MobileDestination[] }[];
  moreHrefs: string[];
} {
  const visible = DESTINATIONS.filter((d) => d.roles.includes(role));
  const shopTab = role === "Service" ? null : (visible.find((d) => d.href === SHOP_TAB_HREF) ?? null);
  const rest = visible.filter((d) => d !== shopTab);
  const groupOrder = [...new Set(rest.map((d) => d.group))];
  return {
    shopTab,
    moreGroups: groupOrder.map((title) => ({ title, items: rest.filter((d) => d.group === title) })),
    moreHrefs: rest.map((d) => d.href),
  };
}

// Every "add" action, each deep-linking into its page's form (?new=1, see
// hooks/useOpenOnParam.ts). Empty for Service staff, who can't create
// anything — the + button hides itself then.
export function createActions(role: StaffRole): CreateAction[] {
  if (role === "Service") return [];
  return [
    { label: "Add a service", hint: "Something customers can book", href: "/dashboard/services?new=1", icon: Scissors, tone: "accent" },
    { label: "Add a product", hint: "Something customers can buy", href: "/dashboard/products?new=1", icon: Package, tone: "amber" },
    { label: "Upload photos", hint: "Add to your gallery", href: "/dashboard/media?new=1", icon: Upload, tone: "green" },
    { label: "Add a video", hint: "Link a video of your work", href: "/dashboard/videos?new=1", icon: Video, tone: "neutral" },
    ...(role === "Owner"
      ? [{ label: "Add a staff member", hint: "Let someone else sign in to this shop", href: "/dashboard/staff?new=1", icon: UserPlus, tone: "neutral" } as CreateAction]
      : []),
  ];
}
