# Setting it up: start your own, or take one over

This page has every setup step, in order.

- **Part A** is for an HOA starting its own map from scratch.
- **Part B** is for a new person taking over an HOA's map that already works.

Everything is done in a web browser and it's all free. You never need a credit card, so skip any "free trial" or billing offers.

## The parts, and where each one lives

| Part | Where it lives | What it does |
| --- | --- | --- |
| The page (the code) | a GitHub repo (a code folder on github.com), published with GitHub Pages | the website people open. It holds no HOA data. |
| The sign-in key | a Google Cloud project | lets the page ask Google for access to the HOA's folder |
| The data | a folder in the HOA's Google Drive | the Sheet, the map file, letters, uploaded files and history |
| Remember me (optional) | a small Google Apps Script (a script that runs in a Google account) | keeps people signed in between visits |
| Plane relay (optional) | another small Google Apps Script | shows live planes flying over the map |

**Tip:** use one Google account that belongs to the HOA (for example a shared board account) for the Drive folder, Google Cloud and the scripts. Then the next hand-over is just a password change, not a move.

---

## Part A: Start your own HOA

About an hour of clicking, plus making the map file (the biggest part).

### A1. Copy the page to your own GitHub

1. Make a free account at github.com if you don't have one, and sign in.
2. Open https://github.com/spreck79/membership-map and click **Fork** (this makes your own copy).
3. In your copy, click **Settings → Pages**. Under **Source**, choose **GitHub Actions**.
4. Your page address is now `https://YOUR-NAME.github.io/membership-map/`. Write it down: you need it below.

### A2. Make a sign-in key (Google Cloud, about 15 minutes)

1. Go to `console.cloud.google.com/projectcreate` and create a project (any name, for example "Our HOA map").
2. Turn on two Google services. Open each link and click **Enable**:
   - `console.cloud.google.com/apis/library/sheets.googleapis.com`
   - `console.cloud.google.com/apis/library/drive.googleapis.com`
3. Open `console.cloud.google.com/auth/overview` and click **Get started**:
   - **App name:** anything, for example "Our HOA map"
   - **Support and contact email:** the HOA's email
   - **Audience:** External
4. Open `console.cloud.google.com/auth/branding` and fill in, then click **Save**:
   - **Application home page:** your page address from A1
   - **Application privacy policy link:** the same address with `privacy.html` on the end
   - **Authorized domains:** `YOUR-NAME.github.io`
5. Open `console.cloud.google.com/auth/audience`, click **Publish app**, then **Confirm**. (You don't need Google's paid verification.)
6. Open `console.cloud.google.com/auth/clients` and click **Create client**:
   - **Application type:** Web application
   - **Authorized JavaScript origins:** `https://YOUR-NAME.github.io` (no folder part). To try it on your own computer, also add `http://localhost:8765`.
   - Click **Create** and copy the **Client ID** (it ends in `.apps.googleusercontent.com`).

**About the warning.** Because the app is published but not paid-verified, every person sees **"Google hasn't verified this app"** the first time they sign in. They click **Advanced**, then **Go to (app name)**, once. That's expected and safe: only people the HOA shares its folder with can see any data. Leave the app published (see [Good to know](#good-to-know-things-that-tripped-us-up)).

### A3. Put the key in the page (`site/config.js`)

1. In your GitHub copy, open `site/config.js` and click the pencil icon to edit it.
2. Set the three values:

   | Value | What to put |
   | --- | --- |
   | `clientId` | the Client ID from A2 step 6 |
   | `sheetId` | `''` (empty) for now. You fill it in at A5. |
   | `rememberMe` | `''` (empty) unless you set up Remember me (A9) |

3. Click **Commit changes**. The page republishes by itself in about a minute.

None of these are secrets: the key only works from the addresses you listed in A2.

### A4. Make the HOA's Drive folder

