# VIZA 652 course website

A static course guide for Computing for Visualization I, based on the syllabus and
materials in [VIZA652-materials](https://github.com/wtong2017/VIZA652-materials).
The editorial layout follows [VIST272](https://wtong2017.github.io/VIST272/),
adapted to the VIZA 652 materials, with Aggie Maroon and neutral colors from
[Texas A&M's web branding guidance](https://marcomm.tamu.edu/creative-platform/visual-style/web-branding/).
The wordmark is text, not an official university logo.

## Run locally

Open `index.html` in a browser, or serve this directory with
`python3 -m http.server 8000` and visit `http://localhost:8000`.
No build step or local dependencies are required. The interactive examples
load p5.js 1.7.0 from cdnjs. Run `python3 -m unittest discover -s tests`
and `node --test tests/*.cjs` for the calendar and interactive example checks.
The course overview summarizes the source syllabus. The Fall 2026 calendar
uses the supplied Tuesday/Thursday meeting time and the linked College
Station Registrar dates. It excludes Thanksgiving and the December 1 Friday
redefined day. Check the Registrar calendar for updates before reusing this
schedule. Meeting topics follow the weekly sequence in the 2024 syllabus.

The ten p5.js sketches independently translate mechanics from the available
challenge sources: square sorting, oriented regular polygons, affine star
transforms, a drawing surface, orbiting systems, pixel-density metaballs,
cubic Bézier curves, jittered procedural transforms, an HSV wheel, and image
convolution. They are interactive demonstrations, not assignment instructions
or solutions; the convolution demo uses VIST272's public `small-toys.png`
sample for the shared assignment. Sliders,
selects, tool buttons, pointer/touch gestures, and keyboard shortcuts are
available as appropriate to each sketch. Canvases resize with their cards, and
the animated examples respect reduced-motion preferences. The square example
takes two or three space-separated positive sizes and scales the screen-shaped
window into its card; values must fit the frame. The polygon example accepts
space-separated side-count lists and offers the advanced flat-bottom orientation.
The drawing example uses separate committed and preview layers for sketching,
rectangles, center-and-radius circles, and text annotations. Select red, green,
blue, or black from the in-canvas palette or use keys 1–4 while the canvas is
focused; each new drawing retains its selected color.
Adjusting the color or filter slider pauses its automatic sequence. Challenges 5
(stars and planets), 6 (implicit fields), and 10 (convolution) share their
assignment mechanics with VIST272 and follow the corresponding source
behaviors while retaining VIZA 652 labels and accessible controls. The other
challenge examples remain specific to VIZA 652's source materials.

The materials repository is private; its syllabus link requires a GitHub
account with access. The syllabus contains conflicting
grading figures and its schedule may not describe the current offering, so the
site does not use its historical dates or grading percentages. Confirm current
policies and deadlines with the instructor and Canvas. Update the course
overview and syllabus link in `index.html` when the source materials change.
