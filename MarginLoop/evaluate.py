"""Small reproducible paraphrase smoke test. No private data or online API."""

from unittest.mock import patch
import semantic
from engine import retrieve

cases = [
    ("The heart pumps blood around the body.", "Which organ drives circulation?"),
    (
        "Photosynthesis converts sunlight into chemical energy.",
        "How do plants make food from light?",
    ),
    (
        "Water boils at 100 degrees Celsius at sea level.",
        "At what temperature does liquid turn into steam?",
    ),
    ("Insulators resist the flow of electric current.", "What blocks electricity?"),
    (
        "A compiler translates code into machine instructions.",
        "What turns a program into executable commands?",
    ),
    ("The kidneys remove waste from blood.", "Which organs filter toxins?"),
]
items = [dict(id=i, title="Notes", body=text) for i, (text, _) in enumerate(cases)]


def measure():
    correct = 0
    for i, (_, query) in enumerate(cases):
        hits = retrieve(items, query)
        correct += bool(hits and hits[0]["id"] == i)
    return f"{correct}/{len(cases)}"


if __name__ == "__main__":
    with patch("semantic.encoder", return_value=None):
        print("Lexical top-1", measure())
    if semantic.encoder():
        print("Hybrid top-1", measure())
