"""Optional offline MiniLM encoder. Run this file once to fetch verified weights."""

from pathlib import Path
from functools import lru_cache
from hashlib import sha256
from urllib.request import urlopen
import numpy as np

ROOT = Path(__file__).parent / "weights"
FILES = {
    "onnx/model_quint8_avx2.onnx": "b941bf19f1f1283680f449fa6a7336bb5600bdcd5f84d10ddc5cd72218a0fd21",
    "tokenizer.json": "be50c3628f2bf5bb5e3a7f17b1f74611b2561a3a27eeab05e5aa30f411572037",
}


@lru_cache(maxsize=1)
def encoder():
    if not all((ROOT / Path(name).name).exists() for name in FILES):
        return None
    try:
        from tokenizers import Tokenizer
        from onnxruntime import InferenceSession
    except ImportError:
        return None
    tokenizer = Tokenizer.from_file(str(ROOT / "tokenizer.json"))
    tokenizer.enable_padding()
    tokenizer.enable_truncation(max_length=256)
    model = InferenceSession(
        str(ROOT / "model_quint8_avx2.onnx"), providers=["CPUExecutionProvider"]
    )
    return tokenizer, model


def similarities(texts):
    tokenizer, model = encoder()
    batches = []
    for start in range(0, len(texts), 16):
        tokens = tokenizer.encode_batch(texts[start : start + 16])
        ids = np.asarray([t.ids for t in tokens], dtype=np.int64)
        mask = np.asarray([t.attention_mask for t in tokens], dtype=np.int64)
        hidden = model.run(
            None,
            dict(input_ids=ids, attention_mask=mask, token_type_ids=np.zeros_like(ids)),
        )[0]
        pooled = (hidden * mask[:, :, None]).sum(axis=1)
        batches.append(
            pooled / np.maximum(np.linalg.norm(pooled, axis=1, keepdims=True), 1e-9)
        )
    matrix = np.vstack(batches)
    return matrix[:-1] @ matrix[-1]


if __name__ == "__main__":
    ROOT.mkdir(exist_ok=True)
    for name, digest in FILES.items():
        with urlopen(
            "https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2/resolve/main/"
            + name,
            timeout=120,
        ) as response:
            data = response.read()
        if sha256(data).hexdigest() != digest:
            raise ValueError("Unexpected file checksum for " + name)
        (ROOT / Path(name).name).write_bytes(data)
    if encoder() is None:
        raise SystemExit("Install requirements-semantic.txt first.")
    print("MiniLM ready. Restart the server.")
