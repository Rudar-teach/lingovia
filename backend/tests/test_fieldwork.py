import unittest
from uuid import uuid4

from backend.fieldwork import Entry, Run, evaluate, library, mission


class FieldMissions(unittest.TestCase):
    def test_every_route_is_finishable(self):
        for key, scene in library().items():
            with self.subTest(key=key):
                for first_answer in scene["steps"][0]["answers"]:
                    run = Run(key=key, id=uuid4(), entries=[])
                    state, _, _ = evaluate(run)
                    while not state["done"]:
                        step = scene["steps"][state["position"]]
                        answer = step["answers"][0] if run.entries else first_answer
                        run.entries.append(Entry(value=answer))
                        state, _, learned = evaluate(run)
                        self.assertTrue(state["last"]["correct"])
                        self.assertLessEqual(len(learned), len(scene["steps"]))
                    self.assertIsNone(state["question"])

    def test_wrong_and_guessed_entries_separately_reviewable(self):
        run = Run(
            key="cafe",
            id=uuid4(),
            entries=[Entry(value="La cuenta"), Entry(value="Un té", guessed=True)],
        )
        result, review, _ = evaluate(run)
        self.assertIn("limón", result["question"]["prompt"])
        self.assertEqual(len(review), 2)

    def test_share_links_reproduce_five_market_questions(self):
        scene = mission("share-" + "a" * 24)
        self.assertEqual(len(scene["steps"]), 5)
        self.assertEqual(scene, mission(scene["key"]))
        self.assertIsNone(mission("share-invalid"))
