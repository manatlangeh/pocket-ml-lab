import io
import os
import sqlite3
from contextlib import contextmanager
from datetime import date
from typing import Literal

import httpx
from fastapi import FastAPI, HTTPException, Request
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, ConfigDict
from pypdf import PdfReader
from starlette.middleware.trustedhost import TrustedHostMiddleware

from engine import answer, graph

app = FastAPI()
app.add_middleware(
    TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1", "testserver"]
)


@app.middleware("http")
async def local_only(request: Request, call_next):
    from fastapi.responses import PlainTextResponse

    if (
        request.url.path.startswith("/api/")
        and request.headers.get("x-neurodesk") != "1"
    ):
        return PlainTextResponse("Missing workspace header", 403)
    response = await call_next(request)
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Cache-Control"] = "no-store"
    return response


@contextmanager
def database():
    db = sqlite3.connect(os.getenv("NEURO_DB", "desk.sqlite"))
    db.row_factory = sqlite3.Row
    try:
        with db:
            db.execute("""CREATE TABLE IF NOT EXISTS item(
                id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT, title TEXT,
                body TEXT, due TEXT, done INTEGER DEFAULT 0)""")
            yield db
    finally:
        db.close()


def items():
    with database() as db:
        return [dict(row) for row in db.execute("SELECT * FROM item ORDER BY id DESC")]


class Entry(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    kind: Literal["Memory", "Document", "Task"]
    title: str = Field(min_length=1, max_length=180)
    body: str = Field(default="", max_length=200000)
    due: date | None = None


class Question(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    query: str = Field(min_length=1, max_length=500)
    report: bool = False
    source: int | None = None


@app.get("/api/state")
def state():
    rows = items()
    return dict(items=rows, edges=graph(rows), model=os.getenv("NEURO_MODEL"))


@app.post("/api/items")
def add(entry: Entry):
    with database() as db:
        cursor = db.execute(
            "INSERT INTO item(kind,title,body,due) VALUES(?,?,?,?)",
            (
                entry.kind,
                entry.title,
                entry.body or entry.title,
                entry.due.isoformat() if entry.due else None,
            ),
        )
        return {"id": cursor.lastrowid}


@app.delete("/api/items/{key}")
def delete(key: int):
    with database() as db:
        db.execute("DELETE FROM item WHERE id=?", (key,))
    return {}


@app.post("/api/toggle/{key}")
def toggle(key: int):
    with database() as db:
        db.execute("UPDATE item SET done=1-done WHERE id=? AND kind='Task'", (key,))
    return {}


@app.post("/api/ask")
def ask(question: Question):
    rows = [i for i in items() if question.source is None or i["id"] == question.source]
    return answer(rows, question.query, question.report)


@app.post("/api/import")
async def upload(request: Request, name: str = "upload.pdf"):
    data = bytearray()
    async for block in request.stream():
        data.extend(block)
        if len(data) > 8000000:
            raise HTTPException(413, "Maximum file size is 8 MB.")
    from starlette.concurrency import run_in_threadpool

    return await run_in_threadpool(parse, bytes(data), name)


def parse(data, name):
    try:
        if name.lower().endswith(".pdf"):
            pdf = PdfReader(io.BytesIO(data))
            if len(pdf.pages) > 100:
                raise HTTPException(413, "Limit PDF uploads to 100 pages.")
            text = "\f".join(page.extract_text() or "" for page in pdf.pages)
        else:
            text = data.decode("utf-8-sig")
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(422, "Use an unlocked PDF or UTF-8 text file.")
    if not text.strip() or len(text) > 200000:
        raise HTTPException(422, "Expected 1–200,000 characters of selectable text.")
    entry = Entry(kind="Document", title=name.strip()[:180] or "Document")
    entry.body = text  # Preserve page boundaries, including blank first pages.
    return add(entry)


@app.post("/api/research")
def research(q: Question):
    try:
        response = httpx.get(
            "https://en.wikipedia.org/w/api.php",
            params=dict(
                action="query",
                generator="search",
                gsrsearch=q.query,
                gsrlimit=4,
                prop="extracts|info",
                inprop="url",
                exintro=1,
                explaintext=1,
                exlimit=4,
                format="json",
                formatversion=2,
            ),
            headers={"User-Agent": "MarginLoop/1.0 (https://github.com/manatlangeh)"},
            timeout=10,
        )
        return response.raise_for_status().json().get("query", {}).get("pages", [])
    except (httpx.HTTPError, ValueError):
        raise HTTPException(502, "Wikipedia unavailable. Local search still works.")


app.mount("/", StaticFiles(directory="ui", html=True))
