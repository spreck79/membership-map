# The house list (Google Sheet)

All of the HOA's data lives in one Google Sheet in the HOA's Drive folder. The page reads it and saves to it. You can also edit it directly in Google Sheets: everyone's map picks up the change within about 15 seconds.

**Template:** [templates/hoa-membership-template.xlsx](templates/hoa-membership-template.xlsx) has the four tabs with the right column names and one made-up example row in each. To use it, open Google Drive, click **New → File upload**, choose the template, then open it and click **File → Save as Google Sheets**. Or let the page make an empty Sheet for you (see [moving-it.md](moving-it.md), "Starting fresh").

## Tabs

| Tab | What it holds |
| --- | --- |
| **Houses** | one row per house: owners, mailing address, dues by year |
| **HOA record** | money in and out, and what the HOA did (letters, events), one row each. The Breakdown view uses it. |
| **Change history** | every change made on the page, newest first. The page fills this in; leave it alone. |
| **Settings** | where the page finds the map file, folders and plane relay. The page fills this in. |

## Houses columns

Row 1 holds the column names, exactly as below. Leave a cell blank when you don't know it.

| Column | What goes in it |
| --- | --- |
| Property Address | the house's address, e.g. `123 Example St`. This is how a row finds its house on the map, so it must match the address in the map file. |
| House #, Street | the same address split in two |
| Area | e.g. City or Township, if the neighborhood spans two |
| Owner 1 First, Owner 1 Last, Owner 2 First, Owner 2 Last | the owners |
| Company or Trust | only when a company, trust or the city owns the house |
| Envelope Name | how letters are addressed. Blank means the owner names. |
| Greeting | e.g. "Dear Pat". Blank means "Dear Neighbor". |
| Mail To Street, City, State, ZIP | only when mail goes somewhere other than the house |
| Email, Phone | contact details |
| New Owner Year | the year the current owners bought the house |
| For Sale | anything here marks the house for sale on the map |
| one column per year, e.g. `2026` | dues paid that year, in dollars. Blank or 0 means not a member that year. |
| Total, Notes, Updated | the total paid, notes, and the date of the last change (the page fills in Updated) |

**Addresses:** `St`/`Street`, `Rd`/`Road`, `Ct`/`Court` and so on are treated as the same, and capitals don't matter.

## HOA record columns

`Date`, `Item`, `Type` (e.g. Expense, Income, Letter, Event), `Amount`, `Sent to`, `How many`, `Notes`.
