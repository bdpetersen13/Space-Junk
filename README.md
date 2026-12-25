<div align="center">

<h1>🛰️ Space Junk</h1>

<p><strong>Mission control for a planet that has no idea how busy it is up there.</strong></p>

<p>
  <a href="https://space-junk-orcin.vercel.app/"><strong>🚀 Open mission control</strong></a>
  &nbsp;·&nbsp;
  <a href="https://space-junk-orcin.vercel.app/wall">📺 Put it on a TV</a>
</p>

<a href="https://space-junk-orcin.vercel.app/"><img src="docs/screenshots/wall-orbit.webp" alt="Wall mode showing a globe surrounded by thousands of tracked satellites and debris fragments"></a>

</div>

## Meanwhile, above your head

On the evening of December 24, 2026, while most people were thinking about dessert:

- 🛰️ **16,976** active satellites were being screened for close calls.
- 😬 Two of them were predicted to pass **2 meters** apart. At **14.9 km/s**.
- 🧑‍🚀 **13 people** weren't on Earth.
- 📞 **Voyager 2**, launched in 1977, was phoning home at **160 bits per second**.
- 🐢 A radio signal from **Voyager 1** needed **24 hours and 3 minutes** to get here.
- 🎄 The Astronomy Picture of the Day was a Christmas tree made of stars.

None of that is secret. It's all public, updated constantly, and scattered across more than 20 feeds with names like `GP`, `SOCRATES` and `planetary_k_index_1m.json`.

**Space Junk puts it on one screen and says it in plain English.**

## The pitch

> **For** anyone who has ever looked up and wondered,
> **who** doesn't want to learn what a two-line element set is,
> **Space Junk** is a mission-control dashboard
> **that** answers *"is anything happening up there right now?"* in about five seconds.
> **Unlike** the agency sites it learns from, it doesn't need you to know which agency to ask.

The bar for every screen is the same: calm when nothing is happening, unmistakable when something is.

## Seven consoles, seven questions

Every console earns its place by answering one question a normal person would actually ask.

