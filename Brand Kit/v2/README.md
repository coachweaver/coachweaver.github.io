# CREW brand kit, version 2

The kit for Pit Crew at Greer Middle College. Start with `Pit-Crew-Brand-Guide.pdf` (12 pages). Everything it shows is in these folders.

| Folder | What's in it |
|---|---|
| `Pit-Crew-Brand-Guide.pdf` | The guide. Source is `guide/guide.html`, printed from Chrome. |
| `brief.md` | The design brief and what was wrong with the Codex kit. |
| `logo/` | The CREW wordmark: primary (navy and cyan), reversed (white and sky), navy, black and white versions. SVG plus 2400 px PNGs in `logo/png/`. |
| `logo/mark-pc*.svg` | The PC small mark: flat, on white, letters only, and the liquid glass tile (`mark-pc-glass.svg` for iPhone, `mark-pc-glass-clear.svg` with real transparency). |
| `logo/web/` | Favicons, app icons, the glass apple touch icon, `site.webmanifest`, and `head-snippet.html` with the tags to paste into a page. |
| `logo/alternates/`, `logo/explorations/` | Every concept round, kept for reference. Not for use. |
| `color/palette.json` | Colors with hex values, contrast numbers and rules. |
| `fonts/` | Archivo (upright and italic, variable) with its open font license. |
| `brand.css` | Font setup, color tokens and the type styles (display, numbers, label, body, caption). |
| `graphics/` | The lanes in five colors, both directions, plus the tonal navy pattern. |
| `templates/` | Six 1080 x 1350 posters as HTML with bracketed fields, and PNG previews. |
| `apparel/` | Team tee print art (front and back), flat mockups, and `Tee.md` for the vendor. |

## Still open

- **Official navy.** #073383 is a close match to the school navy, not confirmed. Check the school's official hex values and update `palette.json` and `brand.css` if they differ.
- **Approval of CREW** as the club's mark, and of PC as the small mark.
- **Vendor proof** for the tee before ordering. Check that the lane gaps stay open at 3.5 in.
- **Sports roster** for the game posters.
- **A photo poster.** A game poster in the "sports micrographics" style needs a real media team photo. None was available, so it wasn't made.
- **The old lanes-only mark** (in `alternates/`) can look like a menu icon. That's why PC replaced it.
- **The R** could get one more refinement pass on its leg if it reads too soft in print.
- **The app** now uses these colors and Archivo, with light, dark and device modes. Review it in both looks before the next deploy.
