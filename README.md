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
and `node --test tests/test_calendar.cjs` for the structure and calendar checks.
The learning path groups topics from the source syllabus; the separate Spring 2027
calendar uses the supplied Tuesday/Thursday meeting time and the linked College
Station Registrar dates. It excludes spring break and the May 4 Friday redefined
day. Check the Registrar calendar for updates before reusing this schedule; the
downloaded calendar does not automatically sync changes.

The materials repository is private; its syllabus, challenge, lab, and example
links require a GitHub account with access. The syllabus contains conflicting
grading figures and its schedule may not describe the current offering, so the
site deliberately omits dates and percentages. Confirm current policies and
deadlines with the instructor and Canvas. Update the course overview, learning
path, and material links in `index.html` when the source materials change.