| | Console | The question | The bit you'll tell someone about |
|:-:|---|---|---|
| <img src="public/assets/mission-patches/space-weather.webp" width="44" alt=""> | **Sun** | Is the Sun about to ruin our day? | Solar flares, storm forecasts, and the Sun's face in extreme ultraviolet |
| <img src="public/assets/mission-patches/orbit.webp" width="44" alt=""> | **Orbit** | What's circling us, and how crowded is it? | *The Junkyard*: a 3D globe you can fill with satellites and the remains of ones that broke apart |
| <img src="public/assets/mission-patches/earth-events.webp" width="44" alt=""> | **Earth** | What's the planet up to today? | Earthquakes, wildfires and storms on a living day-and-night globe |
| <img src="public/assets/mission-patches/launches-crew.webp" width="44" alt=""> | **Launches & Crew** | Who's going up, and who's up there? | A live countdown, plus a headcount of humanity's off-planet branch |
| <img src="public/assets/mission-patches/deep-space.webp" width="44" alt=""> | **Deep Space** | Who's out there, and how far? | *Who's Phoning Home*: which giant dish is talking to which spacecraft, right now |
| <img src="public/assets/mission-patches/near-earth-objects.webp" width="44" alt=""> | **Near-Earth** | Should I worry about that asteroid? | A countdown to Apophis skimming past in 2029 (it misses; you're fine) |
| <img src="public/assets/mission-patches/sky.webp" width="44" alt=""> | **Sky** | What can I see from my backyard? | When to step outside and wave at the space station |

They all report to the **Overview**, which adds official alerts and a timeline running from yesterday to a week from now.

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/sun.webp" alt="Sun console with a Kp gauge, storm forecast and a current image of the Sun"><br><b>Sun.</b> Currently: quiet. Suspiciously quiet.</td>
    <td width="50%"><img src="docs/screenshots/earth.webp" alt="Earth console with a day and night globe beside a full-disc photo of Earth"><br><b>Earth.</b> The globe on the left is a map. The one on the right is a photo from about 1.5 million km away.</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/deep-space.webp" alt="Deep Space console listing the antennas at Goldstone, Madrid and Canberra and the spacecraft each is tracking"><br><b>Deep Space.</b> The most expensive phone bill in the solar system.</td>
    <td><img src="docs/screenshots/sky.webp" alt="Sky console for London with tonight's dark hours and upcoming space station passes"><br><b>Sky.</b> Set for London. Cloud cover not included.</td>
  </tr>
</table>

## 📺 Got a spare TV?

Open **[`/wall`](https://space-junk-orcin.vercel.app/wall)** and walk away. Space Junk becomes a slow, full-screen tour of all eight scenes, including spinning globes and a drifting layout that's kind to OLED screens.

| Try this | What happens |
|---|---|
| `/wall` | The full tour |
| `/wall?scenes=orbit,earth` | Just the globes, please |
| `/wall?interval=20` | The tour, after an espresso |
| <kbd>Space</kbd> · <kbd>←</kbd> <kbd>→</kbd> | Pause · change scene |

## The decisions that shaped it

A product is mostly the things you argue about. These are the ones that stuck.

**🧭 Honesty beats polish.** If a feed breaks, the panel says which one and why. "We couldn't reach NASA" and "there are no wildfires" are very different sentences, so they never share a "No data" message. Readings also say where they came from and when.

**📍 Your location is none of our business.** The Sky console knows where you are. We don't. Everything is calculated in your browser, your coordinates are never sent anywhere, and remembering them is opt-in. An automated test watches the network for 60 seconds to keep us honest.

**🔑 Zero keys, zero accounts.** The last API key was retired on purpose. Clone it, run it, done.

**🤝 Be a good guest.** These feeds are free because generous people run them. So we cache hard: satellite sets are downloaded at most once every two hours each, however many people are watching.

**🚨 We don't invent emergencies.** Alerts come only from official sources, and every one links back to its agency. No homemade doom scores.

### What we said no to

| The idea | Why it didn't make the flight |
|---|---|
| An AI-written daily briefing | It would restate what's already on the page, and need a key to do it |
| User accounts | You shouldn't have to log in to look at the Moon |
| Push notifications | They'd mean storing who you are |
| Star charts | Plenty of great apps already do this |

## 🚀 Launch sequence

Just want to look around? [It's already in orbit](https://space-junk-orcin.vercel.app/). To run your own, you'll need [Node.js](https://nodejs.org) 20.9 or newer. That's the whole checklist.

```bash
git clone https://github.com/bdpetersen13/Space-Junk.git
cd Space-Junk
npm install
npm run dev
```

Open [localhost:3000](http://localhost:3000). We have liftoff.

<details>
<summary><b>🔧 For the engineers in the room</b></summary>

<br>

**Built with** Next.js (App Router), React and strict TypeScript. MapLibre draws the maps and globes, globe.gl draws the 3D orbit field, satellite.js works out where everything is, and astronomy-engine handles the Sun, Moon and planets.

**How it fits together**

```text
public feeds ─▶ server adapters ─▶ cache ─▶ panels ─▶ consoles ─▶ you
              (validate, trim,             (ready,    (Overview and
               be polite)                   empty or   /wall reuse the
                                            error)     same cache)
```

| Where | What lives there |
|---|---|
| `app/panels/` | One folder per panel |
| `app/consoles/` | Panels arranged into consoles |
| `app/wall/` | Wall mode |
| `lib/server/sources/` | One adapter per data provider |
| `lib/server/politeness.ts` | How often we're allowed to bother each one |
| `contracts/` | What every feed returns, and how we treat it |

**Pre-flight checks**

```bash
npm run lint
npm run typecheck
npm run test:unit
npx playwright install chromium   # once, for the browser tests
npm run test:e2e
```

The browser tests run against fake feeds, so they never touch the real ones.

**Before you contribute,** read [AGENTS.md](AGENTS.md) for the house rules, [DESIGN.md](DESIGN.md) for the look, and [CONTRACT.md](CONTRACT.md) before trusting any API response.

</details>

## What's next

All seven consoles, the Overview and wall mode are built. Still on the whiteboard:

- **The complete catalog.** Orbit shows curated sets, not every tracked object. We haven't found a documented way to request them all.
- **A day in the wild.** Launch data has a tight hourly request budget, and we want to watch it hold for a full day in production.

## Standing on the shoulders of giants (with antennas)

Space Junk is only possible because these teams share their work with everyone:

**NASA** (APOD, EONET, GIBS, EPIC, DONKI, GISS, SDO, the Deep Space Network, Mars rovers) · **NASA/JPL** (Horizons and near-Earth object data) · **ESA & NASA** (SOHO) · **NOAA** (space weather, hurricanes, CO₂) · **USGS** (earthquakes) · **GDACS** (disaster alerts) · **NSIDC** (sea ice) · **CelesTrak** (orbits) · **The Space Devs** (Launch Library 2) · **Where the ISS at?** · **NASA Exoplanet Archive** · **International Meteor Organization** · **Natural Earth**

Space Junk is an independent project and isn't affiliated with or endorsed by any of them. It's made for curiosity: please don't use it to steer a spacecraft.

<div align="center">
<br>

**Now go outside and look up.** 🌌

<sub>Check the Sky console first, so you know what you're waving at.</sub>

</div>
