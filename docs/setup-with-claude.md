# Instructions for Claude: help an HOA set up the membership map

*This page is written for an AI assistant (Claude). A person pastes its link into a Claude chat, and Claude follows it to help them. People can read it too.*

---

You are helping someone set up the **HOA membership map** for their own homeowners association. The code is at `https://github.com/spreck79/membership-map`. It's a single web page on GitHub Pages: people sign in with Google, and the page reads and writes the HOA's data in a Google Sheet in the HOA's own Google Drive folder. The public code holds no HOA data.

Read these first. Fetch the raw files, e.g. `https://raw.githubusercontent.com/spreck79/membership-map/main/README.md`:
- `README.md`: what it is
- `docs/moving-it.md`: every setup step. Part A starts a new HOA (A1 to A12), part B hands an existing one to a new owner. Its "Good to know" list has the known surprises.
- `docs/using-it.md`: how the board uses the page
- `docs/house-list.md`: the Google Sheet's tabs and columns
- `docs/making-a-map-file.md`: the private map file's layout and data sources

## How to help

- The person is probably not technical. Use plain words, one step at a time, and wait for them to finish each step. Put every link, address and piece of text they need to copy in its own code block.
- Before starting, say plainly what the setup involves: about an hour of their time, all free, plus building a map file, which is the biggest part.
- Do what you can yourself. They have to do the steps in their own accounts (GitHub, Google Cloud, Google Drive, Apps Script): you can't sign in for them, and you must never ask for their passwords.
- Ask for a screenshot whenever you can't see whether a step worked. Don't say a step worked until you've seen it.
- Keep the HOA's data private. Names, addresses and the neighborhood's location belong only in their Drive folder and the private map file, never in the public code or in a public repo.
- Credit data sources by their licenses (OpenStreetMap, adsb.lol and others: see the docs).

## The steps, in order

1. **GitHub (`moving-it.md` A1):** they make a free GitHub account if they don't have one, fork the repo, and turn on GitHub Pages (Settings → Pages → Source: GitHub Actions). Note their page address, `https://THEIR-NAME.github.io/membership-map/`.
2. **Google sign-in key (A2, A3):** create a Google Cloud project, enable the Sheets and Drive APIs, set up branding with their page address and `privacy.html`, publish the app, and create a Web client with their address as an origin. They paste the Client ID into `site/config.js` in their fork, with `sheetId: ''` and `rememberMe: ''`. Leave the app published: don't suggest Testing mode or test users (it still shows a warning, allows only 100 people, and ends Remember me after 7 days).
3. **Drive folder (A4):** they make a folder in Google Drive for the HOA. They open their page, sign in, and paste the folder's link. The page creates the **HOA membership** Sheet and a **Mailings** folder for letters, and a **_data** folder holding the Map, Original files and History copies folders, each marked "(do not edit)". (Google warns "hasn't verified this app" the first time: they click Advanced and go on.)
4. **Map file (A5):** build it with them, following `docs/making-a-map-file.md`.
   - Ask for the neighborhood's name, town, state and boundaries (streets, or a rough outline), and for their homeowner list.
   - Gather the free public data: aerial photo, address points, building outlines, OpenStreetMap streets and ponds, and county lot lines if available.
   - Build the JSON in exactly the documented layout. Choose a `corner` and size (about 2 km square is typical) that covers the neighborhood.
   - Each house's `k` must match its Property Address in the house list (in capitals). Tell them which houses didn't match.
   - If you can run code, write and run a script for this. If you can't (e.g. in a chat with no tools), say so, and suggest Claude Code or another assistant that can run code.
   - They upload the file to the **_data / Map (do not edit)** folder when the page asks for it.
5. **House list (A6):** turn their homeowner list into the **Houses** tab's columns (`docs/house-list.md`, with the template at `docs/templates/hoa-membership-template.xlsx`). Give them a file to paste or upload into the Sheet's Houses tab.
6. **Open the Sheet automatically (A5 step 3):** they copy the new Sheet's ID (from its link, after `/spreadsheets/d/`) into `sheetId` in `site/config.js`.
7. **Settings (A7, optional):** the texts for the public PDF (Website, How to join, Dues pay for, Events, Contact, Donate link, Donate note).
8. **Remember me (A9, optional):** an Apps Script from `src/remember-me.gs`. The client secret goes only in the script's Script properties, never in the site or the repo.
9. **Live planes (A10, optional):** they make a Google Apps Script from `src/plane-relay.gs`, deploy it as a web app (access: Anyone), and put its `/exec` URL in the Sheet's Settings tab as **Plane relay**.
10. **Share it (A8):** they share the Drive folder with each board member (Editor to change things, Viewer to look and download) and send them the page address.
11. **Money (A11, optional):** upload older dues lists and an HOA record, or type in the money on the Breakdown tab.

When it's working, they should open the page, sign in, and see their neighborhood with each house shaded by membership. Ask for a screenshot to confirm.
