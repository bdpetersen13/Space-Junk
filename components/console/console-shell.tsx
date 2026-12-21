import Image from "next/image";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { consoles } from "@/lib/consoles";
import styles from "./console.module.css";

type ConsoleShellProps = {
  slug: (typeof consoles)[number]["slug"];
  children: ReactNode;
  sources: readonly { name: string; href: string }[];
};

export function ConsoleShell({ slug, children, sources }: ConsoleShellProps) {
  const definition = consoles.find((entry) => entry.slug === slug);
  if (!definition) notFound();

  return (
    <main>
      <header className={styles.consoleHeading}>
        <Image src={definition.patch} alt="" width={56} height={56} />
        <div>
          <h1>{definition.name}</h1>
          <p>{definition.descriptor}</p>
        </div>
      </header>
      <div className="console-grid">{children}</div>
      {sources.length > 0 && (
        <footer className={styles.attribution}>
          <h2>Data sources</h2>
          <ul>
            {sources.map(({ name, href }) => <li key={href}><a href={href}>{name}</a></li>)}
          </ul>
        </footer>
      )}
    </main>
  );
}
