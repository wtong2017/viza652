# VIZA 652 course website

A static course guide for Computing for Visualization I, based on the syllabus and
materials in [VIZA652-materials](https://github.com/wtong2017/VIZA652-materials).
The visual theme uses Aggie Maroon and white, with neutral web colors from
[Texas A&M's branding guidance](https://marcomm.tamu.edu/creative-platform/visual-style/web-branding/).
The course wordmark is text, not an official university logo.
The layout follows the portfolio-style structure of
[VIST272](https://wtong2017.github.io/VIST272/), adapted to the VIZA 652 materials.

## Run locally

Open `index.html` in a browser, or serve this directory with
`python3 -m http.server 8000` and visit `http://localhost:8000`.
No build step or dependencies are required. Run the link and structure checks with
`python3 -m unittest discover -s tests`.

The materials repository is private; its syllabus, challenge, lab, and example
links require a GitHub account with access. The syllabus contains conflicting
grading figures and its schedule may not describe the current offering, so the
site deliberately omits dates and percentages. Confirm current policies and
deadlines with the instructor and Canvas. Update the course overview, learning
path, and material links in `index.html` when the source materials change.
