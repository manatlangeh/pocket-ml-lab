"""Run with NEURO_MODEL set and Ollama running. Fails on fallback."""

import os
from engine import answer

if __name__ == "__main__":
    model = os.environ["NEURO_MODEL"]
    items = [
        dict(
            id=1,
            title="Capacitors",
            body="A capacitor stores energy in the electric field between its plates.",
        )
    ]
    for report in (False, True):
        response = answer(items, "Where is energy stored in a capacitor?", report)
        print(response["mode"], response["text"], flush=True)
        assert response["mode"].startswith(model)
        assert (
            "[1]" in response["text"] and "electric field" in response["text"].lower()
        )
