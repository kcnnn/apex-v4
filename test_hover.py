"""End-to-end HOVER imports against the public example and a synthetic PDF."""
import os
from playwright.sync_api import sync_playwright

os.makedirs("scratch", exist_ok=True)
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path="/usr/bin/chromium",args=["--no-sandbox"])
    page=browser.new_page(viewport={"width":390,"height":844})
    page.set_default_timeout(5000)
    page.on("pageerror",lambda error:print(error))
    page.set_content("""<h1>Synthetic floor plan</h1><svg width="300" height="200"><rect x="10" y="10" width="200" height="160" fill="none" stroke="black"/></svg>
    <section style="break-before:page"><h2>Room: Kitchen</h2><p>Floor Area: 123.45 sq ft</p><p>Floor Edges 60 ft</p><p>Min Ceiling Height 8' 6"</p></section>""")
    page.pdf(path="scratch/floor.pdf")
    page.goto("http://localhost:3000/")
    def click(name):
        page.get_by_role("button",name=name,exact=True).first.click()
    def start():
        page.locator('#tools button').nth(1).click()
        click("Import HOVER report")
    def close():
        page.keyboard.press("Escape")
    start()
    click("Try official HOVER sample")
    page.wait_for_selector("#review")
    assert page.locator(".roomName").count()==2
    assert page.locator('[data-key=floor_area]').first.input_value()=="99.54"
    assert page.locator('[data-key=floor_area]').last.input_value()=="147.01"
    for box in page.locator('.include').all():box.check()
    page.locator('.roomName').first.fill("Living room")
    click("Save reviewed import")
    assert "Duplicate" in page.inner_text("#reviewMsg")
    page.locator('.roomName').first.fill("Bedroom")
    page.locator(".include").first.uncheck()
    click("Save reviewed import")
    click("Review · HOVER · Official sample")
    assert page.locator(".include").count()==2
    assert not page.locator(".include").last.is_checked()
    page.locator(".include").last.check()
    click("Save reviewed import")
    assert "147.01" in page.inner_text("dialog")
    close()
    page.click('.talk .round')
    page.fill('textarea','What is the bedroom floor area?')
    click("Send")
    assert "99.54" in page.inner_text('#conversation')
    page.click('.title .dark')
    page.pdf(path="scratch/hover-sample-report.pdf")
    close()
    start()
    page.set_input_files('#docfile','scratch/floor.pdf')
    click('Read document')
    page.wait_for_selector('#pageImage img')
    assert page.input_value('#planPages')=='1'
    assert page.input_value('.roomName')=='Kitchen'
    assert page.input_value('[data-key=floor_area]')=='123.45'
    assert page.input_value('[data-key=min_ceiling_height]')=='8.5'
    page.check('.include')
    click("Save reviewed import")
    page.wait_for_selector('text=Inspection plan')
    close()
    page.reload()
    page.wait_for_selector('#tools button')
    page.click('.title .dark')
    assert 'floor.pdf · p. 2' in page.inner_text('dialog')
    assert '123.45' in page.inner_text('dialog')
    assert '99.54' in page.inner_text('dialog')
    page.wait_for_selector('dialog article img')
    page.pdf(path="scratch/hover-report.pdf")
    close()
    page.locator('#tools button').nth(1).click()
    click('Review · floor.pdf')
    page.wait_for_selector('#pageImage img')
    assert page.is_checked('.include')
    print("Sample, duplicate checks, guide, PDF plan, dimensions and persistence passed")
