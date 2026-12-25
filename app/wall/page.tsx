import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { ObservatoryBackground } from "@/components/dashboard/observatory-background";
import { resolveWallConfig, type WallSceneSlug } from "@/lib/sources/wall/params";
import { WallRotation, type WallSceneEntry } from "./rotation.client";
import { DeepSpaceScene } from "./scenes/deep-space-scene";
import { EarthScene } from "./scenes/earth-scene";
import { LaunchesCrewScene } from "./scenes/launches-crew-scene";
import { NearEarthScene } from "./scenes/near-earth-scene";
import { OrbitScene } from "./scenes/orbit-scene";
import { OverviewScene } from "./scenes/overview-scene";
import { WallSceneLoading } from "./scenes/scene-frame";
import { SkyScene } from "./scenes/sky-scene";
import { SunScene } from "./scenes/sun-scene";
import styles from "./wall.module.css";

export const metadata: Metadata = { title: "Wall mode | Space Junk" };
export const fetchCache = "default-cache";

const SCENE_META: Record<WallSceneSlug, { title: string; patch: string }> = {
  overview: { title: "Overview", patch: "/assets/mission-patches/overview.webp" },
  orbit: { title: "Orbit", patch: "/assets/mission-patches/orbit.webp" },
  earth: { title: "Earth", patch: "/assets/mission-patches/earth-events.webp" },
  sun: { title: "Sun", patch: "/assets/mission-patches/space-weather.webp" },
  "near-earth": {
    title: "Near-Earth",
    patch: "/assets/mission-patches/near-earth-objects.webp",
  },
  "deep-space": { title: "Deep Space", patch: "/assets/mission-patches/deep-space.webp" },
  "launches-crew": {
    title: "Launches & Crew",
    patch: "/assets/mission-patches/launches-crew.webp",
  },
  sky: { title: "Sky", patch: "/assets/mission-patches/sky.webp" },
};

function renderWallScene(slug: WallSceneSlug, now: Date): ReactNode {
  switch (slug) {
    case "overview":
      return <OverviewScene now={now} />;
    case "orbit":
      return <OrbitScene />;
    case "earth":
      return <EarthScene now={now} />;
    case "sun":
      return <SunScene now={now} />;
    case "near-earth":
      return <NearEarthScene now={now} />;
    case "deep-space":
      return <DeepSpaceScene now={now} />;
    case "launches-crew":
      return <LaunchesCrewScene now={now} />;
    case "sky":
      return <SkyScene now={now} />;
  }
}

export default async function WallModePage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await connection();
  const now = new Date();
  const resolvedParams = await searchParams;
  const config = resolveWallConfig({
    interval: resolvedParams.interval,
    scenes: resolvedParams.scenes,
  });

  const sceneEntries: WallSceneEntry[] = config.scenes.map(({ slug, durationSeconds }) => {
    const meta = SCENE_META[slug];
    return {
      slug,
      title: meta.title,
      durationSeconds,
      content: (
        <Suspense fallback={<WallSceneLoading title={meta.title} patch={meta.patch} />}>
          {renderWallScene(slug, now)}
        </Suspense>
      ),
    };
  });

  return (
    <div className={`dashboard ${styles.wallPage}`}>
      <ObservatoryBackground />
      <WallRotation scenes={sceneEntries} initialTimeIso={now.toISOString()} />
    </div>
  );
}
