export function swpcProduct(path: string, now = Date.now()): unknown {
  const minute = 60_000;
  const day = 86_400_000;
  const hour = 60 * minute;
  const time = (value: number) => new Date(value).toISOString();
  const date = (value: number) => time(value).slice(0, 10);
  const month = (offset: number) => {
    const today = new Date(now);
    return new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + offset, 1)).toISOString().slice(0, 7);
  };
  const current = time(now - 4 * minute);
  const threeHour = 3 * hour;
  const block = Math.floor(now / threeHour) * threeHour;
  const scale = { Scale: "0", Text: "none" };
  const flare = {
    time_tag: current, satellite: 18, current_class: "A9.9", current_ratio: 0.1, current_int_xrlong: 9.9e-8,
    begin_time: time(now - 72 * minute), begin_class: "B1.1", max_time: time(now - hour),
    max_class: "B2.7", max_xrlong: 2.7e-7, end_time: time(now - 45 * minute), end_class: "B1.0",
    max_ratio_time: "Unk", max_ratio: null,
  };
  const shortSeries = [now - 60 * minute, now - 24 * minute, now - 4 * minute];

  switch (path) {
    case "products/noaa-scales.json":
      return Object.fromEntries([-1, 0, 1, 2, 3].map((offset) => [
        String(offset), {
          DateStamp: date(now + offset * day), TimeStamp: "00:00:00",
          R: { ...scale, MinorProb: null, MajorProb: null }, S: { ...scale, Prob: null },
          G: offset === 1 ? { Scale: "1", Text: "minor" } : scale,
        },
      ]));
    case "json/planetary_k_index_1m.json":
      return [{ time_tag: current.slice(0, -1), kp_index: 2, estimated_kp: 1.67, kp: "2M" }];
    case "products/noaa-planetary-k-index.json":
      return [{ time_tag: time(block - threeHour).slice(0, -1), Kp: 1.67, a_running: 6, station_count: 7 }];
    case "products/noaa-planetary-k-index-forecast.json":
      return Array.from({ length: 24 }, (_, index) => ({
        time_tag: time(block + index * threeHour).slice(0, -1),
        kp: index === 10 ? 4.67 : 1.67,
        observed: index === 0 ? "estimated" : "predicted",
        noaa_scale: index === 10 ? "G1" : null,
      }));
    case "products/summary/solar-wind-speed.json":
      return [{ time_tag: current, proton_speed: 395 }];
    case "products/summary/solar-wind-mag-field.json":
      return [{ time_tag: current, bt: 4, bz_gsm: -1 }];
    case "products/summary/10cm-flux.json":
      return [{ time_tag: current, flux: 84 }];
    case "json/goes/primary/xrays-1-day.json":
    case "json/goes/primary/xrays-7-day.json":
      return shortSeries.flatMap((value, index) =>
        ["0.1-0.8nm", "0.05-0.4nm"].map((energy) => ({
          time_tag: time(value), energy, flux: index === 0 ? 2.7e-7 : 9.9e-8,
          satellite: 18, observed_flux: 9.9e-8, electron_correction: 0, electron_contaminaton: false,
        })),
      );
    case "json/goes/primary/xray-flares-latest.json":
    case "json/goes/primary/xray-flares-7-day.json":
      return [flare];
    case "json/rtsw/rtsw_wind_1m.json":
      return shortSeries.map((value, index) => ({
        time_tag: time(value), active: true, source: index < 2 ? "ACE" : "SOLAR1",
        proton_speed: 390 + index * 5, proton_density: 4 + index, proton_temperature: 12_000,
      }));
    case "json/rtsw/rtsw_mag_1m.json":
      return shortSeries.map((value, index) => ({
        time_tag: time(value), active: true, source: index < 2 ? "ACE" : "SOLAR1", bt: 4 + index, bz_gsm: index - 3,
      }));
    case "json/ovation_aurora_latest.json":
      return {
        "Observation Time": current, "Forecast Time": time(now + hour), "Data Format": "[Longitude, Latitude, Aurora]",
        type: "MultiPoint", coordinates: [[355, 67, 21], [10, 69, 15], [200, -64, 14], [12, 0, 0]],
      };
    case "products/alerts.json":
      return [{
        product_id: "WATA20", issue_datetime: time(now - 2 * day).slice(0, -1).replace("T", " "),
        message: "Space Weather Message Code: WATA20\nSerial Number: 1\n\nWATCH: Geomagnetic Storm Category G1 Predicted",
      }];
    case "json/solar-cycle/observed-solar-cycle-indices.json":
      return [{ "time-tag": month(-2), ssn: 64, smoothed_ssn: -1 }, { "time-tag": month(-1), ssn: 67, smoothed_ssn: -1 }];
    case "json/solar-cycle/predicted-solar-cycle.json":
      return [-1, 0, 1, 2].map((offset) => ({
        "time-tag": month(offset), predicted_ssn: 70 - offset * 2, low_ssn: 55 - offset * 2, high_ssn: 85 - offset * 2,
      }));
    case "json/solar_regions.json":
      return [{
        observed_date: date(now), region: 14321, latitude: -1, longitude: 66, location: "S01W66",
        area: 100, spot_class: "Dso", mag_class: "Beta", number_spots: 4, c_xray_events: 1, m_xray_events: 0, x_xray_events: 0,
      }];
    default:
      return undefined;
  }
}