1. In Google Drive, click **New → New folder** and name it, for example "HOA".
2. Open your page, click **Sign in with Google**, and get past the one-time warning (A2).
3. Paste the folder's link (copy it from the browser's address bar while the folder is open) and click **Open**.
4. The page makes these inside the folder:

   | Item | What it is |
   | --- | --- |
   | **HOA membership** (Google Sheet) | tabs Houses, HOA record, Change history and Settings ([house-list.md](house-list.md)) |
   | **Mailings** folder | the HOA's letters. Every Word file (.docx) or Google Doc here shows up in the Mailings tab. |
   | **_data** folder | the page's own files. Nobody needs to open it. |
   | _data / **Map (do not edit)** | the private map file |
   | _data / **Original files (do not edit)** | every file uploaded through the page, named with its date |
   | _data / **History copies (do not edit)** | earlier copies of the list, so changes can be undone |

### A5. Add the map file

The map file holds the aerial photo, the houses, streets, the logo and the neighborhood's name and location. It has to be made once for each neighborhood: see [making-a-map-file.md](making-a-map-file.md).

1. The page asks for it right after A4: click **Choose the map file** and pick the file (it ends in `-map.json`).
2. The page puts it in the **Map (do not edit)** folder and opens the map.
3. Open the new **HOA membership** Sheet, copy its ID (the long code in its link after `/spreadsheets/d/`), and paste it into `sheetId` in `site/config.js` (as in A3). Now the page opens it right after sign-in.

### A6. Add the house list

One row per house: owners, mailing address and dues paid each year. See [house-list.md](house-list.md) for every column, and start from the [template](templates/hoa-membership-template.xlsx).

Two ways to get it in:
- **Paste it** into the Sheet's **Houses** tab, with the column names in row 1; or
- **Fill in the template in Excel**, then drag the .xlsx file onto the open page. The page loads it as the new list (you can undo that in History).

Each **Property Address** must match the address of that house in the map file. Houses that don't match show under **Spreadsheet** on the Map tab, as "addresses on the list but not on the map".

### A7. Fill in the Settings tab (optional)

