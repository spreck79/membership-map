# The house list (Google Sheet)

All of the HOA's data lives in one Google Sheet, **HOA membership**, in the HOA's Drive folder. The page reads it and saves to it. You can also edit it directly in Google Sheets: everyone's page picks up the change within about 15 seconds.

**Template:** [templates/hoa-membership-template.xlsx](templates/hoa-membership-template.xlsx) has the four tabs with the right column names and made-up example rows (delete those). Two ways to use it:
- Fill in its **Houses** tab in Excel, then drag the file onto the open page: the page loads it as the new list.
- Or copy rows from it and paste them into the Sheet the page made for you ([moving-it.md](moving-it.md), step A4).

## Tabs

| Tab | What it holds | Who fills it in |
| --- | --- | --- |
| **Houses** | one row per house: owners, mailing address, dues paid each year | people, on the Map tab or in the Sheet |
| **HOA record** | money in and out, letters and events, one row each | people: uploaded or typed in on the Breakdown tab |
| **Change history** | every change made on the page, newest first | the page. Leave it alone. |
| **Settings** | a few optional texts, plus where the page keeps its files | both: see [moving-it.md, The Settings tab](moving-it.md#the-settings-tab) |

## Houses columns

Row 1 holds the column names, exactly as below. Leave a cell blank when you don't know it.

| Column | What goes in it |
| --- | --- |
| Property Address | the house's address, for example `123 Example St`. This is how a row finds its house on the map, so it must match the address in the map file. Never changes. |
| House #, Street | the same address split in two |
| Area | `City` or `Township`, if the neighborhood spans two. Leave blank if it doesn't. |
| Owner 1 First, Owner 1 Last, Owner 2 First, Owner 2 Last | the owners |
| Company or Trust | only when a company, trust or the city owns the house |
| Envelope Name | how letters and labels are addressed. Blank means the owner names. |
| Greeting | for example "Dear Pat". Blank means "Dear Neighbor". |
| Mail To Street, Mail To City, Mail To State, Mail To ZIP | only when mail goes somewhere other than the house |
| Email, Phone | contact details (board only: never on the public PDF) |
| New Owner Year | the year the current owners bought the house, if known |
| For Sale | the date the house was seen for sale. Blank if not for sale. Ticking **For sale** on the Map tab fills in today's date. |
| one column per year, for example `2025`, `2026` | dues paid that year, in dollars. Blank or 0 means not a member that year. |
| Total | the total paid (worked out by Excel; the page doesn't need it) |
| Notes | anything else |
| Updated | the date of the last change. The page fills it in. |

**Addresses:** `St`/`Street`, `Rd`/`Road`, `Ct`/`Court` and so on are treated as the same, and capitals don't matter.

**Closed years:** past dues years are locked on the page so they aren't changed by accident. To fix an old year, an editor ticks **Allow changes to closed years** in the ⚙ menu.

## HOA record columns

`Date`, `Item`, `Type`, `Amount`, `Sent to`, `How many`, `Notes`. One row for each thing: a bill, a donation, a letter, an event. A picnic that cost $450 is one row: it's both an event and a cost.

| Column | What goes in it |
| --- | --- |
| Date | the date, or just the year (`2026`) |
| Item | what it was, for example "Flowers at the entrance" |
| Type | what kind of row it is: see the table below |
| Amount | dollars, for example `450` |
| Sent to, How many | for letters: who got it and how many were sent |
| Notes | anything else. Lines typed in on the Breakdown tab say "Typed in" and the time here. |

**Type words the money sections understand:**

| Type | What it means |
| --- | --- |
| Starting balance | money in the bank at the start of that year. Savings now = this, plus each year's money in, minus money out since. The newest one counts. |
| Regular | a cost that comes every year (mowing, insurance, lights). Counts toward the members-needed goal. |
| One-off | a one-time cost (storm cleanup, an emergency repair). Left out of the yearly goal. |
| Planned repair | a future cost in its year (for example a brick wall in 2030). Not spending: the Savings section checks whether savings can cover it. |
| Income | money in that is not dues (interest, a fundraiser, a grant) |
| Expense | a cost. The page decides regular or one-off from its words: storm, repair, replaced, emergency and similar mean one-off, unless the same cost shows up in more than one year. |
| Letter, Event (or words like mailing, picnic, meeting) | an activity. Shows under "Mailings and events" next to that year's members. |

**Dues always come from the house list** (what each household paid that year). Dues rows in an HOA record are ignored, so nothing counts twice.

**The one goal everywhere:** how many paying members it takes to cover the regular yearly costs. One-off costs and planned repairs are left out of it.
