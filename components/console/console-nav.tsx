"use client";

import { usePathname } from "next/navigation";
import { PanelViewLink } from "@/components/dashboard/panel-view-link.client";
import { consoles } from "@/lib/consoles";
import styles from "./console.module.css";

const entries = [
  { name: "Overview", href: "/" },
  ...consoles.filter(({ shipped }) => shipped).map(({ name, slug }) => ({ name, href: `/consoles/${slug}` })),
];

export function ConsoleNav() {
  const pathname = usePathname();
  if (entries.length === 1) return null;

  const links = (
    <ul className={styles.links}>
      {entries.map(({ name, href }) => (
        <li key={href}>
          <PanelViewLink href={href} aria-current={pathname === href ? "page" : undefined}>{name}</PanelViewLink>
        </li>
      ))}
    </ul>
  );
  return (
    <nav className={styles.navigation} aria-label="Consoles">
      <div className={styles.desktopLinks}>{links}</div>
      <details className={styles.menu}>
        <summary>Consoles</summary>
        {links}
      </details>
    </nav>
  );
}
