"""Tests for scraper/seasonal_topics.py and its hook into weekly_edinburgh topic slicing.

Run: python3 scraper/test_seasonal_topics.py   (stdlib unittest; no network, no API key)
"""

from __future__ import annotations

import sys
import unittest
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import seasonal_topics as st  # noqa: E402
import weekly_edinburgh as weekly  # noqa: E402


def active(day: str):
    return weekly.seasonal.seasonal_topics(date.fromisoformat(day), weekly.Topic)


class ActiveTopicTests(unittest.TestCase):
    def test_christmas_plus_hogmanay_lead_in(self):
        names = [t.name for t in active("2026-12-17")]
        self.assertEqual(sum("Christmas" in n for n in names), 2)
        self.assertEqual(sum("Hogmanay" in n for n in names), 1)
        self.assertEqual(len(names), 3)
        self.assertIn("Edinburgh's Christmas rides, prices and resident discounts (14 Nov – 26 Dec)", names)

    def test_hogmanay_plus_skint_lead_in(self):
        names = [t.name for t in active("2026-12-27")]
        self.assertEqual(sum("Hogmanay" in n for n in names), 2)
        self.assertEqual(sum("(2 Jan – 31 Jan)" in n for n in names), 1)
        self.assertEqual(len(names), 3)

    def test_skint_january_plus_burns_lead_in(self):
        names = [t.name for t in active("2027-01-10")]
        self.assertEqual(sum("(2 Jan – 31 Jan)" in n for n in names), 2)
        self.assertEqual(sum(n.startswith("Burns Night") for n in names), 1)

    def test_burns_and_skint(self):
        names = [t.name for t in active("2027-01-20")]
        self.assertEqual(len(names), 3)
        self.assertTrue(any(n.startswith("Burns Night") for n in names))
        self.assertEqual(sum("(2 Jan – 31 Jan)" in n for n in names), 2)

    def test_all_upcoming_soonest_first(self):
        names = [t.name for t in active("2027-02-02")]
        self.assertEqual([n.split(" (")[0] for n in names], [
            "Lunar New Year events in Edinburgh, free and cheap",
            "Pancake Day offers in Edinburgh",
            "cheap Valentine's date ideas and deals in Edinburgh",
        ])

    def test_none_in_april(self):
        self.assertEqual(active("2027-04-10"), ())

    def test_cap_never_exceeded(self):
        d = date(2026, 11, 1)
        for i in range(0, 200):
            day = date.fromordinal(d.toordinal() + i)
            self.assertLessEqual(len(weekly.seasonal.seasonal_topics(day, weekly.Topic)), st.MAX_ACTIVE)

    def test_mode_and_priority_valid(self):
        for m in st.MOMENTS:
            for s in m.topics:
                self.assertIn(s.mode, ("offers", "whats-on", "calendar", "book-early"))
                self.assertGreaterEqual(s.priority, 75)
                self.assertLessEqual(s.priority, 95)

    def test_offers_are_deal_topics(self):
        topics = active("2026-12-17")
        self.assertTrue(any(weekly.is_deal_topic(t) for t in topics))


class SliceTests(unittest.TestCase):
    def test_seasonal_runs_every_weekday(self):
        for day in ("2026-12-17", "2027-01-20"):
            for t in active(day):
                self.assertEqual(weekly.topic_days(t), frozenset(range(7)), t.name)
                for wd in range(7):
                    self.assertIn(t, weekly.topic_slice(weekly.topics_for(date.fromisoformat(day)), wd))

    def test_topics_for_includes_seasonal(self):
        names = {t.name for t in weekly.topics_for(date(2026, 12, 17))}
        self.assertTrue({t.name for t in active("2026-12-17")} <= names)

    def test_static_topic_days_unchanged(self):
        snapshot = {
            "Hogmanay ticket releases": {0},
            "student deals in Edinburgh": {2, 5},
            "Edinburgh pub quiz nights": {0},
        }
        by_name = {t.name: t for t in weekly.TOPICS}
        for name, days in snapshot.items():
            self.assertEqual(weekly.topic_days(by_name[name]), frozenset(days), name)

    def test_static_names_not_seasonal(self):
        self.assertFalse({t.name for t in weekly.TOPICS} & st.SEASONAL_NAMES)

    def test_holiday_topics_still_two_days(self):
        t = weekly.Topic("Kids eat free and kids go free in Edinburgh over X (1 Jan)", "offers", ("a",), 90)
        self.assertEqual(len(weekly.topic_days(t)), 2)


if __name__ == "__main__":
    unittest.main()
