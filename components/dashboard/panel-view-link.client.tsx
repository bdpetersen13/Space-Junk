"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { ComponentProps } from "react";
import { consoles } from "@/lib/consoles";

type PanelViewLinkProps = Pick<ComponentProps<typeof Link>,
  "aria-current" | "aria-label" | "className" | "title" | "children"
> & {
  href: string;
};

// Share the current query between Overview, consoles, and expanded panels.
export function PanelViewLink({ href, ...props }: PanelViewLinkProps) {
  const query = new URLSearchParams(useSearchParams().toString());
  const [withoutHash, hash] = href.split("#", 2);
  const [pathname, targetQuery] = withoutHash.split("?", 2);
  for (const [key, value] of new URLSearchParams(targetQuery)) query.set(key, value);
  const base = query.size ? `${pathname}?${query}` : pathname;
  return <Link href={hash !== undefined ? `${base}#${hash}` : base} prefetch={false} {...props} />;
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
