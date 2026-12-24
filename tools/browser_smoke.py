from __future__ import annotations

import argparse
import sys
import functools
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
EDGE = Path(r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Run desktop and mobile browser acceptance checks.")
    parser.add_argument("--headed", action="store_true", help="Show the browser window while testing.")
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=ROOT / "verification",
        help="Directory for acceptance screenshots.",
    )
    return parser.parse_args()


def wait_for_scene(page) -> None:
    page.wait_for_function("document.querySelector('.background.is-ready.is-active') !== null")


def assert_list_end_visible(page, list_selector: str) -> None:
    """Scroll a side-panel list to its end; the last item must be fully on screen."""
    box = page.evaluate(
        """selector => {
            const list = document.querySelector(selector);
            const previous = list.scrollTop;
            list.scrollTop = list.scrollHeight;
            const bottom = list.lastElementChild.getBoundingClientRect().bottom;
            const result = {
                bottom,
                listBottom: list.getBoundingClientRect().bottom,
                viewport: window.innerHeight,
                scrollable: list.scrollHeight > list.clientHeight,
                squashed: [...list.children].filter(item => item.scrollHeight > item.clientHeight + 1).length,
            };
            list.scrollTop = previous;
            return result;
        }""",
        list_selector,
    )
    assert box["scrollable"], f"{list_selector} is too short to exercise scrolling: {box}"
    assert box["squashed"] == 0, f"{list_selector} squashes its items: {box}"
    assert box["bottom"] <= box["listBottom"] + 1, f"{list_selector} clips its last item: {box}"
    assert box["listBottom"] <= box["viewport"], f"{list_selector} runs off screen: {box}"


def assert_full_log_fits(page) -> None:
    page.evaluate("() => WanxiangGame.test.goToChapter(0, 100, 0)")
    page.wait_for_function("document.querySelector('#beatIndex').textContent === '101'")
    page.evaluate("() => document.querySelector('#logBtn').click()")
    page.wait_for_selector("#logPanel.is-open")
    assert_list_end_visible(page, "#textLog")
    page.click("#closeLogBtn")


