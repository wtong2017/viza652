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

    def test_all_challenge_folders_are_linked(self):
        paths = {
            int(match.group(1))
            for link in self.site.links
            if (match := re.fullmatch(
                r"https://github\.com/wtong2017/VIZA652-materials/tree/main/Challenges/Challenge(\d+)",
                link,
            ))
        }
        self.assertEqual(paths, set(range(1, 11)))

    def test_source_access_and_schedule_caveat_are_visible(self):
        self.assertIn("private GitHub repository", self.page)
        self.assertIn("conflicting grading figures", self.page)
        self.assertIn("confirm current dates", self.page)

    def test_reference_layout_sections_are_navigable(self):
        for section in ("about", "topics", "materials"):
            with self.subTest(section=section):
                self.assertIn(section, self.site.ids)
                self.assertIn(f"#{section}", self.site.links)
        self.assertIn("not current meeting dates or deadlines", self.page)

    def test_course_wordmark_and_source_links_remain_available(self):
        self.assertRegex(self.page, r'class="wordmark-course">VIZA 652')
        self.assertIn("Texas A&amp;M University", self.page)
        for path in ("VIZA_652.pdf", "Labs/Lab1", "LectureExample"):
            with self.subTest(path=path):
                self.assertTrue(any(link.endswith(path) for link in self.site.links))


if __name__ == "__main__":
    unittest.main()
