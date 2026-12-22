#!/usr/bin/env python3
"""Headless QA for quiz SRS + custom scope/count + share cards (items 1-3).

Exercises real states in Chromium (Playwright): seeded localStorage dates
(migration of pre-SRS mistakes, due queue, advance/reset/master), a custom
single-surah session, a custom single-juz session bounded at 2:141, and
canvas PNG card generation for both quiz result and weekly wird
(Web Share absent headless -> download fallback must fire).

    python3 scripts/quiz_wird_qa.py
"""
from __future__ import annotations

import datetime
import functools
import http.server
import json
import re
import threading
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TODAY = datetime.date.today()


def ard(n):
    return str(n).translate(str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩"))


def d(offset: int) -> str:
    return (TODAY + datetime.timedelta(days=offset)).isoformat()


def ayahs(n: int) -> list[str]:
    return json.loads((ROOT / "quran-text" / f"{n:03d}.json").read_text())["ayahs"]


def static_checks() -> None:
    quiz = (ROOT / "quiz.js").read_text()
    counts = [int(x) for x in re.search(r"AYAH_COUNTS = \[([\d,]+)\]", quiz).group(1).split(",")]
    assert len(counts) == 114 and sum(counts) == 6236, counts
    for i, c in enumerate(counts, 1):
        assert len(ayahs(i)) == c, (i, c)
    juz = re.search(r"JUZ_START = \[(.*?)\];", quiz, re.S).group(1)
    seo = (ROOT / "seo-core.js").read_text()
    assert juz.replace(" ", "") in seo.replace(" ", ""), "juz table drifted from seo-core"
    assert "INTERVALS = [1, 3, 7, 14, 30]" in quiz
    card = (ROOT / "share-card.js").read_text()
    assert "1080" in card and "canShare" in card and "image/png" in card
    for page in ("memorization-quiz/index.html", "en/memorization-quiz/index.html",
                 "weekly-wird/index.html", "en/weekly-wird/index.html"):
        html = (ROOT / page).read_text()
        assert "/share-card.js?v=" in html, page
    print("static: ayah counts, juz table, intervals, share-card wiring OK")


def seed(page, quiz=None, wird=None):
    page.evaluate(
        """([quiz, wird]) => {
          if (quiz !== null) localStorage.setItem('sakina:quiz', JSON.stringify(quiz));
          if (wird !== null) localStorage.setItem('sakina:wird', JSON.stringify(wird));
        }""",
        [quiz, wird],
    )


def stored_quiz(page):
    return json.loads(page.evaluate("localStorage.getItem('sakina:quiz')"))


def answer_option(page, text):
    page.locator(".quiz-option", has_text=text).first.click()
    page.wait_for_selector("#quizNext")


def main() -> None:
    static_checks()
    from playwright.sync_api import sync_playwright

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass

    handler = functools.partial(Quiet, directory=str(ROOT))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{server.server_address[1]}"
    errors: list[str] = []

    with sync_playwright() as pw:
        # Prefer Playwright's bundled chromium; fall back to any installed
        # build (version skew between the package and ~/.cache is common).
        exe = None
        try:
            browser = pw.chromium.launch(args=["--no-sandbox"])
        except Exception:
            cands = sorted(Path.home().glob(
                ".cache/ms-playwright/chromium-*/chrome-linux64/chrome"))
            if not cands:
                raise
            exe = str(cands[-1])
            browser = pw.chromium.launch(executable_path=exe, args=["--no-sandbox"])
        page = browser.new_page(accept_downloads=True)
        page.on("pageerror", lambda e: errors.append(str(e)))

        # 1) Migration + due queue: legacy mistake (no step/due) is due today,
        #    overdue step-2 mistake is due, future one is not.
        page.goto(base + "/memorization-quiz/")
        page.wait_for_selector("#quizStart")
        seed(page, quiz={"streak": 3, "best": 5, "lastDay": d(-1), "day": d(0), "dayCount": 0,
                         "mistakes": [
                             {"s": 112, "a": 1, "mode": "next"},
                             {"s": 36, "a": 10, "mode": "next", "step": 2, "due": d(-1)},
                             {"s": 67, "a": 2, "mode": "next", "step": 1, "due": d(5)}]})
        page.reload()
        page.wait_for_selector("#quizReview")
        home = page.inner_text("#quizApp")
        assert "مراجعة مستحقة اليوم" in home and "٢ للمراجعة" in home, home
        assert "يس" in home and "الإخلاص" in home and "الملك" not in home.split("النطاق")[0], home
        print("due queue: 2 due (legacy migrated), future hidden OK")

        # Review session: oldest due first (36:11 prompt), correct -> step 3, +14d.
        page.click("#quizReview")
        page.wait_for_selector(".quiz-option")
        assert "١ / ٢" in page.inner_text("#quizApp")
        answer_option(page, ayahs(36)[11])
        m = {x["s"]: x for x in stored_quiz(page)["mistakes"]}
        assert m[36]["step"] == 3 and m[36]["due"] == d(14), m[36]
        assert "١٤" in page.inner_text(".quiz-srs")
        page.click("#quizNext")
        page.wait_for_selector(".quiz-option")
        answer_option(page, ayahs(112)[2])  # migrated legacy, correct -> step 1, +3d
        m = {x["s"]: x for x in stored_quiz(page)["mistakes"]}
        assert m[112]["step"] == 1 and m[112]["due"] == d(3), m[112]
        assert m[67]["due"] == d(5), m[67]
        print("SRS advance: step2->3 due +14d, legacy step0->1 due +3d OK")
        page.click("#quizNext")  # finish -> result 2/2 + card preview
        page.wait_for_selector("#quizShare")
        assert "٢ / ٢" in page.inner_text("#quizApp")
        page.wait_for_selector("#quizCardPreview:not([hidden])")
        dims = page.evaluate("() => { const i = document.getElementById('quizCardPreview');"
                             " return [i.naturalWidth, i.naturalHeight]; }")
        assert dims == [1080, 1080], dims
        page.locator("#quizCardPreview").screenshot(path="/tmp/sakina-quiz-card.png")
        wa = page.get_attribute(".quiz-wa", "href")
        assert wa.startswith("https://wa.me/?text=") and "%D9%A2%2F%D9%A2" in wa, wa
        with page.expect_download() as dl:
            page.click("#quizShare")
        download = dl.value
        assert download.suggested_filename == "sakina-quiz-result.png"
        download.save_as("/tmp/sakina-quiz-result.png")
        blob = Path("/tmp/sakina-quiz-result.png").read_bytes()
        assert blob[:8] == b"\x89PNG\r\n\x1a\n" and len(blob) > 20000, len(blob)
        page.wait_for_function("document.getElementById('quizShareStatus').textContent.length > 0")
        print(f"quiz card: 1080x1080 PNG {len(blob)}B, download fallback + WhatsApp link OK")

        # 2) Wrong answer resets to step 0 / tomorrow, lapses++.
        seed(page, quiz={"streak": 1, "mistakes": [
            {"s": 67, "a": 3, "mode": "next", "step": 3, "due": d(0), "lapses": 1}]})
        page.goto(base + "/memorization-quiz/")
        page.wait_for_selector("#quizReview")
        page.click("#quizReview")
        page.wait_for_selector(".quiz-option")
        correct = ayahs(67)[4]
        wrong = [t for t in page.locator(".quiz-option").all_inner_texts() if t != correct][0]
        answer_option(page, wrong)
        m = stored_quiz(page)["mistakes"][0]
        assert m["step"] == 0 and m["due"] == d(1) and m["lapses"] == 2, m
        print("SRS reset: wrong at step3 -> step0 due tomorrow, lapses 2 OK")

        # 3) Correct after the 30-day step masters (removes) the ayah.
        seed(page, quiz={"streak": 1, "mistakes": [
            {"s": 67, "a": 3, "mode": "next", "step": 4, "due": d(0)}]})
        page.reload()
        page.wait_for_selector("#quizReview")
        page.click("#quizReview")
        page.wait_for_selector(".quiz-option")
        answer_option(page, ayahs(67)[4])
        assert stored_quiz(page)["mistakes"] == []
        assert "أتقنتها" in page.inner_text(".quiz-srs")
        print("SRS mastery: correct at step4 removes from queue OK")

        # 4) Custom single surah (Al-Ikhlas), next-ayah, 5 questions.
        seed(page, quiz={"streak": 0, "mistakes": []})
        page.reload()
        page.wait_for_selector("#quizStart")
        page.click('[data-group="scope"][data-value="surah"]')
        page.select_option("#quizSurah", "112")
        page.click('[data-group="mode"][data-value="next"]')
        page.click('[data-group="count"][data-value="5"]')
        page.click("#quizStart")
        ikhlas = ayahs(112)
        for i in range(5):
            page.wait_for_selector(".quiz-option")
            assert f"{ard(i + 1)} / ٥" in page.inner_text("#quizApp")
            prompt = page.inner_text(".quiz-prompt").strip()
            answer_option(page, ikhlas[ikhlas.index(prompt) + 1])
            assert "الإخلاص" in page.inner_text(".quiz-ref")
            page.click("#quizNext")
        page.wait_for_selector("#quizShare")
        assert "٥ / ٥" in page.inner_text("#quizApp")
        prefs = stored_quiz(page)["prefs"]
        assert prefs == {"scope": "surah", "mode": "next", "count": 5, "surah": 112, "juz": 30}, prefs
        print("custom surah: Al-Ikhlas x5 next-ayah, 5/5, prefs persisted OK")

        # 4b) Which-surah inside one surah still offers 4 distinct options.
        page.click("#quizAgain")
        page.wait_for_selector("#quizStart")
        page.click('[data-group="mode"][data-value="which"]')
        page.click("#quizStart")
        page.wait_for_selector(".quiz-option")
        opts = page.locator(".quiz-option").all_inner_texts()
        assert len(set(opts)) == 4 and any("الإخلاص" in o for o in opts), opts
        print("custom surah which-mode: 4 distinct options incl. answer OK")

        # 5) Custom juz 1 (1:1 - 2:141), 20 questions, refs stay in bounds.
        seed(page, quiz={"streak": 0, "mistakes": [],
                         "prefs": {"scope": "juz", "mode": "next", "count": 20, "surah": 112, "juz": 1}})
        page.goto(base + "/memorization-quiz/")
        page.wait_for_selector("#quizStart")
        label = page.evaluate("document.querySelector('#quizJuz option[value=\"1\"]').textContent")
        assert "141" in label, label
        page.click("#quizStart")
        for i in range(20):
            page.wait_for_selector(".quiz-option")
            assert f"{ard(i + 1)} / ٢٠" in page.inner_text("#quizApp")
            page.locator(".quiz-option").first.click()
            page.wait_for_selector("#quizNext")
            ref = page.inner_text(".quiz-ref")
            mm = re.search(r"سورة (.+?) · الآية (\d+)", ref)
            assert mm and mm.group(1) in ("الفاتحة", "البقرة"), ref
            assert int(mm.group(2)) <= 141, ref
            page.click("#quizNext")
        page.wait_for_selector("#quizShare")
        assert "/ ٢٠" in page.inner_text("#quizApp")
        print("custom juz: juz 1 x20, every prompt within 1:1-2:141 OK")

        # 6) Wird card: seeded plan 2/7 done, share -> PNG download + preview.
        seed(page, quiz={"streak": 4, "mistakes": []},
             wird={"kind": "juz1", "startPage": 1, "weekStart": d(0),
                   "done": {d(0): 1, d(1): 1}, "counter": {}})
        page.goto(base + "/weekly-wird/")
        page.wait_for_selector("#wirdShare")
        wa = page.get_attribute("#wirdWhatsApp", "href")
        assert wa.startswith("https://wa.me/?text="), wa
        with page.expect_download() as dl:
            page.click("#wirdShare")
        download = dl.value
        assert download.suggested_filename == "sakina-wird.png"
        download.save_as("/tmp/sakina-wird.png")
        blob = Path("/tmp/sakina-wird.png").read_bytes()
        assert blob[:8] == b"\x89PNG\r\n\x1a\n" and len(blob) > 20000, len(blob)
        page.wait_for_selector("#wirdCardPreview:not([hidden])")
        page.locator("#wirdCardPreview").screenshot(path="/tmp/sakina-wird-card.png")
        print(f"wird card: PNG {len(blob)}B download fallback + preview + WhatsApp OK")

        # 7) English pages render the new UI.
        seed(page, quiz={"streak": 2, "mistakes": [{"s": 36, "a": 10, "mode": "next"}]})
        page.goto(base + "/en/memorization-quiz/")
        page.wait_for_selector("#quizReview")
        en = page.inner_text("#quizApp")
        assert "Review due today" in en and "One surah" in en and "One juz" in en, en
        page.goto(base + "/en/weekly-wird/")
        page.wait_for_selector("#wirdShare")
        assert "Share wird card" in page.inner_text("#wirdApp")
        print("EN pages: due queue, custom scope, wird share OK")

        browser.close()
    server.shutdown()
    assert not errors, errors
    print("quiz_wird_qa: ALL OK")


if __name__ == "__main__":
    main()
