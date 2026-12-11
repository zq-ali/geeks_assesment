import asyncio
import io
import json
import time
import unittest
from pathlib import Path
from unittest.mock import patch

import httpx

from starter.stream_client import Dashboard, analyze, live, normalize, read_replay


def event(event_id, timestamp, wiki="enwiki", title="Mars"):
    return normalize({
        "id": event_id, "type": "edit", "timestamp": timestamp, "wiki": wiki, "title": title,
    })


class DashboardTests(unittest.TestCase):
    def test_rolling_boundaries_and_deduplication(self):
        dashboard = Dashboard()
        for edit in (event(1, 1000), event(1, 1000), event(2, 940), event(3, 700)):
            dashboard.add(edit, 1000)
        snapshot = dashboard.snapshot(1000)
        self.assertEqual(snapshot["editsPerMinute"], 1)
        self.assertEqual(snapshot["topPages"][0]["count"], 2)
        self.assertEqual(dashboard.snapshot(1300)["edits"], [])

    def test_wiki_filter_separates_identical_titles_and_ids(self):
        dashboard = Dashboard()
        dashboard.add(event(1, 1000), 1000)
        dashboard.add(event(1, 1000, wiki="frwiki"), 1000)
        self.assertEqual(len(dashboard.snapshot(1000)["topPages"]), 2)
        filtered = dashboard.snapshot(1000, "frwiki")
        self.assertEqual(filtered["editsPerMinute"], 1)
        self.assertEqual(filtered["topPages"], [{"wiki": "frwiki", "title": "Mars", "count": 1, "url": None}])
        self.assertEqual(filtered["wikis"], ["enwiki", "frwiki"])

    def test_future_events_do_not_count_until_their_timestamp(self):
        dashboard = Dashboard()
        dashboard.add(event(1, 1001), 1000)
        self.assertEqual(dashboard.snapshot(1000)["editsPerMinute"], 0)
        self.assertEqual(dashboard.snapshot(1001)["editsPerMinute"], 1)

    def test_timestamp_normalization(self):
        self.assertEqual(event(1, 1794996000000)["timestamp"], 1794996000)
        change = normalize({
            "type": "new", "wiki": "enwiki", "title": "Mars",
            "meta": {"id": "event-1", "dt": "2026-11-18T10:00:00Z"},
        })
        self.assertEqual(change["timestamp"], 1794996000)

    def test_top_page_urls_use_the_correct_project(self):
        dashboard = Dashboard()
        for wiki, url in (("enwiki", "https://en.wikipedia.org/wiki/Mars"),
                          ("frwiki", "https://fr.wikipedia.org/wiki/Mars"),
                          ("otherwiki", "https://en.wikipedia.org.example.com/wiki/Mars")):
            dashboard.add(normalize({
                "id": 1, "wiki": wiki, "type": "edit", "title": "Mars",
                "timestamp": 1000, "title_url": url,
            }), 1000)
        self.assertEqual(
            {page["wiki"]: page["url"] for page in dashboard.snapshot(1000)["topPages"]},
            {"enwiki": "https://en.wikipedia.org/wiki/Mars",
             "frwiki": "https://fr.wikipedia.org/wiki/Mars", "otherwiki": None},
        )

    def test_replay_reads_usable_events_past_malformed_line(self):
        recording = Path(__file__).resolve().parents[1] / "sample_events.jsonl"
        edits = read_replay(recording)
        self.assertGreater(len(edits), 1000)
        self.assertEqual(edits[-1]["timestamp"] - edits[0]["timestamp"], 719)


class IngestionTests(unittest.IsolatedAsyncioTestCase):
    async def test_live_reader_processes_sse_frames(self):
        state = Dashboard()
        raw = {"id": 1, "wiki": "enwiki", "type": "edit", "title": "Mars", "timestamp": time.time()}
        body = f": keepalive\n\ndata: invalid\n\ndata: {json.dumps(raw)}\n\n"
        response = io.BytesIO(body.encode())
        with patch("starter.stream_client.urlopen", return_value=response):
            with patch("starter.stream_client.asyncio.sleep", side_effect=asyncio.CancelledError):
                with self.assertRaises(asyncio.CancelledError):
                    await live(state)
        self.assertEqual(state.snapshot(time.time())["editsPerMinute"], 1)
        self.assertTrue(response.closed)


class AnalysisTests(unittest.IsolatedAsyncioTestCase):
    async def test_summary_and_flags_are_added_to_the_snapshot(self):
        state = Dashboard()
        now = time.time()
        edit = event(1, now)
        state.add(edit, now)

        def complete(request):
            payload = json.loads(request.content)
            self.assertEqual(payload["response_format"], {"type": "json_object"})
            inputs = json.loads(payload["messages"][1]["content"])
            self.assertEqual(set(inputs), {"topPages", "candidates"})
            candidates = inputs["candidates"]
            self.assertEqual([candidate["id"] for candidate in candidates], [edit["id"]])
            result = {"summary": "Mars is the most-edited page.",
                      "flags": {edit["id"]: "Possible repeated disruption.", "unknown": "Ignore"}}
            return httpx.Response(200, json={"choices": [{"message": {"content": json.dumps(result)}}]})

        async def tick(_seconds):
            if state.ai_status == "ready":
                raise asyncio.CancelledError

        client = httpx.AsyncClient(transport=httpx.MockTransport(complete))
        with patch("starter.stream_client.httpx.AsyncClient", return_value=client):
            with patch("starter.stream_client.asyncio.sleep", side_effect=tick):
                with self.assertRaises(asyncio.CancelledError):
                    await analyze(state, "test-model", "https://example.test/chat/completions", "test-key")
        snapshot = state.snapshot(time.time())
        self.assertEqual(snapshot["summary"], "Mars is the most-edited page.")
        self.assertEqual(snapshot["edits"][0]["flag"], "Possible repeated disruption.")
        self.assertNotIn("unknown", state.flags)