def main(args: argparse.Namespace) -> None:
    screenshots = args.output_dir.resolve()
    screenshots.mkdir(parents=True, exist_ok=True)
    errors: list[str] = []

    handler = functools.partial(SimpleHTTPRequestHandler, directory=str(ROOT))
    server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    server_thread = threading.Thread(target=server.serve_forever, daemon=True)
    server_thread.start()
    url = f"http://127.0.0.1:{server.server_port}/"

    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(headless=not args.headed, executable_path=str(EDGE))
            desktop = browser.new_page(viewport={"width": 1440, "height": 900})
            desktop.on("pageerror", lambda error: errors.append(str(error)))
            desktop.on("console", lambda message: errors.append(message.text) if message.type == "error" else None)
            desktop.goto(url, wait_until="networkidle")
            desktop.evaluate("localStorage.clear()")
            desktop.reload(wait_until="networkidle")
            desktop.wait_for_selector("#titleMeta")
            assert "430 章" in desktop.locator("#titleMeta").inner_text()
            assert desktop.locator("#textSpeedValue").inner_text() == "标准"
            assert desktop.locator("#ambientVolumeValue").inner_text() == "22%"
            assert desktop.locator("#app").get_attribute("data-audio-base") == "cosmic"
            assert desktop.locator("html").get_attribute("data-audio-state") == "idle"
            desktop.screenshot(path=str(screenshots / "desktop-title-current.png"), full_page=True)
            desktop.evaluate("WanxiangGame.test.applySettings({ textSpeed: 0 })")
            assert desktop.locator("#textSpeedValue").inner_text() == "即时"

            desktop.click("#startBtn")
            desktop.wait_for_function("document.querySelector('#titleScreen').classList.contains('is-hidden')")
            wait_for_scene(desktop)
            desktop.wait_for_function(
                "WanxiangGame.inspect().audio.contextState === 'running' "
                "&& WanxiangGame.inspect().audio.baseLayer === 'embers' "
                "&& WanxiangGame.inspect().audio.masterGain > 0.1"
            )
            assert desktop.locator("#storyText").inner_text() == "烈火从骨缝里钻出来。"
            read_progress = desktop.evaluate(
                "JSON.parse(localStorage.getItem('wanxiang-galgame-read-progress-v1'))"
            )
            assert read_progress["version"] == 1
            assert read_progress["chapters"]["ch0001"] == 1
            assert desktop.locator("#app").get_attribute("data-background") == "sacrifice_hall"
            assert desktop.locator("#app").get_attribute("data-overlay") == ""
            assert desktop.locator("#app").get_attribute("data-audio-base") == "embers"
            assert desktop.locator("#app").get_attribute("data-audio-overlay") == ""
            assert desktop.locator("html").get_attribute("data-audio-state") == "running"
            assert desktop.locator("#soundBtn").get_attribute("aria-pressed") == "true"
            assert desktop.locator("#systemOverlay.is-active").count() == 0
            assert desktop.locator("#atmosphere i").count() > 0
            assert desktop.locator(".character.is-visible").count() == 0

            desktop.click("#nextBtn")
            desktop.click("#nextBtn")
            assert desktop.locator("#speaker").inner_text() == "云衡真人"
            assert desktop.locator("#charYun.is-visible.is-speaking").count() == 1
            assert desktop.locator("#charLu.is-visible").count() == 1
            desktop.wait_for_timeout(300)
            desktop.screenshot(path=str(screenshots / "desktop-cast-current.png"))
            desktop.click("#nextBtn")
            assert desktop.locator("#charYun.is-visible").count() == 1

            for _ in range(5):
                desktop.click("#nextBtn")
            assert desktop.locator("#beatIndex").inner_text() == "009"
            assert desktop.locator("#app").get_attribute("data-background") == "sacrifice_hall"
            assert desktop.locator("#app").get_attribute("data-overlay") == ""

            for _ in range(33):
                desktop.click("#nextBtn")
            assert desktop.locator("#beatIndex").inner_text() == "042"
            assert desktop.locator("#app").get_attribute("data-background") == "sacrifice_hall"
            assert desktop.locator("#app").get_attribute("data-overlay") == "system_interface"
            assert desktop.locator("#app").get_attribute("data-audio-base") == "embers"
            assert desktop.locator("#app").get_attribute("data-audio-overlay") == "cosmic"
            assert desktop.evaluate("WanxiangGame.inspect().audio.overlayLayer") == "cosmic"
            desktop.wait_for_function("document.querySelector('#systemOverlay').classList.contains('is-active')")
            assert "system_interface" in desktop.locator("#systemOverlay").get_attribute("src")

            desktop.click("#nextBtn")
            desktop.click("#nextBtn")
            assert desktop.locator("#beatIndex").inner_text() == "044"
            assert desktop.locator("#app").get_attribute("data-background") == "sacrifice_hall"
            assert desktop.locator("#app").get_attribute("data-overlay") == "reverse_causality_space"
            desktop.wait_for_function(
                "document.querySelector('#systemOverlay').classList.contains('is-active') "
                "&& document.querySelector('#systemOverlay').src.includes('reverse_causality_space')"
            )
            desktop.screenshot(path=str(screenshots / "desktop-system-overlay-current.png"))

            for _ in range(8):
                desktop.click("#nextBtn")
            assert desktop.locator("#beatIndex").inner_text() == "052"
            assert desktop.locator("#app").get_attribute("data-background") == "rebirth_room"
            assert desktop.locator("#app").get_attribute("data-overlay") == ""
            assert desktop.locator("#app").get_attribute("data-audio-base") == "rain"
            assert desktop.locator("#app").get_attribute("data-audio-overlay") == ""
            assert desktop.evaluate("WanxiangGame.inspect().audio.baseLayer") == "rain"
            assert desktop.evaluate("WanxiangGame.inspect().audio.overlayLayer") == ""
            assert desktop.locator("#systemOverlay.is-active").count() == 0

            assert desktop.evaluate("WanxiangGame.inspect().readProgress.ch0001") == 52
            desktop.evaluate(
                "() => WanxiangGame.test.goToChapter(0, 48, Number.MAX_SAFE_INTEGER)"
            )
            desktop.wait_for_function(
                "document.querySelector('#beatIndex').textContent === '049'"
            )
            desktop.evaluate(
                "WanxiangGame.test.applySettings({ textSpeed: 3, reduceMotion: false }); "
                "WanxiangGame.test.renderTextPage({ persist: false, schedule: false, reveal: true })"
            )
            desktop.wait_for_function(
                "document.querySelector('#app').dataset.textReveal === 'active'"
            )
            desktop.keyboard.press("k")
            assert desktop.evaluate(
                "WanxiangGame.inspect().skipRead && WanxiangGame.inspect().skipTimerActive"
            ) is True
            assert desktop.locator("#skipBtn").get_attribute("aria-pressed") == "true"
            desktop.wait_for_function(
                "document.querySelector('#beatIndex').textContent === '053' "
                "&& !WanxiangGame.inspect().skipRead "
                "&& document.querySelector('#app').dataset.textReveal === 'active'"
            )
            assert desktop.evaluate("WanxiangGame.inspect().readProgress.ch0001") == 52
            assert desktop.locator("#skipBtn").inner_text() == "跳读"
            assert desktop.locator("#skipBtn").get_attribute("aria-pressed") == "false"
            assert "未读内容" in desktop.locator("#toast").inner_text()
            desktop.screenshot(path=str(screenshots / "desktop-skip-read-current.png"))
            desktop.evaluate(
                "() => { "
                "WanxiangGame.test.applySettings({ textSpeed: 0 }); "
                "return WanxiangGame.test.goToChapter(0, 51, Number.MAX_SAFE_INTEGER); "
                "}"
            )
            desktop.wait_for_function(
                "document.querySelector('#beatIndex').textContent === '052' "
                "&& document.querySelector('#app').dataset.textReveal === 'complete'"
            )
            desktop.click("#chapterBtn")
            assert desktop.locator(
                ".chapter-item[data-index='0'] .chapter-item-progress"
            ).inner_text() == "52 / 172"
            assert desktop.locator(
                ".chapter-item[data-index='0']"
            ).get_attribute("data-read-state") == "reading"
            assert "已读 52 / 25,330 段" in desktop.locator("#chapterStats").inner_text()
            desktop.wait_for_timeout(350)
            desktop_chapter_box = desktop.locator("#chapterPanel").bounding_box()
            assert desktop_chapter_box and desktop_chapter_box["x"] >= 0
            assert_list_end_visible(desktop, "#chapterList")
            desktop.screenshot(path=str(screenshots / "desktop-chapter-progress-current.png"))
            desktop.evaluate("() => WanxiangGame.test.goToChapter(0, 171, Number.MAX_SAFE_INTEGER)")
            desktop.wait_for_function(
                "document.querySelector('#beatIndex').textContent === '172'"
            )
            assert desktop.evaluate("WanxiangGame.inspect().readProgress.ch0001") == 172
            assert desktop.locator(
                ".chapter-item[data-index='0'] .chapter-item-progress"
            ).inner_text() == "已读完"
            assert desktop.locator(
                ".chapter-item[data-index='0']"
            ).get_attribute("data-read-state") == "complete"
            assert "完成 1 章" in desktop.locator("#chapterStats").inner_text()
            desktop.fill("#chapterSearch", "第四十章")
            assert desktop.locator(".chapter-item").count() == 1
            assert desktop.locator(".chapter-item .chapter-item-progress").inner_text() == "未读"
            desktop.click(".chapter-item")
            desktop.wait_for_function(
                "document.querySelector('#chapterLabel').textContent.includes('第四十章')"
            )
            assert "第四十章" in desktop.locator("#chapterLabel").inner_text()

            desktop.click("#settingsBtn")
            desktop.locator("#fontSizeRange").evaluate("(el) => { el.value = '24'; el.dispatchEvent(new Event('input', { bubbles: true })); }")
            assert desktop.locator("#fontSizeValue").inner_text() == "24px"
            desktop.locator("#textSpeedRange").evaluate(
                "(el) => { el.value = '1'; el.dispatchEvent(new Event('input', { bubbles: true })); }"
            )
            assert desktop.locator("#textSpeedValue").inner_text() == "快速"
            desktop.locator("#textSpeedRange").evaluate(
                "(el) => { el.value = '0'; el.dispatchEvent(new Event('input', { bubbles: true })); }"
            )
            assert desktop.locator("#textSpeedValue").inner_text() == "即时"
            desktop.locator("#ambientVolumeRange").evaluate(
                "(el) => { el.value = '31'; el.dispatchEvent(new Event('input', { bubbles: true })); }"
            )
            assert desktop.locator("#ambientVolumeValue").inner_text() == "31%"
            desktop.check("#audioMutedToggle")
            desktop.wait_for_function(
                "document.documentElement.dataset.audioState === 'muted' "
                "&& WanxiangGame.inspect().audio.masterGain < 0.01"
            )
            assert desktop.locator("#soundBtn").inner_text() == "静音"
            assert desktop.locator("#soundBtn").get_attribute("aria-pressed") == "false"
            desktop.uncheck("#audioMutedToggle")
            desktop.wait_for_function(
                "document.documentElement.dataset.audioState === 'running' "
                "&& WanxiangGame.inspect().audio.masterGain > 0.25"
            )
            assert desktop.locator("#soundBtn").inner_text() == "声景"
            assert "音量 31%" in desktop.locator("#audioStatus").inner_text()
            desktop.screenshot(path=str(screenshots / "desktop-audio-settings-current.png"))
            desktop.check("#reduceMotionToggle")
            assert desktop.locator("html").get_attribute("data-reduce-motion") == "true"
            desktop.click("#closeSettingsBtn")

            desktop.click("#saveBtn")
            assert desktop.locator("#savePanel.is-open").count() == 1
            desktop.click(".save-slot:nth-child(1) .save-slot-actions button:first-child")
            assert "第四十章" in desktop.locator(".save-slot:nth-child(1) h3").inner_text()
            desktop.screenshot(path=str(screenshots / "desktop-save-current.png"))
            desktop.click("#closeSaveBtn")

            desktop.click("#nextBtn")
            assert desktop.locator("#beatIndex").inner_text() == "002"
            chapter_40_page_count = int(
                desktop.locator("#app").get_attribute("data-text-pages")
            )
            assert chapter_40_page_count > 1
            assert desktop.evaluate("WanxiangGame.inspect().readProgress.ch0040") == 1
            for page_number in range(2, chapter_40_page_count + 1):
                desktop.click("#nextBtn")
                assert desktop.locator("#beatIndex").inner_text() == "002"
                assert desktop.locator("#app").get_attribute("data-text-page") == str(page_number)
            assert desktop.evaluate("WanxiangGame.inspect().readProgress.ch0040") == 2
            desktop.click("#logBtn")
            assert desktop.locator(".log-item").count() >= 2
            desktop.screenshot(path=str(screenshots / "desktop-log-current.png"))
            desktop.click(".log-item:first-child")
            desktop.wait_for_function(
                "document.querySelector('#beatIndex').textContent === '001'"
            )
            assert desktop.locator("#beatIndex").inner_text() == "001"

            desktop.click("#nextBtn")
            desktop.click("#saveBtn")
            desktop.click(".save-slot:nth-child(1) .save-slot-actions button:last-child")
            desktop.wait_for_function(
                "document.querySelector('#beatIndex').textContent === '001'"
            )
            assert desktop.locator("#beatIndex").inner_text() == "001"
            read_progress_before_reload = desktop.evaluate(
                "JSON.parse(localStorage.getItem('wanxiang-galgame-read-progress-v1'))"
            )
            assert read_progress_before_reload["chapters"]["ch0040"] == 2
            desktop.reload(wait_until="networkidle")
            read_progress_after_reload = desktop.evaluate(
                "JSON.parse(localStorage.getItem('wanxiang-galgame-read-progress-v1'))"
            )
            assert read_progress_after_reload == read_progress_before_reload
            assert desktop.locator(
                ".chapter-item[data-index='39'] .chapter-item-progress"
            ).inner_text() == "2 / 239"
            assert desktop.locator("#continueBtn").inner_text() == "继续第 40 章"
            desktop.click("#continueBtn")
            desktop.wait_for_function("document.querySelector('#titleScreen').classList.contains('is-hidden')")
            assert "第四十章" in desktop.locator("#chapterLabel").inner_text()
            assert desktop.locator("#fontSizeValue").inner_text() == "24px"
            assert desktop.locator("#textSpeedValue").inner_text() == "即时"
            assert desktop.locator("#ambientVolumeValue").inner_text() == "31%"
            assert desktop.locator("html").get_attribute("data-audio-state") == "running"
            desktop.screenshot(path=str(screenshots / "desktop-current.png"), full_page=True)

            desktop.evaluate("() => WanxiangGame.test.goToChapter(6, 35, 0)")
            desktop.wait_for_function(
                "document.querySelector('#chapterLabel').textContent.includes('第七章') "
                "&& document.querySelector('#beatIndex').textContent === '036'"
            )
            assert int(desktop.locator("#app").get_attribute("data-text-pages")) > 1
            assert desktop.locator("#app").get_attribute("data-text-page") == "1"
            assert desktop.evaluate("WanxiangGame.inspect().readProgress.ch0007 || 0") == 0
            full_paragraph = desktop.evaluate("WanxiangGame.inspect().currentBeatText")

            desktop.click("#settingsBtn")
            desktop.uncheck("#paginateTextToggle")
            assert desktop.locator("#app").get_attribute("data-text-pages") == "1"
            assert desktop.locator("#storyText").inner_text() == full_paragraph
            desktop.check("#paginateTextToggle")
            desktop.click("#closeSettingsBtn")
            desktop.evaluate("WanxiangGame.test.clearReadProgress('ch0007', 6)")
            assert desktop.evaluate("WanxiangGame.inspect().readProgress.ch0007 || 0") == 0

            page_count = int(desktop.locator("#app").get_attribute("data-text-pages"))
            assert page_count > 1
            page_fragments = [desktop.locator("#storyText").inner_text()]
            assert desktop.locator("#storyText").evaluate(
                "(el) => el.scrollHeight <= el.clientHeight + 1"
            )
            assert desktop.locator("#nextBtnLabel").inner_text() == "下一页"
            for page_number in range(2, page_count + 1):
                desktop.click("#nextBtn")
                assert desktop.locator("#beatIndex").inner_text() == "036"
                assert desktop.locator("#app").get_attribute("data-text-page") == str(page_number)
                page_fragments.append(desktop.locator("#storyText").inner_text())
                assert desktop.locator("#storyText").evaluate(
                    "(el) => el.scrollHeight <= el.clientHeight + 1"
                )
                read_count = desktop.evaluate("WanxiangGame.inspect().readProgress.ch0007 || 0")
                assert read_count == (36 if page_number == page_count else 0)
            assert "".join(page_fragments) == full_paragraph
            assert desktop.evaluate("WanxiangGame.inspect().readProgress.ch0007") == 36
            assert desktop.locator("#nextBtnLabel").inner_text() == "下一句"

            desktop.click("#prevBtn")
            assert desktop.evaluate("WanxiangGame.inspect().readProgress.ch0007") == 36
            saved_page = desktop.locator("#app").get_attribute("data-text-page")
            saved_page_text = desktop.locator("#storyText").inner_text()
            saved_before_reload = desktop.evaluate(
                "JSON.parse(localStorage.getItem('wanxiang-galgame-save-v5'))"
            )
            assert saved_before_reload["textPageIndex"] == int(saved_page) - 1
            assert saved_before_reload["textPageOffset"] > 0
            desktop.reload(wait_until="networkidle")
            saved_after_reload = desktop.evaluate(
                "JSON.parse(localStorage.getItem('wanxiang-galgame-save-v5'))"
            )
            assert saved_after_reload == saved_before_reload
            assert desktop.locator("#continueBtn").inner_text() == "继续第 7 章"
            desktop.click("#continueBtn")
            desktop.wait_for_function(
                "document.querySelector('#chapterLabel').textContent.includes('第七章') "
                "&& document.querySelector('#beatIndex').textContent === '036'"
            )
            restored_page = desktop.locator("#app").get_attribute("data-text-page")
            if restored_page != saved_page:
                saved_payload = desktop.evaluate(
                    "localStorage.getItem('wanxiang-galgame-save-v5')"
                )
                restore_state = desktop.evaluate(
                    """() => ({
                        page: WanxiangGame.inspect().textPageIndex,
                        pages: WanxiangGame.inspect().textPageLengths,
                        clientWidth: storyText.clientWidth,
                        clientHeight: storyText.clientHeight,
                        scrollHeight: storyText.scrollHeight
                    })"""
                )
                raise AssertionError(
                    f"page restore mismatch: saved={saved_page} restored={restored_page} "
                    f"before={saved_before_reload} payload={saved_payload} state={restore_state}"
                )
            assert desktop.locator("#storyText").inner_text() == saved_page_text
            desktop.screenshot(path=str(screenshots / "desktop-pagination-current.png"))

            desktop.evaluate(
                "WanxiangGame.test.applySettings({ textSpeed: 3, reduceMotion: false }); "
                "WanxiangGame.test.renderTextPage({ persist: false, schedule: false, reveal: true })"
            )
            desktop.wait_for_function(
                "document.querySelector('#app').dataset.textReveal === 'active'"
            )
            reveal_beat = desktop.locator("#beatIndex").inner_text()
            reveal_page = desktop.locator("#app").get_attribute("data-text-page")
            reveal_full_text = desktop.evaluate("WanxiangGame.inspect().currentTextPage")
            desktop.wait_for_timeout(160)
            reveal_partial_text = desktop.locator("#storyText").inner_text()
            assert 0 < len(reveal_partial_text) < len(reveal_full_text)
            assert desktop.locator("#storyText").get_attribute("aria-label") == reveal_full_text
            assert desktop.locator("#nextBtnLabel").inner_text() == "显示全文"
            desktop.screenshot(path=str(screenshots / "desktop-reveal-current.png"))

            desktop.click("#autoBtn")
            assert desktop.evaluate(
                "WanxiangGame.inspect().auto && !WanxiangGame.inspect().autoTimerActive"
            ) is True
            desktop.click("#nextBtn")
            assert desktop.locator("#beatIndex").inner_text() == reveal_beat
            assert desktop.locator("#app").get_attribute("data-text-page") == reveal_page
            assert desktop.locator("#app").get_attribute("data-text-reveal") == "complete"
            assert desktop.locator("#storyText").inner_text() == reveal_full_text
            assert desktop.evaluate("WanxiangGame.inspect().autoTimerActive") is True
            desktop.click("#autoBtn")

            desktop.click("#nextBtn")
            assert desktop.locator("#beatIndex").inner_text() == reveal_beat
            assert int(desktop.locator("#app").get_attribute("data-text-page")) == int(reveal_page) + 1
            assert desktop.locator("#app").get_attribute("data-text-reveal") == "active"
            desktop.keyboard.press("Space")
            assert desktop.locator("#app").get_attribute("data-text-reveal") == "complete"
            desktop.evaluate(
                "WanxiangGame.test.applySettings({ textSpeed: 3, reduceMotion: true }); "
                "WanxiangGame.test.renderTextPage({ persist: false, schedule: false, reveal: true })"
            )
            assert desktop.locator("#app").get_attribute("data-text-reveal") == "complete"
            assert desktop.locator("#storyText").inner_text() == desktop.evaluate(
                "WanxiangGame.inspect().currentTextPage"
            )
            desktop.evaluate(
                "WanxiangGame.test.applySettings({ textSpeed: 0, reduceMotion: false }); "
                "WanxiangGame.test.finishTextReveal({ schedule: false }); "
                "WanxiangGame.test.save(false)"
            )

            compatibility = browser.new_page(viewport={"width": 1120, "height": 760})
            compatibility.on("pageerror", lambda error: errors.append(str(error)))
            compatibility.on(
                "console",
                lambda message: errors.append(message.text) if message.type == "error" else None,
            )
            compatibility.goto(url, wait_until="networkidle")
            compatibility.evaluate(
                """() => {
                    localStorage.clear();
                    localStorage.setItem('wanxiang-galgame-save-v4', JSON.stringify({
                        version: 4,
                        chapterIndex: 0,
                        beatIndex: 0,
                        settings: {
                            fontSize: 21,
                            textSpeed: 0,
                            autoScale: 1,
                            reduceMotion: false,
                            paginateText: true
                        }
                    }));
                }"""
            )
            compatibility.reload(wait_until="networkidle")
            compatibility.click("#continueBtn")
            compatibility.wait_for_function(
                "WanxiangGame.inspect().audio.contextState === 'running' "
                "&& document.querySelector('#titleScreen').classList.contains('is-hidden')"
            )
            assert compatibility.locator("#ambientVolumeValue").inner_text() == "22%"
            assert compatibility.evaluate("WanxiangGame.inspect().settings.audioMuted") is False

            compatibility.evaluate(
                """() => {
                    localStorage.clear();
                    localStorage.setItem('wanxiang-galgame-save-v5', JSON.stringify({
                        version: 5,
                        chapterIndex: 0,
                        beatIndex: 0,
                        textPageIndex: 0,
                        textPageOffset: 0,
                        settings: {
                            fontSize: 20,
                            textSpeed: 0,
                            autoScale: 1,
                            ambientVolume: 37,
                            audioMuted: true,
                            reduceMotion: false,
                            paginateText: true
                        }
                    }));
                }"""
            )
            compatibility.reload(wait_until="networkidle")
            compatibility.click("#continueBtn")
            compatibility.wait_for_function(
                "document.querySelector('#titleScreen').classList.contains('is-hidden')"
            )
            assert compatibility.evaluate("WanxiangGame.inspect().audio.hasContext") is False
            assert compatibility.locator("html").get_attribute("data-audio-state") == "muted"
            assert compatibility.locator("#ambientVolumeValue").inner_text() == "37%"
            compatibility.click("#soundBtn")
            compatibility.wait_for_function(
                "WanxiangGame.inspect().audio.contextState === 'running'"
            )
            assert compatibility.evaluate("WanxiangGame.inspect().settings.audioMuted") is False
            compatibility.close()

            mobile = browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True, device_scale_factor=2)
            mobile.goto(url, wait_until="networkidle")
            mobile.evaluate("WanxiangGame.test.applySettings({ textSpeed: 0 })")
            mobile.click("#startBtn")
            mobile.wait_for_function("document.querySelector('#titleScreen').classList.contains('is-hidden')")
            assert mobile.locator("#titleScreen").evaluate("(el) => getComputedStyle(el).visibility") == "hidden"
            wait_for_scene(mobile)
            mobile.wait_for_function(
                "WanxiangGame.inspect().audio.contextState === 'running' "
                "&& WanxiangGame.inspect().audio.baseLayer === 'embers'"
            )
            assert mobile.locator("#app").get_attribute("data-background") == "sacrifice_hall"
            assert mobile.locator("#app").get_attribute("data-overlay") == ""
            assert mobile.locator("#app").get_attribute("data-audio-base") == "embers"
            box = mobile.locator(".textbox").bounding_box()
            assert box and box["width"] <= 390 and box["height"] > 180
            assert mobile.locator("#skipBtn").is_visible()
            assert mobile.locator(".controls").evaluate(
                "el => el.scrollWidth <= el.clientWidth"
            ) is True
            assert mobile.locator(".hud-actions button:visible").count() == 2
            assert mobile.locator(".character.is-visible").count() <= 2
            mobile.click("#chapterBtn")
            assert mobile.locator("#chapterPanel.is-open").count() == 1
            assert mobile.locator(
                ".chapter-item[data-index='0'] .chapter-item-progress"
            ).inner_text() == "1 / 172"
            assert mobile.locator(
                ".chapter-item[data-index='6'] .chapter-item-progress"
            ).inner_text() == "未读"
            mobile.wait_for_timeout(350)
            mobile_chapter_box = mobile.locator("#chapterPanel").bounding_box()
            assert mobile_chapter_box and mobile_chapter_box["x"] >= 0
            assert mobile_chapter_box["width"] <= 390
            assert mobile.evaluate("document.documentElement.scrollWidth <= window.innerWidth") is True
            assert_list_end_visible(mobile, "#chapterList")
            mobile.screenshot(path=str(screenshots / "mobile-chapter-progress-current.png"))
            mobile.click("#closeChapterBtn")
            mobile.click("#moreBtn")
            assert mobile.locator(".hud-actions button:visible").count() == 7
            assert mobile.locator("#moreBtn").get_attribute("aria-expanded") == "true"
            mobile.wait_for_timeout(250)
            mobile.screenshot(path=str(screenshots / "mobile-audio-menu-current.png"))
            mobile.click("#soundBtn")
            assert mobile.locator("html").get_attribute("data-audio-state") == "muted"
            assert mobile.locator(".hud-actions button:visible").count() == 2
            mobile.click("#moreBtn")
            mobile.click("#soundBtn")
            mobile.wait_for_function("document.documentElement.dataset.audioState === 'running'")
            mobile.click("#moreBtn")
            mobile.click("#saveBtn")
            assert mobile.locator("#savePanel.is-open").count() == 1
            mobile.click("#closeSaveBtn")
            mobile.wait_for_timeout(2300)
            save_box = mobile.locator("#savePanel").bounding_box()
            assert save_box and save_box["x"] >= 390
            assert mobile.evaluate("document.documentElement.scrollWidth <= window.innerWidth") is True
            assert mobile.evaluate("document.body.scrollWidth <= window.innerWidth") is True
            mobile.screenshot(path=str(screenshots / "mobile-current.png"))
            mobile.click("#moreBtn")
            mobile.click("#settingsBtn")
            mobile.wait_for_timeout(350)
            assert "祭火余烬" in mobile.locator("#audioStatus").inner_text()
            settings_box = mobile.locator("#settingsPanel").bounding_box()
            assert settings_box and settings_box["x"] >= 0 and settings_box["width"] <= 390
            assert settings_box["x"] + settings_box["width"] <= 391
            mobile.screenshot(path=str(screenshots / "mobile-audio-settings-current.png"))
            mobile.click("#closeSettingsBtn")

            mobile.evaluate("() => WanxiangGame.test.goToChapter(6, 35, 0)")
            mobile.wait_for_function(
                "document.querySelector('#chapterLabel').textContent.includes('第七章') "
                "&& document.querySelector('#beatIndex').textContent === '036'"
            )
            assert int(mobile.locator("#app").get_attribute("data-text-pages")) > 1
            assert mobile.locator("#storyText").evaluate(
                "(el) => el.scrollHeight <= el.clientHeight + 1"
            )
            mobile.click("#nextBtn")
            assert mobile.locator("#beatIndex").inner_text() == "036"
            assert mobile.locator("#app").get_attribute("data-text-page") == "2"
            assert mobile.locator("#storyText").evaluate(
                "(el) => el.scrollHeight <= el.clientHeight + 1"
            )
            assert mobile.evaluate("document.documentElement.scrollWidth <= window.innerWidth") is True
            mobile.screenshot(path=str(screenshots / "mobile-pagination-current.png"))

            mobile.evaluate(
                "WanxiangGame.test.applySettings({ textSpeed: 3, reduceMotion: false }); "
                "WanxiangGame.test.renderTextPage({ persist: false, schedule: false, reveal: true })"
            )
            mobile.wait_for_function(
                "document.querySelector('#app').dataset.textReveal === 'active'"
            )
            mobile_reveal_beat = mobile.locator("#beatIndex").inner_text()
            mobile_reveal_page = mobile.locator("#app").get_attribute("data-text-page")
            mobile_reveal_full_text = mobile.evaluate("WanxiangGame.inspect().currentTextPage")
            mobile.wait_for_timeout(160)
            mobile_reveal_partial_text = mobile.locator("#storyText").inner_text()
            assert 0 < len(mobile_reveal_partial_text) < len(mobile_reveal_full_text)
            assert mobile.locator("#nextBtnLabel").inner_text() == "显示全文"
            mobile.screenshot(path=str(screenshots / "mobile-reveal-current.png"))
            mobile.click("#storyText")
            assert mobile.locator("#beatIndex").inner_text() == mobile_reveal_beat
            assert mobile.locator("#app").get_attribute("data-text-page") == mobile_reveal_page
            assert mobile.locator("#app").get_attribute("data-text-reveal") == "complete"
            assert mobile.locator("#storyText").inner_text() == mobile_reveal_full_text
            assert_full_log_fits(mobile)
            mobile.close()
            assert_full_log_fits(desktop)
            browser.close()
    finally:
        server.shutdown()
        server.server_close()

    if errors:
        raise RuntimeError("browser errors: " + " | ".join(errors))
    print(f"OK: browser smoke passed at {url}")
    print(f"screenshots={screenshots / 'desktop-current.png'} | {screenshots / 'mobile-current.png'}")


if __name__ == "__main__":
    main(parse_args())
