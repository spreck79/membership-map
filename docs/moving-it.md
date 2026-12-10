# Moving it to a new owner

The page has three parts, and each can move on its own:

| Part | Where it is | Who owns it |
| --- | --- | --- |
| The page (code) | a GitHub repo, published with GitHub Pages | whoever owns the repo |
| The sign-in key | a Google Cloud project | whoever made the project |
| The data | a Google Drive folder | whoever owns the folder |

## The data (Drive folder) moves to someone else

In Google Drive, share the folder with the new person as an **Editor**. To hand over ownership completely, use **Share → Transfer ownership**. The page keeps working, because it finds the Sheet by its link, not by who owns it.

## The page moves to someone else's GitHub

1. They copy the repo to their own GitHub account (**Fork** on GitHub).
2. In their copy, they open **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Their page address becomes `https://THEIR-NAME.github.io/membership-map/`.
4. They need their own sign-in key (next section), because a key only works for the addresses it lists.

## Making a sign-in key (Google Cloud, about 10 minutes, free)

You don't need a credit card. Skip any "free trial" or billing offers.

1. Go to `console.cloud.google.com/projectcreate` and create a project (any name).
2. Turn on **Google Sheets API** (`console.cloud.google.com/apis/library/sheets.googleapis.com`) and **Google Drive API** (`console.cloud.google.com/apis/library/drive.googleapis.com`).
3. Open `console.cloud.google.com/auth/overview` and click **Get started**:
   - **App name:** anything
   - **Support and contact email:** yours
   - **Audience:** External
4. Under **Audience → Test users**, add the Google account of everyone who will use the page (up to 100 people). **Add yourself too.** Google doesn't let the project's owner in automatically, and anyone missing from this list sees "Access blocked: … has not completed the Google verification process."
5. Under **Clients → Create client**:
   - Choose **Web application**.
   - Under **Authorized JavaScript origins**, add your page's address without the folder part, like `https://THEIR-NAME.github.io`. To try it on your own computer, also add `http://localhost:8765`.
6. Copy the **Client ID** (it ends in `.apps.googleusercontent.com`) into `site/config.js`, then commit. The page republishes by itself.

People added later need two things: access to the Drive folder, and a place on the test-user list.

## Starting fresh for another neighborhood

1. Make a Drive folder for the HOA.
2. Open the page, sign in, and paste the folder's link. The page creates the Sheet and the Map, Original files and History copies folders inside it.
3. Add the neighborhood's map file when the page asks. It holds the map, photos, addresses and name, and has to be made for each neighborhood.
4. Click **Load Excel file** and choose the HOA's homeowner list.
