# Images

Pictures on the home page live in `public/img/photos/` as WebP, each under 250 KB (a test checks this).

- `doctor.webp`: 800 x 800, transparent background. Shown where the dotted stream starts, set in `public/js/hero-call.js`.
- The four people: 1600 x 1200 (4:3), subject in the centre third, because the frame crops with `object-fit: cover`. Listed with their alt text in `PEOPLE` in `public/js/home/hero.js`.

To replace one, save the new file under the same name, then update its alt text and `public/CREDITS.md`. No text or logos in the picture. Use only pictures whose license allows it.

`og-image.png` (1200 x 630) is the preview shown when the link is shared: a screenshot of the home page.
