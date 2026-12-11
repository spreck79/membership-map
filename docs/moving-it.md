# Moving it to a new owner

Everything here can be done without help, in a browser. It's all free: you never need a credit card, so skip any "free trial" or billing offers.

The page has five parts, and each one can move on its own:

| Part | Where it is | What it does |
| --- | --- | --- |
| The page (code) | a GitHub repo, published with GitHub Pages | the website people open. It holds no HOA data. |
| The sign-in key | a Google Cloud project | lets the page ask Google for access to the HOA's folder |
| The data | a Google Drive folder | the Sheet, the map file, uploaded files and history |
| The plane relay (optional) | a Google Apps Script in the owner's Google account | shows live planes flying over the map |
| The remember-me helper (optional) | a Google Apps Script in the owner's Google account | lets people tick **Remember me** and stay signed in |

## What's in the HOA's Drive folder

| Item | What it is |
| --- | --- |
| **HOA membership** (Google Sheet) | the house list (**Houses** tab), the HOA record, the change history and the **Settings** tab |
| **_data** folder | the page's own files, in the three folders below. Nobody needs to open it. |
| _data / **Map (do not edit)** | the private map file: the map, aerial photos, addresses, logo, neighborhood name and the map's location |
| _data / **Original files (do not edit)** | each Excel list or file as it was uploaded |
| _data / **History copies (do not edit)** | earlier versions, kept so changes can be undone |
| **Mailings** folder | the HOA's letters. Every Word file (.docx) or Google Doc in it shows up in the Mailings tab's letter list. The board adds and edits letters here. |

The **Settings** tab tells the page where things are:

| Setting | Value |
| --- | --- |
| Map file | the Drive file ID of the map file |
| Map folder, Original files folder, History copies folder, Mailings folder | the Drive IDs of those folders |
| List from | the name of the last list loaded |
| Plane relay | the Web app URL of the plane relay (optional, see below) |
| Website, How to join, Dues pay for, Events, Contact | optional: short text the public PDF report prints on its "Help your neighbors join" page. Leave a row out and the report uses a general sentence instead |
| Donate link | optional: the web page where people pay dues or donate (for example a PayPal donate link). The public PDF prints it as a QR code, "Scan to join or donate", on its "Help your neighbors join" page. Leave it out and there is no QR code. The Website row is printed as a clickable link |
| Donate note | optional: one short line printed under the QR code, for example "Please consider $10 a month." Leave it out and nothing extra is printed |
| Example house | optional: the property address used as the example on the Mailings tab (fill-in examples and the letter preview), like `6545 KINGS POINT RD`. Leave it out and the map file's example is used. |
| Starter letter added | filled in by the page: the date it put "Starter letter.docx" in the Mailings folder. It does this once, the first time an editor opens the Mailings tab, so a deleted starter letter doesn't come back. Delete this row to get a fresh starter letter. |
| Savings, Big cost | optional: money in the bank now (e.g. $15,000), and one big upcoming cost as name, amount, year (e.g. Genesee Road entrance roof, $25,000, 2030). The Breakdown page and the board PDF use them to show whether savings can cover it (the public PDF never shows money). Easier: type them in on the Breakdown tab (see below); a typed "Savings in the bank now" replaces the Savings row, and typed planned repairs are added to the Big cost |
| Homes sold a year | optional: how many homes usually sell in a year. Without it, the "Homes sold a year" slider starts from the homes marked with a New Owner Year on the list |

The page fills these in itself. Change them only when a step below says to.

**Typing in the money (Breakdown tab).** Under "Add more information", the "Type in the money" card lets an editor add one line at a time: a kind, a year, what it was and the amount. A year's total is fine ("Money out, regular, 2026, Total spending, $11,000"). Each line becomes a row of the Sheet's **HOA record** tab, with "Typed in" and the time in its Notes column, so it is kept, synced and listed in History like an uploaded row. The Type column it writes:

