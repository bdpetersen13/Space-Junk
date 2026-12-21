"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { consoles } from "@/lib/consoles";

type PanelViewLinkProps = {
  href: string;
  className?: string;
  title?: string;
  children: ReactNode;
};

// Share the current query between a panel's dashboard and expanded routes.
export function PanelViewLink({ href, ...props }: PanelViewLinkProps) {
  const query = new URLSearchParams(useSearchParams().toString());
  const [pathname, targetQuery] = href.split("?", 2);
  for (const [key, value] of new URLSearchParams(targetQuery)) query.set(key, value);
  return <Link href={query.size ? `${pathname}?${query}` : pathname} prefetch={false} {...props} />;
}

export function ExpandedPanelBackLink() {
  const from = useSearchParams().get("from");
  const parent = consoles.find(({ slug, shipped }) => shipped && slug === from);
  return (
    <PanelViewLink className="expanded-back" href={parent ? `/consoles/${parent.slug}` : "/"}>
      <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="m7 3-5 5 5 5M2 8h12" />
      </svg>
      {parent ? `Back to ${parent.name}` : "Back to dashboard"}
    </PanelViewLink>
  );
}