Open the Sheet's **Settings** tab. Column A is the setting's name, column B its value. Add only the rows you want; leave the rest out. See [The Settings tab](#the-settings-tab) below.

### A8. Share it with the board

In Google Drive, right-click the HOA folder → **Share**, and add each board member's Google account:

| Access in Drive | What they can do on the page |
| --- | --- |
| **Editor** | everything: edit houses, record payments, upload files, type in money, add and delete letters |
| **Viewer** | look at everything and download (PDFs, Excel, letters, labels). No edit, upload or delete buttons. The status light says "View only". |

Then send them the page address. To remove someone, remove them from the folder's sharing: they're locked out right away, even with the link.

### A9. Remember me (optional)

Without it, people click **Sign in with Google** on each visit (a web page on its own only gets a one-hour pass from Google). With it, the sign-in screen shows a **Remember me** box: tick it once, and later visits open straight in, until that person clicks **Sign out**. A small Apps Script holds the long-lasting sign-in. No HOA data goes through it.

1. **Allow the return page.** At `console.cloud.google.com/auth/clients`, click your client, and under **Authorized redirect URIs** add both, then **Save**:
   - `https://YOUR-NAME.github.io/membership-map/signed-in.html`
   - `http://localhost:8765/signed-in.html` (for testing on your own computer)
2. **Get the key's secret.** On that same page, under **Client secrets**, click **Add secret** and copy it (Google shows it only once). It's a password: it goes **only** in step 4 below, never in the site or on GitHub.
3. Open `https://script.new` (signed in to the HOA's Google account). Replace all the text with the contents of [src/remember-me.gs](../src/remember-me.gs), click the disk icon to save, and name it, for example "HOA map remember me".
4. Click the gear (**Project Settings**), scroll to **Script properties**, and add two:
   - `CLIENT_ID`: the same Client ID as in `site/config.js`
   - `CLIENT_SECRET`: the secret from step 2
5. Click **Deploy → New deployment**, click the gear next to **Select type** and choose **Web app**. Set **Execute as:** Me, **Who has access:** Anyone. Click **Deploy**, then **Authorize access** and allow it.
6. Copy the **Web app URL** (it ends in `/exec`) into `rememberMe` in `site/config.js` and commit.

To switch it off: empty `rememberMe`. To sign everyone out at once: in the script's **Script properties**, delete every property whose name starts with `s_`.

### A10. Live planes (optional)

Planes flying over the neighborhood show on the map. Plane-tracking sites don't answer web pages directly, so a small script fetches them for the page. It passes on only plane positions. Without it, everything else works.

1. Open `https://script.new` (signed in to the HOA's Google account). Replace all the text with [src/plane-relay.gs](../src/plane-relay.gs), save, and name it, for example "HOA map plane relay".
2. **Deploy → New deployment → Web app**, **Execute as:** Me, **Who has access:** Anyone, **Deploy**, then **Authorize access**.
3. Copy the **Web app URL** (ends in `/exec`).
4. In the Sheet's **Settings** tab, add a row: `Plane relay` in column A, the URL in column B.

The page places the planes using the neighborhood's location (`corner`) in the private map file, so the location never appears in the public code.

### A11. Add the money (optional, but it makes Breakdown much more useful)

On the **Breakdown** tab, scroll to **Add more information**:
1. **Older years' dues lists:** upload old dues spreadsheets (one column per year) to fill in past years.
2. **HOA record:** upload a spreadsheet of money in and out, letters and events (columns in [house-list.md](house-list.md#hoa-record-columns)).
3. **Type in the money:** no spreadsheet? Type one line at a time: a starting balance, a year's regular costs, a one-time repair, a planned future repair, or other money in.

The Money and Savings sections appear once there is money in or out for at least one year. Dues are never typed in: they come from the house list.

### A12. Check it

1. Open the page, sign in, and check the map shows your neighborhood with houses colored by who paid.
2. Sign in as a viewer too, in a private (incognito) window, to check what viewers see.
3. Not sure about something yet? Try it first in the demo town (the **Look around a demo neighborhood** link on the sign-in screen): changes there stay in your browser only.

---

## Part B: Take over an existing HOA's map

The current owner and the new owner do this together. Each step can move on its own; the page keeps working in between.

### B1. Hand over the Drive folder

1. The current owner opens Google Drive, right-clicks the HOA folder → **Share**, adds the new owner as **Editor**, then picks **Transfer ownership** next to their name.
2. The new owner accepts the email from Google.
3. In the folder, check the **Owner** of the **HOA membership** Sheet and the files in **_data** and **Mailings**. Any still owned by the old owner: right-click → **Share** → **Transfer ownership** for those too.

The page finds the Sheet by its ID, so nothing else changes.

**Copying the folder instead of transferring it?** Copies get new IDs (the long code in a Drive link after `/d/` or `/folders/`). Then:
1. In the copied Sheet's **Settings** tab, update **Map file**, **Map folder**, **Original files folder**, **History copies folder** and **Mailings folder** to the copies' IDs.
2. Put the copied Sheet's ID into `sheetId` in `site/config.js`.

### B2. Hand over the page (GitHub)

The page can stay where it is while the old owner's GitHub account exists. To move it, pick one:
- **Transfer the repo:** the current owner opens the repo's **Settings**, scrolls to **Danger Zone**, and clicks **Transfer ownership** to the new owner's GitHub name.
- **Fork it:** the new owner forks it, as in [A1](#a1-copy-the-page-to-your-own-github).

Either way the page address changes to `https://NEW-NAME.github.io/membership-map/`. Then:
1. Check **Settings → Pages → Source** says **GitHub Actions**.
2. Update the sign-in key for the new address (B3).
3. Send everyone the new address.

### B3. Hand over the sign-in key (Google Cloud)

Pick one:
- **Keep the same key:** the current owner opens `console.cloud.google.com/iam-admin/iam`, clicks **Grant access**, adds the new owner's Google account with the role **Owner**, and saves. The new owner then removes the old one.
- **Make a new key:** follow [A2](#a2-make-a-sign-in-key-google-cloud-about-15-minutes) and put the new Client ID in `site/config.js`. Then people see Google's one-time warning once more.

If the page address changed (B2), update the key in Google Cloud: the **Authorized JavaScript origins**, the **Authorized redirect URIs** (if Remember me is on), and the home page, privacy link and authorized domain under **Branding**.

### B4. Remake the optional scripts

The Remember me and plane relay scripts run in the old owner's Google account. The new owner makes their own:
- **Remember me:** do [A9](#a9-remember-me-optional) and put the new URL in `rememberMe`. Everyone ticks Remember me once more.
- **Plane relay:** do [A10](#a10-live-planes-optional) and put the new URL in the Settings tab's **Plane relay** row.

Then the old owner can delete their scripts at `script.google.com`.

### B5. Check who has access

In Drive, open the HOA folder's **Share** window. Keep board members who are staying (Editor or Viewer), and remove anyone who has left, including the old owner if they're done.

### B6. Check it

Sign in on the page, as in [A12](#a12-check-it).

---

## The Settings tab

The Sheet's **Settings** tab: column A is the name, column B the value. The page reads it on every load.

**Typed by people (all optional).** Leave a row out and the page uses a general sentence or skips that part.

| Setting | What it's for |
| --- | --- |
| Website | the HOA's web address. The public PDF prints it as a link. |
| How to join | one or two sentences for the public PDF's "Help your neighbors join" page |
| Dues pay for | what dues pay for, for the same page |
| Events | coming events, for the same page |
| Contact | how to reach the board, for the same page |
| Donate link | the web page where people pay dues or donate. The public PDF prints it as a "Donate here" QR code. |
| Donate note | one short line under the QR code, for example "Please consider $10 a month." |
| Example house | the address used as the example on the Mailings tab, for example `123 EXAMPLE ST` |
| Savings | money in the bank now, for example `$15,000`. A Starting balance typed on the Breakdown tab replaces it. |
| Big cost | one big future cost as name, amount, year, for example `Entrance roof, $25,000, 2030`. Planned repairs typed on the Breakdown tab are added to it. |
| Homes sold a year | how many homes usually sell in a year. Without it, the page guesses from the New Owner Year column. |
| Plane relay | the plane relay's Web app URL (A10) |

**Filled in by the page. Don't change these** unless a step on this page says to.

| Setting | What it is |
| --- | --- |
| About | a note asking people to leave the tab alone |
| List from | the name of the last house list loaded |
| Map file | the Drive ID of the map file |
| Map folder, Original files folder, History copies folder, Mailings folder | the Drive IDs of those folders |
| Starter letter added | the date the page put "Starter letter.docx" in the Mailings folder. It does this once, so a deleted starter letter doesn't come back. Delete this row to get a fresh one. |

---

## Good to know (things that tripped us up)

| The surprise | What to do |
| --- | --- |
| Google says "hasn't verified this app" | Expected, once per person: click **Advanced → Go to (app name)**. Don't switch the app back to "Testing" to avoid it: Testing still shows a warning, allows only 100 people, and ends Remember me after 7 days. |
| Testing as a viewer, but you still see an editor's view | Google Docs and Drive open with whichever Google account the browser is signed in to. Test viewer access in a private (incognito) window or a separate browser profile, not the browser where an editor is signed in. |
| After publishing, the old page still shows | Press **Ctrl+F5** once. Script versions are stamped on every publish, so it fixes itself soon anyway. |
| No Money or Savings section on Breakdown | They appear only after money in or out is typed in or an HOA record is uploaded (a starting balance alone isn't enough). |
| Money counted twice | Never type dues as money in: they come from the house list. Don't type a year's total if an uploaded record already lists that year's bills. |
| A cost counted as one-time (or not) | Costs with words like storm, repair, replaced or emergency count as one-time, unless the same cost shows up in more than one year. Write `One-off` (or `Regular`) in the Type column to decide it yourself. Planned future repairs are never counted as spending. |
| What's on the public PDF | No names, addresses or money (except the HOA's own Settings text), and no street with fewer than 5 homes shown on its own. Small streets are grouped together. |
| The template's Settings "Example" column vanished | The page keeps only columns A and B the first time it saves a setting. Your values stay. |
| Demo changes are gone on another computer | The demo town keeps changes only in that browser. **Start over** resets it. |
| A change broke something for everyone | Change and check on your own computer first (see the README, "Try it on your own computer"), then publish by pushing to `main`. |
| Downloads pop up a save window | Normal for every PDF, Excel file, letter and label download. |
| The starter letter keeps showing in Mailings | It's added to the Mailings folder once. Delete it there, or with the trash icon on the Mailings tab: it won't come back. |
