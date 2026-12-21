"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { consoles } from "@/lib/consoles";
import styles from "./console.module.css";

const entries = [
  { name: "Overview", href: "/" },
  ...consoles.filter(({ shipped }) => shipped).map(({ name, slug }) => ({ name, href: `/consoles/${slug}` })),
];

export function ConsoleNav() {
  const pathname = usePathname();
  const links = (
    <ul className={styles.links}>
      {entries.map(({ name, href }) => (
        <li key={href}>
          <Link href={href} aria-current={pathname === href ? "page" : undefined}>{name}</Link>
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
