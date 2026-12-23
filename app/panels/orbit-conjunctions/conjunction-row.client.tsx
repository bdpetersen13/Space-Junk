"use client";

import { useState, type ReactNode } from "react";
import { OrbitGlyph } from "@/components/orbit/orbit-glyph";
import { useOrbitFieldContext } from "@/components/orbit/orbit-field-context.client";
import shared from "@/components/orbit/support-panel.module.css";
import styles from "./orbit-conjunctions.module.css";

export function ConjunctionRow({ ids, names, tca, label, children }: {
  ids: [number, number];
  names: [string, string];
  tca: number;
  label: ReactNode;
  children: ReactNode;
}) {
  const { snapshot, selectObjects } = useOrbitFieldContext();
  const [missing, setMissing] = useState(false);

  function showPair() {
    const loaded = ids.every((id) => snapshot.objects.some((object) => object.id === id));
    setMissing(!loaded);
    if (loaded) selectObjects(ids, tca);
  }

  const href = `https://celestrak.org/socrates/table-socrates.php?CATNR=${ids.join(",")}&ORDER=MINRANGE&MAX=25`;
  return (
    <tr className={styles.pair} onClick={({ target }) => {
      if (target instanceof Element && !target.closest("button, a, [tabindex]")) showPair();
    }}>
      <th scope="row" className={styles.objects}>
        {label}
        <button type="button" className={shared.action} onClick={showPair}>
          <OrbitGlyph name="conjunction" /> Locate pair<span className="sr-only"> · {names.join(" and ")}</span>
        </button>
        {" · "}<a href={href}>SOCRATES<span className="sr-only"> · {names.join(" and ")}</span></a>
        {missing && <p role="status" className={shared.muted}>Object not in the loaded sets</p>}
      </th>
      {children}
    </tr>
  );
}
