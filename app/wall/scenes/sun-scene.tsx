import { getSolarImages } from "@/app/panels/sun-imagery/data";
import { StatusChip } from "@/components/console/status-chip";
import { KpGauge } from "@/components/space-weather/kp-gauge";
import { getFlaresLatest, getKp1m, getScales } from "@/lib/server/sources/swpc";
import { kpStaleAfterMs } from "@/lib/sources/swpc/kp";
import { kpBand, kpHeadline, scaleWords } from "@/lib/sources/swpc/kp-bands";
import { scaleKeys } from "@/lib/sources/swpc/scales";
import styles from "../wall.module.css";
import { WallSceneError, WallSceneFrame } from "./scene-frame";
import { WallSolarImage } from "./wall-solar-image.client";

const scaleTitles = {
  R: "Radio blackouts",
  S: "Radiation storms",
  G: "Geomagnetic storms",
} as const;

export async function SunScene({ now }: { now: Date }) {
  const [kp, scales, flare] = await Promise.all([
    getKp1m(),
    getScales(),
    getFlaresLatest(),
  ]);
  const solarImage = getSolarImages(now)[0]!;

  if (kp.status === "error") {
    return (
      <WallSceneFrame
        title="Sun"
        kicker="Space weather from the Sun to Earth"
        patch="/assets/mission-patches/space-weather.webp"
        state="error"
      >
        <WallSceneError title="Space weather unavailable" error={kp} />
      </WallSceneFrame>
    );
  }

  const officialG = scales.status === "ready" ? scales.data.current.levels.G : null;
  const stale = now.getTime() - kp.data.at > kpStaleAfterMs;
  const headline = kpHeadline(kp.data.kp, officialG);

  return (
    <WallSceneFrame
      title="Sun"
      kicker="Space weather from the Sun to Earth"
      patch="/assets/mission-patches/space-weather.webp"
      source="NOAA SWPC · NASA SDO"
      observedAt={kp.data.at}
      retrievedAt={kp.retrievedAt}
      stale={stale}
      state="ready"
    >
      <div className={styles.sunLayout}>
        <WallSolarImage
          src={solarImage.src}
          alt={solarImage.alt}
          title={solarImage.title}
        />

        <div className={styles.list}>
          <p className={styles.headline}>{headline}</p>
          <div className={styles.gaugeWrap}>
            <KpGauge value={kp.data.kp} band={kpBand(kp.data.kp)} stale={stale} />
          </div>

          {scales.status === "ready" && (
            <div className={styles.gridThree}>
              {scaleKeys.map((key) => {
                const level = scales.data.current.levels[key];
                return (
                  <div key={key} className={styles.statBox}>
                    <p className={styles.statLabel}>{scaleTitles[key]}</p>
                    <div>
                      {level !== null ? (
                        <StatusChip
                          label={`${key}${level}`}
                          level={level}
                          word={scaleWords[level]}
                        />
                      ) : (
                        "—"
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {flare.status === "ready" && (
            <p className={styles.subheadline}>
              Latest GOES X-ray flare: {flare.data.maxClass}
            </p>
          )}
        </div>
      </div>
    </WallSceneFrame>
  );
}
