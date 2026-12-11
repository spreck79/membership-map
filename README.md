# HOA membership map

**Type:** a website (plain HTML, CSS and JavaScript) published on GitHub Pages. Its data lives in a Google Sheet in the HOA's own Google Drive.

A map of a neighborhood where each house is colored by whether the household paid its HOA dues. The board signs in with Google and uses four tabs: **Map** (who paid, click a house to edit it), **Breakdown** (how membership and money are going, what to do next, PDFs for the board and the public), **Mailings** (dues letters and mailing labels) and **History** (every change, with undo).

**Live page:** https://spreck79.github.io/membership-map/ · [Privacy](https://spreck79.github.io/membership-map/privacy.html)

## Try the demo

Open the live page and click **Look around a demo neighborhood** under the sign-in button. It opens Willow Creek Estates, a made-up town. Everything works, and your changes stay only in your own browser.

## Start your own, or take it over

- **Starting a map for your own HOA?** Follow [docs/moving-it.md](docs/moving-it.md), part A. Or let Claude walk you through it: open a chat with Claude and paste

  ```
  Read https://raw.githubusercontent.com/spreck79/membership-map/main/docs/setup-with-claude.md and help me set up the HOA membership map for my HOA.
  ```

- **Taking over an HOA's map from the person who runs it now?** Follow [docs/moving-it.md](docs/moving-it.md), part B.
- **On the board and just using it?** Read [docs/using-it.md](docs/using-it.md).
- **Something looks odd?** See [Good to know](docs/moving-it.md#good-to-know-things-that-tripped-us-up): the surprises we already hit, and what to do.

## No HOA data in this code

This code is public, but it holds **no HOA data**: no names, addresses, dues, map or neighborhood name. All of that stays in the HOA's Google Drive folder. Only people the HOA shares that folder with can see anything; everyone else gets the demo.

## Try it on your own computer

Serve the `site` folder on port 8765 (the port the Google sign-in setup allows), then open http://localhost:8765:

```
python -m http.server 8765 --directory site
```

## Publishing

Every push to the `main` branch publishes the `site` folder to GitHub Pages by itself, in about a minute (`.github/workflows/pages.yml`). While publishing, it stamps each script with the new version, so browsers load the new code instead of an old saved copy.

## Docs

| File | What it covers |
| --- | --- |
| [docs/moving-it.md](docs/moving-it.md) | Every setup step: start your own (part A), take one over (part B), the Settings tab, and Good to know |
| [docs/using-it.md](docs/using-it.md) | A short guide for board members: the four tabs and the common jobs |
| [docs/house-list.md](docs/house-list.md) | The Google Sheet's tabs and columns, with a [template](docs/templates/hoa-membership-template.xlsx) |
| [docs/making-a-map-file.md](docs/making-a-map-file.md) | Making the private map file for a neighborhood |
| [docs/setup-with-claude.md](docs/setup-with-claude.md) | The instructions Claude follows to help someone set it up |

## License

The code and other project files are MIT licensed, "Copyright (c) 2026 spreck79": see [LICENSE](LICENSE). The spreck79 name, logos, icons, banners and lettering are **not** covered by the MIT license: all rights reserved.

Map credits for each neighborhood are kept in its private map file and shown on the map. Live plane data comes from [adsb.lol](https://www.adsb.lol/) under the [Open Database License (ODbL 1.0)](https://opendatacommons.org/licenses/odbl/1-0/), credited on the map.
