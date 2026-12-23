import type { Metadata } from "next";
import { connection } from "next/server";
import { OrbitFieldPanel } from "./panel";

export const metadata: Metadata = { title: "The Junkyard | Space Junk" };

export default async function ExpandedOrbitField() {
  await connection();
  return <OrbitFieldPanel view="expanded" />;
}
