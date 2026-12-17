import type { Metadata } from "next";

// Member pages are never indexed (docs/01, SEO).
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function MemberLayout({ children }: { children: React.ReactNode }) {
  return children;
}
