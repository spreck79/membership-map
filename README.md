# HOA membership map

**Type:** a website (plain HTML/CSS/JS) on GitHub Pages. It keeps its data in a Google Sheet.

**Live page:** https://spreck79.github.io/membership-map/ (sign-in only; it shows nothing to people the HOA hasn't shared its folder with). [Privacy](https://spreck79.github.io/membership-map/privacy.html)

A map of a neighborhood where each lot is shaded by whether the household is a member of the homeowners association. It's built for an HOA board to use together.

- **Map:** each lot shows its owner, membership and dues. Click a lot to edit it, and pick a year to see who paid that year.
- **Breakdown:** what's going on with membership and what to do next. It also makes PDFs for the board (with names) and for the public (no names or addresses).
- **Mailings:** merge a Word letter, print mailing labels and return labels, and download the list.
- **History:** every change, who made it, and the original uploaded file. Switch a change off to undo it.

## Where the data lives (and why the code holds none)

This code is public, but it contains **no HOA data at all**: no names, addresses, dues, map or neighborhood name. Everything lives in the HOA's own Google Drive folder:

| In the HOA's Drive folder | What it is |
| --- | --- |
| **HOA membership** (Google Sheet) | Tabs: *Houses* (one row per house), *HOA record* (money in and out, letters, events), *Change history*, *Settings* |
| **_data** folder | The page's own files, in three folders: |
| _data / **Map (do not edit)** | The private map file: the map, photos, addresses, logo and the neighborhood's name |
| _data / **Original files (do not edit)** | Every file uploaded through the page, named with its date |
| _data / **History copies (do not edit)** | Copies of the whole list, so loading a new list can be undone |
| **Mailings** folder | Letters: every Word file or Google Doc in it shows up in the Mailings tab's letter list |

People open the page and click **Sign in with Google**. The page shows the data only if their Google account has access to that folder. Everyone else sees "access denied." Changes save straight to the Sheet, and everyone's page picks them up within about 15 seconds. You can also edit the Sheet directly in Google Sheets.

## Using it

1. Share the HOA's Drive folder with each board member's Google account: **Editor** to make changes, **Viewer** to look.
2. Send them the page link. The first time they sign in, Google warns that it "hasn't verified this app": they click **Advanced**, then go on to the app, once.
3. To remove someone, remove them from the folder's sharing.

**Live planes:** planes flying over the neighborhood show on the map, through a small relay script in the HOA owner's Google account (`src/plane-relay.gs`). See [docs/moving-it.md](docs/moving-it.md).

## Running it on your own computer

Serve the `site/` folder on port 8765, which the sign-in setup allows:

```
python -m http.server 8765 --directory site
```

Then open http://localhost:8765.

## Publishing

Every push to `main` publishes the `site/` folder to GitHub Pages (`.github/workflows/pages.yml`). The Google sign-in key is in `site/config.js`. It's not a secret: it only works from the addresses listed in its Google Cloud setup.

## Moving it to a new owner or another HOA

**Setting it up for your own HOA? Let Claude help.** Open a chat with Claude and paste this:

```
Read https://raw.githubusercontent.com/spreck79/membership-map/main/docs/setup-with-claude.md and help me set up the HOA membership map for my HOA.
```

Claude walks you through it step by step: GitHub, Google sign-in, the Drive folder, the house list, and building your neighborhood's map file. Building the map file works best in Claude Code, which can run the code that builds it.

- [docs/moving-it.md](docs/moving-it.md): moving the page, the sign-in key, the Drive folder and the plane relay to a new owner, or starting fresh.
- [docs/house-list.md](docs/house-list.md): the Google Sheet's tabs and columns, with a [template](docs/templates/hoa-membership-template.xlsx).
- [docs/making-a-map-file.md](docs/making-a-map-file.md): making the private map file for another neighborhood.
- [docs/setup-with-claude.md](docs/setup-with-claude.md): the instructions Claude follows to help.

## License

The code is MIT licensed: see [LICENSE](LICENSE). The spreck79 name, logos, icons, banners and lettering are not covered by the license; all rights reserved. Map credits for each neighborhood are kept in its private map file and shown on the map. Live plane data comes from [adsb.lol](https://www.adsb.lol/) under the [Open Database License (ODbL 1.0)](https://opendatacommons.org/licenses/odbl/1-0/), credited on the map.
