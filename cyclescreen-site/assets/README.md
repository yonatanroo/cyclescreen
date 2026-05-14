# Renders & assets

Drop your kiosk renders here. The site automatically picks them up.

## Required file names

| Filename | Used in | Recommended size |
|---|---|---|
| `render-hero.png` | Hero section (homepage) | 1600×1000 (16:10) |
| `render-trio.png` | Showroom gallery — wide shot | 1600×900 (16:9) |
| `render-black.png` | Gallery — Matte Black edition | 800×1000 (4:5) |
| `render-silver.png` | Gallery — Brushed Silver edition | 800×1000 (4:5) |
| `render-pearl.png` | Gallery — Pearl White edition | 800×1000 (4:5) |

## What happens if a file is missing?

The site automatically falls back to a **subtle premium placeholder**
(matte black gradient with vignette and brand label) — so the layout
never looks broken.

## How to add files

1. Save your PNG files using the exact filenames above
2. Place them in this `/assets/` folder
3. Refresh the page in your browser — the renders appear instantly

## Tips for premium results

- **PNG with transparency** is fine — the dark background blends seamlessly
- **JPG** also works (smaller file size for backgrounds)
- Avoid bright/white backgrounds in renders; the site is dark
- For sharpness on retina screens, render at 2× the target size

## Future renders you can add

To extend the site, drop additional renders with these names:

- `render-detail-1.png` — close-up of the touchscreen interface
- `render-detail-2.png` — kiosk in showroom lighting
- `render-installed.png` — kiosk installed next to bikes
- `dashboard-laptop.png` — laptop showing the admin dashboard
- `logo.svg` — your final brand logo (replaces inline SVG in nav)
