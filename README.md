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
No build step or dependencies are required. Run `python3 -m unittest discover -s tests`
and `node --test tests/*.cjs` for the calendar and interactive example checks.
The course overview summarizes the source syllabus. The Fall 2026 calendar
uses the supplied Tuesday/Thursday meeting time and the linked College
Station Registrar dates. It excludes Thanksgiving and the December 1 Friday
redefined day. Check the Registrar calendar for updates before reusing this schedule; the
downloaded calendar does not automatically sync changes. Suggested calendar
topics are mapped by week from the older syllabus and are not a confirmed
Fall 2026 sequence. The downloadable events carry the same caveat.

The six slider-based graphics are independent illustrations inspired by
selected challenge topics, not assignment instructions or solutions. They use
local JavaScript and SVG, work with a keyboard, and need no third-party library.

The materials repository is private; its syllabus, challenge, lab, and example
links require a GitHub account with access. The syllabus contains conflicting
grading figures and its schedule may not describe the current offering, so the
site does not use its historical dates or grading percentages. Confirm current
policies and deadlines with the instructor and Canvas. Update the course
overview and syllabus link in `index.html` when the source materials change.
