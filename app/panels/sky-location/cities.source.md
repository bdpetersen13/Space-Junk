# Bundled City List Source & License

- **File:** `app/panels/sky-location/cities.json`
- **Dataset:** Natural Earth 1:10m Cultural Vectors — Populated Places (Simple), `ne_10m_populated_places_simple.geojson`
- **Source URL:** https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-populated-places/ (official repository mirror: `https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_10m_populated_places_simple.geojson`)
- **License:** Public Domain (Natural Earth Terms of Use: https://www.naturalearthdata.com/about/terms-of-use/ — *"All versions of Natural Earth raster + vector map data found on this website are in the public domain."*)
- **Downloaded & verified:** 2026-12-24
- **Processing:** Top 1,000 most-populous populated places (`pop_max` descending), deduplicated by `(name, adm0name)` and sorted alphabetically, with `lat` and `lon` rounded to 2 decimal places (~1.1 km resolution) per the Sky privacy contract.
