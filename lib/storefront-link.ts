import { SITE_URL } from "@/lib/site";

// The vendor's public storefront address, for the dashboard to link to and
// share. A custom domain only counts once verified — before that the
// platform URL is the one that actually resolves. `label` is the short form
// for display (no scheme).
export function storefrontLink(vendor: {
  slug: string;
  customDomain: string | null;
  customDomainVerified: boolean;
}): { url: string; label: string } {
  if (vendor.customDomain && vendor.customDomainVerified) {
    return { url: `https://${vendor.customDomain}`, label: vendor.customDomain };
  }
  return {
    url: `${SITE_URL}/${vendor.slug}`,
    label: `${SITE_URL.replace(/^https?:\/\//, "")}/${vendor.slug}`,
  };
}
