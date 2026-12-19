"""Run from MarginLoop with MiniLM installed via python -m demo.build."""

import json
from pathlib import Path
from engine import retrieve
from semantic import encoder

samples = [
    (
        "Capacitors",
        "Where is energy stored in a capacitor?",
        "A capacitor stores energy in the electric field between its plates.",
    ),
    (
        "Induction",
        "What happens when magnetic flux changes?",
        "A changing magnetic flux through a coil induces an electromotive force that opposes the change in flux.",
    ),
    (
        "Optics",
        "Why does light bend at a boundary?",
        "Refraction occurs when light enters a different medium at an oblique angle and its speed changes.",
    ),
    (
        "Electrostatics",
        "How does distance affect electric force?",
        "Doubling the separation between two point charges reduces the electrostatic force to one quarter of its original value.",
    ),
    (
        "Circuits",
        "What does a resistor do?",
        "A resistor limits electric current and converts electrical energy into heat.",
    ),
    (
        "Photons",
        "What determines the energy of one photon?",
        "The energy of a photon equals Planck’s constant multiplied by its frequency.",
    ),
]
if not encoder():
    raise SystemExit("Install MiniLM first")
items = [dict(id=i, title=t, body=b) for i, (t, q, b) in enumerate(samples)]
data = []
for i, (t, q, b) in enumerate(samples):
    hits = retrieve(items, q)
    print(t, hits[0]["id"])
    data.append(dict(title=t, q=q, text=b, match=hits[0]["id"]))
Path("demo/notes.js").write_text(
    "const notes=" + json.dumps(data, ensure_ascii=False) + ";\n"
)
