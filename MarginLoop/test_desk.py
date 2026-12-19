import os
import unittest
from unittest.mock import patch
from tempfile import TemporaryDirectory
from pathlib import Path

import httpx
from fastapi.testclient import TestClient

from main import app


class DeskTests(unittest.TestCase):
    def setUp(self):
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        env = patch.dict(
            os.environ, NEURO_DB=str(Path(folder.name) / "test.sqlite"), NEURO_MODEL=""
        )
        env.start()
        self.addCleanup(env.stop)
        self.client = TestClient(app, headers={"X-NeuroDesk": "1"})

    def save(self, title="Orbit", body="Orbit launches in July.", kind="Memory"):
        return self.client.post(
            "/api/items", json=dict(title=title, body=body, kind=kind)
        ).json()["id"]

    def ask(self, **kwargs):
        return self.client.post(
            "/api/ask", json=dict(query="Orbit launch", **kwargs)
        ).json()

    def test_scope_and_page(self):
        key = self.save(body="Background\fOrbit launch in June.")
        self.save(body="Orbit launch in March.")
        self.assertEqual(self.ask(source=key)["hits"][0]["page"], 2)
        self.assertNotIn("March", self.ask(source=key)["text"])

    def test_no_evidence(self):
        self.save("Banana", "Tropical fruit")
        self.assertEqual(self.ask()["hits"], [])

    def test_task(self):
        key = self.save(kind="Task")
        self.client.post(f"/api/toggle/{key}")
        self.assertTrue(self.client.get("/api/state").json()["items"][0]["done"])
        self.client.delete(f"/api/items/{key}")
        self.assertFalse(self.ask()["hits"])

    def test_graph(self):
        self.save()
        self.save("July launch", "Orbit launches in July.")
        self.assertEqual(len(self.client.get("/api/state").json()["edges"]), 1)

    def test_import(self):
        self.assertEqual(
            self.client.post(
                "/api/import?name=brief.txt", content=b"Orbit launch"
            ).status_code,
            200,
        )
        self.assertEqual(self.ask()["hits"][0]["title"], "brief.txt")
        self.assertEqual(
            self.client.post("/api/import", content=b"broken").status_code, 422
        )

    def test_header(self):
        self.assertEqual(TestClient(app).get("/api/state").status_code, 403)

    @patch.dict(os.environ, NEURO_MODEL="local")
    @patch("engine.httpx.post")
    def test_model_and_fallback(self, post):
        self.save()
        post.return_value.raise_for_status.return_value.json.return_value = {
            "response": "July [1]"
        }
        self.assertEqual(self.ask()["text"], "July [1]")
        post.side_effect = httpx.ConnectError("offline")
        self.assertIn("July", self.ask(report=True)["text"])

    def test_invalid_query(self):
        self.assertEqual(
            self.client.post("/api/ask", json={"query": " "}).status_code, 422
        )

    def test_summary(self):
        self.save()
        r = self.client.post("/api/ask", json={"query": "summarize"})
        self.assertIn("July", r.json()["text"])

    @patch.dict(os.environ, NEURO_MODEL="local")
    @patch("engine.httpx.post")
    def test_review_guards(self, post):
        self.save()
        post.return_value.raise_for_status.return_value.json.return_value = {
            "response": "January [12]"
        }
        result = self.ask(report=True)
        self.assertEqual(post.call_count, 2)
        self.assertNotIn("January", result["text"])
        self.assertIn("July", result["text"])

    def test_review_lifecycle(self):
        key = self.save()
        card = dict(question="When?", excerpt="in July", source=key, page=1)

        def cards():
            return self.client.get("/api/state").json()["cards"]

        for _ in range(2):
            self.assertEqual(self.client.post("/api/cards", json=card).status_code, 200)
        self.assertEqual(len(cards()), 1)
        url = f"/api/cards/{cards()[0]['id']}/known"
        self.assertEqual(self.client.post(url).status_code, 200)
        self.assertEqual(self.client.post(url).status_code, 409)
        self.assertEqual(cards()[0]["stage"], 1)
        self.client.delete(f"/api/items/{key}")
        self.assertEqual(cards(), [])

    def test_reject_unverified_passage(self):
        card = dict(question="When?", excerpt="in June", source=self.save(), page=1)
        self.assertEqual(self.client.post("/api/cards", json=card).status_code, 409)