| Kind on the form | Type in the HOA record | How the money sections use it |
| --- | --- | --- |
| Starting balance | Starting balance | money in the bank at the start of that year; savings now adds each year's dues in and money out since. The newest one counts |
| Money out, regular | Regular | a regular yearly cost: counts toward the members-needed goal |
| Money out, one-time repair | One-off | a one-off cost: left out of the goal |
| Planned repair (future) | Planned repair | not spending: the Savings section plans for it in its year (several are fine) |
| Other money in | Income | money that is not dues (interest, a fundraiser) |

Dues are never typed in: they come from the house list (what each household paid that year). Dues rows in an uploaded record are left out so nothing counts twice.

An uploaded HOA record can use the same Type words. Typed lines show under the card, newest first, each with a trash button (editors only; viewers see the list without it). Uploading a record adds to what is there and never removes typed lines; "Remove" takes away the whole record, typed lines too, and History can bring it back.

## 1. Hand over the data (Drive folder)

In Google Drive, right-click the HOA's folder → **Share**:
- To hand it over completely: add the new person as an **Editor**, then choose **Transfer ownership** next to their name.
- Everything inside (the Sheet, the map, the files) goes with the folder. The page finds the Sheet by its ID, so it keeps working.

**If you copy the folder instead of transferring it,** the copies get new IDs. Then:
1. Open the copied Sheet's **Settings** tab and update **Map file** and the four folder IDs to the copies' IDs. A file's ID is the long code in its Drive link, after `/d/` or `/folders/`.
2. Update `sheetId` in `site/config.js` to the copied Sheet's ID, the long code in its link after `/spreadsheets/d/`.

## 2. Move the page to your own GitHub (optional)

The page can stay where it is. Move it only if the old owner is going away.

1. Sign in to GitHub, open the repo, and click **Fork** to copy it to your account.
2. In your copy, open **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Your page address becomes `https://YOUR-NAME.github.io/membership-map/`.
4. Make your own sign-in key (step 3), because a key only works from the addresses it lists.
5. Edit `site/config.js` in your copy (the pencil icon on GitHub):
   - `clientId`: your new key.
   - `sheetId`: the HOA Sheet's ID, the long code in the Sheet's link after `/spreadsheets/d/`. Leave it empty (`''`) and the page asks for the folder or Sheet link after sign-in instead.
6. Click **Commit changes**. The page republishes by itself in about a minute.

## 3. Make a sign-in key (Google Cloud, about 15 minutes)

1. Go to `console.cloud.google.com/projectcreate` and create a project (any name, e.g. "KP HOA").
2. Turn on both APIs. Open each link and click **Enable**:
   - `console.cloud.google.com/apis/library/sheets.googleapis.com`
   - `console.cloud.google.com/apis/library/drive.googleapis.com`
3. Open `console.cloud.google.com/auth/overview` and click **Get started**:
   - **App name:** anything, e.g. "KP HOA"
   - **Support and contact email:** yours
   - **Audience:** External
4. Open `console.cloud.google.com/auth/branding` and fill in:
   - **Application home page:** your page address, e.g. `https://YOUR-NAME.github.io/membership-map/`
   - **Application privacy policy link:** the same address with `privacy.html` on the end
   - **Authorized domains:** `YOUR-NAME.github.io`
   - Click **Save**.
5. Open `console.cloud.google.com/auth/audience` and click **Publish app**, then **Confirm**. (You don't need Google's paid verification.)
6. Open **Clients → Create client**:
   - **Application type:** Web application
   - **Authorized JavaScript origins:** your address without the folder part, e.g. `https://YOUR-NAME.github.io`. To try it on your own computer, also add `http://localhost:8765`.
   - Click **Create**, then copy the **Client ID** (it ends in `.apps.googleusercontent.com`) into `site/config.js` (step 2.5).

Because the app is published, the first time each person signs in Google shows **"Google hasn't verified this app."** They click **Advanced → Go to (app name)**, once. That's expected: only people the HOA shares its folder with can see any data.

*If you skip step 5 (the app stays in "Testing"):* add every user, yourself included, under **Audience → Test users** (up to 100). Anyone not on that list sees "Access blocked: … has not completed the Google verification process."

## 4. The plane relay (optional)

Planes flying over the neighborhood show on the map by themselves. Plane-tracking sites don't answer web pages directly, so a small script in the owner's Google account fetches the planes for the page. Without it, everything else works; only the planes are missing.

