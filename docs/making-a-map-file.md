# Making a map file for your neighborhood

The map file is the one part that has to be made for each neighborhood. It's a single JSON file that holds the aerial photo, the houses, the streets, the lot lines and the neighborhood's name. It stays private in the HOA's Drive folder (in its **_data / Map (do not edit)** folder), because it contains addresses.

Making one means downloading public map data and combining it, which takes some programming. The easiest way is to ask an AI coding assistant (such as Claude Code) to do it. Give it this repo and the prompt at the end of this page.

## Where the data comes from (all free and public)

| Part | Where to get it (US) |
| --- | --- |
| Aerial photo | USGS NAIP imagery (`imagery.nationalmap.gov`), or your state's or county's aerial photos |
| House addresses and their locations | your county's GIS address points, or [OpenAddresses](https://openaddresses.io) |
| House outlines | [Microsoft Building Footprints](https://github.com/microsoft/USBuildingFootprints), or OpenStreetMap |
| Streets and ponds | [OpenStreetMap](https://www.openstreetmap.org) (through the Overpass API) |
| Lot lines (optional) | your county's or township's parcel GIS |
| City/township line (optional) | your county's GIS |

Check each source's license and put its credit in `credits`. OpenStreetMap, for example, needs "© OpenStreetMap contributors".

## The map's coordinates

Everything in the file is in **meters** on a flat map (Web Mercator), measured from the map's **top-left corner**: x grows to the right (east), and y grows downward (south). `corner` gives that top-left corner as `[latitude, longitude]`.

To turn a latitude and longitude into map x, y (R = 6378137):

```
mx(lon) = lon × π/180 × R
my(lat) = ln(tan(π/4 + lat × π/360)) × R
x = mx(lon) − mx(cornerLon)
y = my(cornerLat) − my(lat)
```

## The file's layout

```json
{
  "w": 2048, "h": 2048,
  "tile": 512,
  "tiles": [ { "x": 0, "y": 0, "f": "data:image/jpeg;base64,..." } ],
  "houses": [ { "k": "123 EXAMPLE ST", "c": [720.2, 1704.8], "p": [[704.9, 1713.2], [734.6, 1712.0], [734.0, 1695.6]], "a": "City" } ],
  "others": [[-25.2, 130.1]],
  "roads": [ { "n": "Example St", "w": "residential", "p": [[899.6, -54.0], [999.6, -51.9]] } ],
  "water": [ [[420.5, 2323.8], [449.2, 2323.8], [477.2, 2333.3]] ],
  "lots": { "123 EXAMPLE ST": [[685.5, 1673.9], [696.2, 1673.7], [714.0, 1674.2]] },
  "areaLine": [ [[1502.7, 1512.3], [1499.6, 1509.4]] ],
  "lotsrc": "Lot lines: Example County GIS",
  "base": { "lots": [[1041, 752, 972, 740, 974, 725]], "bld": [[1398, 2249, 1379, 2251, 1385, 2305]] },
  "place": {
    "name": "Example HOA", "sub": "The neighborhood's full name",
    "city": "Example Town", "state": "MI", "zip": "48000",
    "example": "123 EXAMPLE ST", "streetWord": "EXAMPLE",
    "corner": [40.1234, -85.5678],
    "credits": "Photo USGS NAIP · Streets © OpenStreetMap contributors · ...",
    "brand": "#1F4E79",
    "logo": "data:image/png;base64,..."
  }
}
```

| Key | What it is |
| --- | --- |
| `w`, `h` | the map's width and height in meters |
| `tile`, `tiles` | the aerial photo, cut into square tiles of `tile` meters. Each tile has its top-left `x`, `y` and the picture as a data URL (`f`). |
| `houses` | one entry per house in the HOA. `k`: its address in capitals, matching the **Property Address** in the Sheet. `c`: the middle of the house. `p`: the house's outline. `a` (optional): "City" or "Township". |
| `others` | the middle of every other building nearby (not in the HOA), as `[x, y]`. It helps shape the lots. |
| `roads` | streets: name (`n`), kind (`w`: residential, tertiary, service…) and line (`p`) |
| `water` | ponds, as outlines |
| `lots` (optional) | each house's real lot outline, by the same address key as `houses` |
| `areaLine` (optional) | the city/township line, as lines. Most HOAs have no such split: leave out `areaLine` and give every house the same `a` (or none), and the site hides City/Township everywhere (map, Breakdown, Mailings, reports, Excel). `place.areas: false` forces this. |
| `lotsrc` (optional) | credit for the lot lines |
| `base` (optional) | outlines of the lots (`lots`) and buildings (`bld`) around the neighborhood, for the drawn map style. Each one is a flat list of x, y numbers. |
| `place` | the neighborhood: `name`, `sub` (a second line), `city`, `state`, `zip` (for the return address on letters), `example` (an example address for the forms), `streetWord` (a word most street names share, or blank), `corner`, `credits`, `logo` (a PNG as a data URL) and, optionally, `brand` (the HOA's main color as `#rrggbb`). The site's buttons, highlights, map roads, street shading and reports take this color; without `brand` it is read from the logo, and without either it stays gold. |

## Prompt for an AI assistant

> I'm setting up the HOA membership map from this repo for my neighborhood: **(name, town, state)**. Read `docs/making-a-map-file.md` and `docs/house-list.md`. Build the private map file for my neighborhood from free public data (aerial photo, county address points, building footprints, OpenStreetMap streets and ponds, and county lot lines if available), in exactly that layout. Here is my homeowner list: **(attach it)**. Make sure every house's `k` matches its Property Address in my list, and tell me which houses didn't match. Put each data source's credit in `credits`. Save the file somewhere I can upload it to the _data / Map (do not edit) folder in my HOA's Google Drive.

Then upload the file to the **_data / Map (do not edit)** folder in the HOA's Drive folder. The page asks for it the first time if the Settings tab has no map file yet.
