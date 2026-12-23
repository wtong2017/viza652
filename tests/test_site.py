import re
import unittest
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse


ROOT = Path(__file__).resolve().parents[1]


class SiteParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = []
        self.links = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if "id" in attrs:
            self.ids.append(attrs["id"])
        if tag in ("a", "link") and "href" in attrs:
            self.links.append(attrs["href"])


class SiteTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.page = (ROOT / "index.html").read_text(encoding="utf-8")
        cls.site = SiteParser()
        cls.site.feed(cls.page)

    def test_internal_links_resolve(self):
        self.assertEqual(len(self.site.ids), len(set(self.site.ids)))
        for link in self.site.links:
            with self.subTest(link=link):
                if link.startswith("#"):
                    self.assertIn(link[1:], self.site.ids)
                elif not urlparse(link).scheme:
                    self.assertTrue((ROOT / link).is_file())

    def test_source_access_and_schedule_caveat_are_visible(self):
        self.assertIn("private GitHub repository", self.page)
        self.assertIn("Confirm changes with your instructor and Canvas", self.page)

    def test_reference_layout_sections_are_navigable(self):
        for section in ("about", "examples", "schedule"):
            with self.subTest(section=section):
                self.assertIn(section, self.site.ids)
                self.assertIn(f"#{section}", self.site.links)
        self.assertNotIn('id="materials"', self.page)
        self.assertNotIn('id="topics"', self.page)
        self.assertNotIn('class="resources-section', self.page)
        self.assertNotIn('class="challenge-card"', self.page)
        self.assertIn('<div class="section-kicker">THE COURSE</div>', self.page)
        self.assertIn("Fall 2026 VIZA 652 calendar", self.page)
        self.assertIn("Topics follow the weekly sequence in the 2024 syllabus", self.page)
        self.assertNotIn('class="calendar-topics"', self.page)
        self.assertNotIn("calendar-download", self.page)
        self.assertNotIn(".ics", self.page)
        self.assertIn("not assignment instructions or expected solutions", self.page)
        self.assertNotIn("Spring 2027", self.page)
        self.assertTrue((ROOT / "calendar.js").is_file())
        self.assertTrue((ROOT / "demos.js").is_file())

    def test_course_wordmark_and_source_links_remain_available(self):
        self.assertRegex(self.page, r'class="wordmark-course">VIZA 652')
        self.assertIn("Texas A&amp;M University", self.page)
        self.assertIn("assets/favicon.svg", self.site.links)
        favicon = (ROOT / "assets/favicon.svg").read_text(encoding="utf-8")
        self.assertIn(">652</text>", favicon)
        self.assertIn('fill="#500000"', favicon)
        for path in ("VIZA_652.pdf",):
            with self.subTest(path=path):
                self.assertTrue(any(link.endswith(path) for link in self.site.links))

    def test_all_challenge_examples_have_controls_without_material_links(self):
        self.assertEqual(re.findall(r"<span>Challenge (\d+)</span>", self.page),
                         [str(number) for number in range(1, 11)])
        self.assertEqual(len(re.findall(r'<div class="demo-canvas(?: demo-canvas-(?:square|wide))?" id="demo-', self.page)), 10)
        self.assertEqual(len(re.findall(r'<input id="[^"]+-control" type="range"', self.page)), 4)
        self.assertIn('id="sorting-sizes" type="text"', self.page)
        self.assertIn('id="polygon-sides" type="text"', self.page)
        for control in ("polygon-mode", "procedural-points"):
            with self.subTest(control=control):
                self.assertIn(f'id="{control}"', self.page)
        for interaction in ("data-demo-mode=", "data-demo-action="):
            with self.subTest(interaction=interaction):
                self.assertIn(interaction, self.page)
        self.assertFalse(any("/Challenges/" in link for link in self.site.links))
        self.assertNotIn("Challenge materials", self.page)
        self.assertIn("https://cdnjs.cloudflare.com/ajax/libs/p5.js/1.7.0/p5.min.js", self.page)
        self.assertIn('<label for="drawing-color">Drawing color</label>', self.page)
        self.assertIn('id="drawing-color" type="color"', self.page)
        self.assertLess(self.page.index("p5.min.js"), self.page.index('src="demos.js?v=drawing-color"'))
        self.assertNotIn("<svg id=\"demo-", self.page)
        self.assertNotIn("calendar-topic-note", self.page)
        self.assertNotIn("Suggested topic", self.page)

    def test_examples_are_source_grounded_and_do_not_claim_solution_status(self):
        demos = (ROOT / "demos.js").read_text(encoding="utf-8")
        for marker in ("starPoints", "Math.exp(2 * (1 - Math.hypot(dx, dy) / radius))",
                       "maxThreshold * (1 - state.step / 20)", "rgbToHsv",
                       "weights = [1, 6, 15, 20, 15, 6, 1]", "IntersectionObserver",
                       "orbit - radius * 2 + orbit / 5", "[100, 100, 50]", "[450, 400, 200]",
                       "assets/demos/small-toys.png", "[-1, 0, 1, -2, 0, 2, -1, 0, 1]",
                       "[0, -1, 0, -1, 5, -1, 0, -1, 0]"):
            with self.subTest(marker=marker):
                self.assertIn(marker, demos)
        self.assertIn("independent p5.js sketch", self.page)
        self.assertIn("shared image-filter sequence", self.page)
        self.assertTrue((ROOT / "assets/demos/small-toys.png").is_file())
        self.assertIn("Challenges 5", (ROOT / "README.md").read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
