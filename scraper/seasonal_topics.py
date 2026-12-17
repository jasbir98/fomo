"""Dated seasonal research topics for the daily deals run (Christmas, Hogmanay, Skint January ...).

Mirrors holiday_topics() in weekly_edinburgh.py. KEEP SLUGS AND WINDOWS IN SYNC with
lib/season/moments.ts (the app's seasonal strip). A moment's topics are researched from
LEAD_IN_DAYS before the window starts until the window ends, so listings are staged before
the Home strip starts showing the moment.

This module has no import of weekly_edinburgh (it would be circular, and the script runs as
__main__): callers pass a `make_topic` factory, normally the Topic dataclass.

Run cadence: seasonal topics are time-critical, so topic_days() in weekly_edinburgh runs them on
ALL seven weekdays while active (SEASONAL_NAMES is the registry). At most MAX_ACTIVE (3) are
active on any one day, highest priority first. Cost assumption: ~3 extra research topics a day
on top of the ~1-2 static topics the weekday slice picks; the whole run is capped at $0.45
(--cap-usd) anyway, and topics are researched in priority order, so seasonal topics (priority
>= 75, most 89-95) cannot starve the high-priority book-early/resident-rewards topics.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta
from typing import Any, Callable

LEAD_IN_DAYS = 21
MAX_ACTIVE = 3
PER_ACTIVE = 2  # topics per moment that is under way


@dataclass(frozen=True)
class _Spec:
    name: str
    mode: str
    domains: tuple[str, ...]
    priority: int
    family: bool = False


@dataclass(frozen=True)
class SeasonalMoment:
    slug: str  # same as lib/season/moments.ts
    start: date  # moment window (event dates), inclusive
    end: date
    topics: tuple[_Spec, ...]

    @property
    def date_range(self) -> str:
        def fmt(d: date) -> str:
            return f"{d.day} {d.strftime('%b')}"
        return fmt(self.start) if self.start == self.end else f"{fmt(self.start)} – {fmt(self.end)}"

    def active(self, today: date) -> bool:
        return self.start - timedelta(days=LEAD_IN_DAYS) <= today <= self.end


def _d(s: str) -> date:
    return date.fromisoformat(s)


MOMENTS: tuple[SeasonalMoment, ...] = (
    SeasonalMoment("christmas-2026", _d("2026-11-14"), _d("2026-12-26"), (
        _Spec("Edinburgh's Christmas rides, prices and resident discounts", "offers",
              ("edwinterfest.com", "edinburgh.org/residentrewards"), 95),
        _Spec("free and cheap Christmas events in Edinburgh: carols, lights, markets, family", "calendar",
              ("edwinterfest.com", "edinburgh.org", "stgilescathedral.org.uk", "cathedral.net", "edinburghmuseums.org.uk"), 94),
        _Spec("Edinburgh Christmas student and under-26 deals", "offers",
              ("youngscot.org", "capitaltheatres.com", "lyceum.org.uk"), 93),
    )),
    SeasonalMoment("hogmanay-2026", _d("2026-12-27"), _d("2027-01-01"), (
        _Spec("free and cheap Hogmanay and New Year's Day events in Edinburgh", "calendar",
              ("edwinterfest.com/hogmanay", "edinburgh.org", "nms.ac.uk"), 92),
        _Spec("Hogmanay ceilidhs and parties under £20", "whats-on",
              ("summerhall.co.uk", "fatsoma.com", "edinburgh.org"), 90),
    )),
    SeasonalMoment("skint-january-2027", _d("2027-01-02"), _d("2027-01-31"), (
        _Spec("free and under-£5 things to do in Edinburgh in January", "calendar",
              ("edinburgh.org", "edinburghmuseums.org.uk", "nationalgalleries.org"), 91),
        _Spec("January student deals and Welcome Week offers in Edinburgh", "offers",
              ("eusa.ed.ac.uk", "napierstudents.com", "hwunion.com", "studentbeans.com"), 89),
    )),
    SeasonalMoment("burns-night-2027", _d("2027-01-18"), _d("2027-01-25"), (
        _Spec("Burns Night suppers and ceilidhs in Edinburgh, free and cheap", "calendar",
              ("edinburgh.org", "summerhall.co.uk", "edinburghmuseums.org.uk"), 94),
    )),
    SeasonalMoment("lunar-new-year-2027", _d("2027-02-06"), _d("2027-02-08"), (
        _Spec("Lunar New Year events in Edinburgh, free and cheap", "calendar",
              ("edinburgh.org", "nms.ac.uk", "eusa.ed.ac.uk"), 76),
    )),
    SeasonalMoment("pancake-day-2027", _d("2027-02-09"), _d("2027-02-09"), (
        _Spec("Pancake Day offers in Edinburgh", "offers",
              ("designmynight.com/edinburgh", "edinburgh.org"), 75),
    )),
    SeasonalMoment("valentines-2027", _d("2027-02-11"), _d("2027-02-14"), (
        _Spec("cheap Valentine's date ideas and deals in Edinburgh", "offers",
              ("designmynight.com/edinburgh", "edinburgh.org/planning/offers-deals/"), 80),
    )),
    SeasonalMoment("mothers-day-2027", _d("2027-03-05"), _d("2027-03-07"), (
        _Spec("Mother's Day deals and free things to do in Edinburgh", "offers",
              ("designmynight.com/edinburgh", "edinburgh.org"), 77, ),
    )),
    SeasonalMoment("st-patricks-2027", _d("2027-03-13"), _d("2027-03-17"), (
        _Spec("St Patrick's Day events and offers in Edinburgh", "whats-on",
              ("edinburgh.org", "designmynight.com/edinburgh"), 75),
    )),
    SeasonalMoment("easter-2027", _d("2027-03-26"), _d("2027-04-05"), (
        _Spec("free and cheap Easter events in Edinburgh", "calendar",
              ("edinburgh.org", "edinburghmuseums.org.uk", "rbge.org.uk"), 78, True),
    )),
)


def _topic_name(m: SeasonalMoment, spec: _Spec) -> str:
    return f"{spec.name} ({m.date_range})"


# Every name seasonal_topics can ever return: topic_days() runs these on all 7 weekdays.
SEASONAL_NAMES: frozenset[str] = frozenset(_topic_name(m, s) for m in MOMENTS for s in m.topics)


def seasonal_topics(today: date, make_topic: Callable[..., Any] | None = None) -> tuple[Any, ...]:
    """The seasonal topics active on `today` (at most MAX_ACTIVE; see module docstring for the rule).

    `make_topic(name, mode, seeds, priority, family=...)` builds the caller's Topic; defaults to
    weekly_edinburgh.Topic (imported lazily, only when the script has already loaded it).
    """
    if make_topic is None:
        import sys
        mod = sys.modules.get("weekly_edinburgh") or sys.modules.get("__main__")
        make_topic = mod.Topic  # type: ignore[union-attr]
    in_window = [m for m in MOMENTS if m.start <= today <= m.end]
    upcoming = sorted((m for m in MOMENTS if m.active(today) and today < m.start), key=lambda m: m.start)
    chosen: list[tuple[str, _Spec]] = []
    # Moments under way: up to PER_ACTIVE topics each, best moment first.
    for m in sorted(in_window, key=lambda m: -max(s.priority for s in m.topics)):
        for spec in sorted(m.topics, key=lambda s: (-s.priority, s.name))[:PER_ACTIVE]:
            chosen.append((_topic_name(m, spec), spec))
    # Then each upcoming (lead-in) moment gets its single best topic, soonest first.
    for m in upcoming:
        spec = sorted(m.topics, key=lambda s: (-s.priority, s.name))[0]
        chosen.append((_topic_name(m, spec), spec))
    return tuple(make_topic(name, s.mode, s.domains, s.priority, family=s.family) for name, s in chosen[:MAX_ACTIVE])