1. Open `https://script.new` (signed in to the Google account that owns the HOA folder). It makes an empty script.
2. Select all the text in the editor and replace it with the contents of [`src/plane-relay.gs`](../src/plane-relay.gs) from this repo. Click the disk icon to save, and name it e.g. "KP HOA plane relay".
3. Click **Deploy → New deployment**. Next to **Select type**, click the gear and choose **Web app**.
   - **Execute as:** Me
   - **Who has access:** Anyone (this is needed so the page can call it. It only returns plane positions.)
   - Click **Deploy**, then **Authorize access** and allow it. It only asks to fetch web pages.
4. Copy the **Web app URL** (it ends in `/exec`).
5. In the HOA Sheet's **Settings** tab, add a row: **Plane relay** in column A, and the URL in column B.

The page needs to know where the neighborhood is to place the planes. That's the `corner` in the private map file, so it never appears in the public code.

## 4b. Remember me (optional)

A web page on its own only gets a one-hour pass from Google, so without this everyone clicks **Sign in with Google** on each visit. With it, the sign-in screen shows a **Remember me** box: tick it once and the page opens straight in on later visits, until that person presses **Sign out** or Google ends the sign-in (a password change, or removing the app's access in their Google account). The first time someone ticks it, Google shows its permission screen once more. No HOA data goes through the helper, only Google passes.

1. **Allow the return page.** In Google Cloud (the project from step 3) open **APIs & Services → Credentials**, click the sign-in key (OAuth client), and under **Authorized redirect URIs** add both, then **Save**:
   - `https://<your-github-name>.github.io/membership-map/signed-in.html` (the live page's address, ending in `signed-in.html`)
   - `http://localhost:8765/signed-in.html` (for testing on your own computer)
2. **Get the key's secret.** On that same page, under **Client secrets**, click **Add secret** and copy the new secret (Google shows it only once). It is a password: never put it in the site or on GitHub.
3. Open `https://script.new` (signed in to the Google account that owns the HOA folder). Replace all the text with [`src/remember-me.gs`](../src/remember-me.gs) from this repo, save, and name it e.g. "KP HOA remember me".
4. Click the gear (**Project Settings**), scroll to **Script properties**, and add two:
   - `CLIENT_ID`: the sign-in key from `site/config.js` (`clientId`)
   - `CLIENT_SECRET`: the secret from step 2
5. **Deploy → New deployment → Web app**, **Execute as:** Me, **Who has access:** Anyone, **Deploy**, then **Authorize access** and allow it (it only fetches web addresses and keeps its own settings).
6. Copy the **Web app URL** (ends in `/exec`) into `rememberMe` in `site/config.js`, and publish the page.

**If the app is still in "Testing"** (step 3, see step 5 there), Google ends remembered sign-ins after 7 days, so people sign in again once a week. Published apps have no such limit.

To switch it off: empty `rememberMe` in `site/config.js`. To sign everyone out at once: delete the script's properties that start with `s_`.

## 5. Add or remove people

- **Add someone:** share the HOA's Drive folder with their Google account: **Editor** to make changes, **Viewer** to look only. Then send them the page link.
- **Remove someone:** remove them from the folder's sharing. They're locked out right away, even if they still have the link.

## Starting fresh for another neighborhood

1. Make a Drive folder for the HOA.
2. Make a sign-in key (step 3), put it in `site/config.js`, and leave `sheetId` empty.
3. Open the page, sign in, and paste the folder's link. The page creates the Sheet, a **Mailings** folder for letters, and a **_data** folder holding the Map, Original files and History copies folders, each marked "(do not edit)". People edit the Sheet (on the map page) and the letters in Mailings.
4. Add the neighborhood's map file when the page asks. It holds the map, photos, addresses, name and location (`corner`), and has to be made for each neighborhood: see [making-a-map-file.md](making-a-map-file.md).
5. Open the new **HOA membership** Sheet and fill in the **Houses** tab with the homeowner list: see [house-list.md](house-list.md) and the [template](templates/hoa-membership-template.xlsx).
6. Copy the new Sheet's ID into `sheetId` in `site/config.js`, so the page opens it straight after sign-in.
