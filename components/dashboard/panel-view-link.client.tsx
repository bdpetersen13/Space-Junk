"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";

type PanelViewLinkProps = {
  href: string;
  className?: string;
  title?: string;
  children: ReactNode;
};

// Share the current query between a panel's dashboard and expanded routes.
export function PanelViewLink({ href, ...props }: PanelViewLinkProps) {
  const query = useSearchParams().toString();
  return <Link href={query ? `${href}?${query}` : href} prefetch={false} {...props} />;
}
