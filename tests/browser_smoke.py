"""Exercise the built starter at a project subpath in Chromium."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os
import shutil
import tempfile
import threading
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    screenshots = ROOT / "browser-checks"
    screenshots.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as temporary:
        shutil.copytree(ROOT / "dist", Path(temporary) / "welllayers")
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=temporary))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
                page = browser.new_page(viewport={"width": 1280, "height": 1000})
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.goto(f"http://127.0.0.1:{server.server_port}/welllayers/")
                page.locator("#result article").first.wait_for()
                assert page.locator("#result article").count() == 2
                pair = [page.input_value(i) for i in ("#left", "#right")]
                page.click("#swap")
                assert [page.input_value(i) for i in ("#left", "#right")] == pair[::-1]
                assert "left=" + pair[1] in page.url
                page.click("#swap")
                page.locator("#pair-slider").press("Home")
                assert float(page.input_value("#probe-depth")) == 0
                page.fill("#probe-depth", "9999")
                assert "outside" in page.inner_text("#depth-note")
                assert float(page.input_value("#probe-depth")) == 9999
                page.fill("#probe-depth", "20")
                assert float(page.input_value("#pair-slider")) == 20
                page.get_by_label("Depth units").select_option("ft")
                assert "Depth (ft)" in page.locator("article").first.inner_text()
                assert page.locator(".slice").count() > 2
                tracks = page.locator(".well-track")
                assert tracks.count() == 2
                left, right = (tracks.nth(i).bounding_box() for i in range(2))
                assert left["y"] == right["y"] and left["height"] == right["height"] > 200
                page.locator("#scale").select_option("shallow")
                page.locator(".well-track button").first.click()
                assert page.locator("#probe-depth").input_value()
                page.locator("#scale").select_option("full")
                page.get_by_label("First well").select_option("BC-30145")
                page.get_by_label("Compare with").select_option("NS-000119")
                assert "right=NS-000119" in page.url
                page.reload()
                page.locator("#aligned tr").first.wait_for()
                assert page.locator("#left").input_value() == "BC-30145"
                assert page.locator("#right").input_value() == "NS-000119"
                assert page.locator("#units").input_value() == "ft"
                assert any("coarse sand" in row and "shale" in row for row in page.locator("#aligned tr").all_inner_texts())
                page.locator('#example').click()
                assert 'coarse sand' in page.locator('#pair-evidence').inner_text()
                assert 'shale / unknown' in page.locator('#pair-evidence').inner_text()
                assert 'depth=20' in page.url
                for metres, count in [(20,13),(40,10),(60,5)]:
                    page.locator(f'[data-metres="{metres}"]').click()
                    assert f'{count} of 17 logs' in page.locator('#coverage-score').inner_text()
                    assert page.locator('#probe-depth').input_value() == str(metres)
                    assert 'area=Langley' in page.url
                page.reload()
                page.locator('#coverage-plot').wait_for()
                assert '5 of 17' in page.locator('#coverage-score').inner_text()
                page.locator('#coverage-slider').press('Home')
                assert float(page.locator('#probe-depth').input_value()) == 0
                page.locator('#coverage-plot').click()
                assert 62 < float(page.locator('#probe-depth').input_value()) < 65
                page.locator('#example').click()
                page.locator('#sample summary').click()
                assert page.locator('#sample-table tbody tr').count() == int(page.locator('#count').inner_text())
                page.locator('#sample-area').select_option('Hammonds Plains')
                assert page.locator('#sample-table tbody tr').count() == 8
                page.locator('#sample-status').select_option('overlap')
                assert 'No sample log' in page.locator('#sample-table').inner_text()
                page.locator('#probe-depth').fill('22.2504')
                assert 'At the final logged boundary' in page.locator('#pair-evidence').inner_text()
                page.locator('#units').select_option('ft')
                assert float(page.locator('#probe-depth').input_value()) == 73
                page.reload()
                page.locator('#pair-evidence .probe-card').first.wait_for()
                assert 'At the final logged boundary' in page.locator('#pair-evidence').inner_text()
                page.locator('#probe-depth').fill('')
                assert 'Enter a depth' in page.locator('#probe-summary').inner_text()
                assert page.locator('#pair-evidence').inner_text() == ''
                page.locator('#example').click()
                page.locator('#left').select_option('ON-6509742')
                assert '0 m–.6 m' in page.locator('#result').inner_text()
                page.locator('#left').select_option('ON-1904682')
                assert 'Ontario source interval' in page.locator('#result').inner_text()
                assert 'Recorded drilling completion' in page.locator('#result').inner_text()
                page.route('**/MOE/Wells/MapServer/0/query?**',lambda route:route.fulfill(status=200,json={'features':[{'attributes':{'WELL_ID':'9999999','GEO':'BRWN ;SAND ;;;0 m;3.048 m|GREY ;CLAY ;;;10 ft;20 ft|','GEOGRAPHIC_TOWNSHIP_NAME':'NEW TOWNSHIP','WELL_COMPLETED_DATE':'2020/01/01'}}]}))
                page.locator('#ontario-id').fill('9999999');page.locator('#ontario-load').click()
                page.wait_for_function("document.querySelector('#left').value==='ON-9999999'")
                assert 'NEW TOWNSHIP' in page.locator('#result').inner_text()
                page.locator('#example').click()
                page.locator("#well-plot").screenshot(path=str(screenshots / "columns.png"))
                page.screenshot(path=str(screenshots / "desktop.png"), full_page=True)
                page.set_viewport_size({"width": 390, "height": 844})
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                page.screenshot(path=str(screenshots / "mobile.png"), full_page=True)
                review = screenshots / "percy"
                review.mkdir(exist_ok=True)
                for width, height in [(1280, 900), (390, 844)]:
                    page.set_viewport_size({"width": width, "height": height})
                    assert page.locator("#left").input_value() == "BC-30145"
                    assert page.locator("#right").input_value() == "NS-000119"
                    assert page.locator("#probe-depth").input_value() == "20"
                    assert page.locator("#units").input_value() == "m"
                    page.mouse.move(0, 0)
                    page.locator("#well-plot").screenshot(
                        path=str(review / f"Langley-Hammonds-Plains-{width}.png"), animations="disabled")
                page.click("#bc-tab")
                page.wait_for_function("document.querySelector('#bc-near').options.length>0")
                assert page.locator("#bc-cards article").count()==3
                assert "coarse sand" in page.locator("#bc-cards").inner_text()
                page.click("#bc-jump")
                assert page.url.endswith("#bc-compare")
                page.click('a[href="#bc-heading"]')
                assert page.url.endswith("#bc-heading")
                page.select_option("#bc-town",label="Fort Langley")
                page.click("#bc-in")
                page.click("#bc-map")
                assert page.locator("#bc-near option").count()==16
                page.route('**/gwells/api/v2/wells/999999', lambda route:route.fulfill(status=200,json={'well_tag_number':999999,'city':'Sample','lithologydescription_set':[{'start':0,'end':8,'lithology_raw_data':'Till'}]}))
                page.fill("#bc-tag","999999")
                page.click("#bc-go")
                page.wait_for_function("document.querySelector('#bc-message').textContent.includes('Loaded 1')")
                page.fill("#bc-depth","1")
                assert 'Till' in page.locator("#bc-cards article").first.inner_text()
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                shared=page.locator("#bc-link").get_attribute("href")
                assert "999999" in shared and "metres=1" in shared
                page.goto(shared)
                page.wait_for_selector("#bc-open")
                page.click("#bc-open")
                page.wait_for_function("document.querySelector('#bc-message').textContent.includes('Shared comparison loaded')")
                assert 'Till' in page.locator("#bc-cards article").first.inner_text()
                page.click("#bc-reset")
                page.screenshot(path=str(screenshots / "bc-mobile.png"),full_page=True)
                # A shared link can name a well outside the current sample.
                # Do not substitute a default, fetch on open or accept a different ID.
                requests = []
                def respond(route):
                    requests.append(route.request.url)
                    key = '8888888' if len(requests) == 1 else '9999999'
                    route.fulfill(json={'features': [{'attributes': {
                        'WELL_ID': key, 'GEO': ';;;;0 m;.6 m|',
                        'GEOGRAPHIC_TOWNSHIP_NAME': 'EXAMPLE'}}]})
                page.route('**/MOE/Wells/MapServer/0/query?**', respond)
                page.goto(f"http://127.0.0.1:{server.server_port}/welllayers/?left=BC-30145&right=ON-9999999")
                button = page.locator('#shared-ontario button')
                button.wait_for()
                assert not requests and not page.locator('#well-comparison').is_visible()
                button.click()
                page.get_by_text('Ontario returned a different well ID.', exact=False).wait_for()
                assert len(requests) == 1 and not page.locator('#well-comparison').is_visible()
                button.click()
                page.locator('#well-comparison').wait_for()
                assert len(requests) == 2 and page.locator('#left').input_value() == 'BC-30145'
                assert page.locator('#right').input_value() == 'ON-9999999'
                assert '0 m–.6 m' in page.locator('#result article').nth(1).inner_text()
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                # The Alberta map loads only local files and keeps coordinates out of links.
                page.click('#ab-tab')
                page.wait_for_selector('#ab-cards article')
                assert '454,365' in page.locator('#ab-count').inner_text()
                assert '2026-12-17' in page.locator('#ab-count').inner_text()
                assert 'Open Government Licence – Alberta' in page.locator('#ab-view').inner_text()
                assert '343 GIC records' in page.locator('#ab-summary').inner_text()
                assert '30.48 m' in page.locator('#ab-summary').inner_text()
                assert '326 records' in page.locator('#ab-summary').inner_text()
                assert page.locator('#ab-probe').inner_text().count('Shale') == 2
                assert page.locator('#ab-near option').count() == 30
                for width in [390,1280]:
                    page.set_viewport_size({'width':width,'height':880})
                    page.goto(f"http://127.0.0.1:{server.server_port}/welllayers/?view=ab&wells=40000,257312&metres=10")
                    page.wait_for_selector('#ab-probe strong')
                    assert 0 <= page.locator('#ab-probe').bounding_box()['y'] < 650
                    assert page.locator('#ab-probe strong').all_text_contents() == ['Shale','Shale']
                    assert '8.2296–13.716 m (27–45 ft)' in page.locator('#ab-probe').inner_text()
                    assert '9.144–11.5824 m (30–38 ft)' in page.locator('#ab-probe').inner_text()
                    for i,gic in enumerate(['40000','257312']):
                        source = page.locator('#ab-cards .ab-source').nth(i)
                        assert source.get_attribute('href') == 'https://environment.extranet.gov.ab.ca/apps/GIC/Report/ViewReport.aspx?wellid='+gic
                        assert source.get_attribute('referrerpolicy') == 'no-referrer'
                    page.click('[data-ab-metres="5"]')
                    assert page.locator('#ab-probe strong').all_text_contents() == ['Shale','Till']
                    page.click('[data-ab-metres="20"]')
                    assert page.locator('#ab-probe strong').all_text_contents() == ['Shale','Sandstone']
                    for i,depth in enumerate(['59.436','67.056']):
                        page.fill('#ab-depth',depth)
                        assert 'final logged boundary' in page.locator('#ab-probe strong').nth(i).inner_text()
                    page.fill('#ab-depth','-1')
                    assert page.locator('#ab-link').is_hidden()
                    page.locator('#ab-intervals select').first.select_option('0')
                    assert page.locator('#ab-depth').input_value()=='0.1524'
                    assert page.locator('#ab-probe strong').all_text_contents()==['Topsoil','Till']
                    track=page.locator('#ab-track-0')
                    for key,value in [('ArrowDown','2'),('End','24'),('ArrowUp','23'),('Home','1')]:
                        track.press(key)
                        assert track.get_attribute('aria-valuenow')==value
                        assert track.evaluate('el=>el===document.activeElement')
                    page.locator('#ab-plot #band-0-5').click()
                    assert track.get_attribute('aria-valuenow')=='6'
                    assert page.locator('#ab-intervals select').first.input_value()=='5'
                    page.click('[data-ab-metres="10"]')
                    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
                    page.locator('#ab-view').screenshot(path=str(screenshots / f'ab-{width}.png'))
                    page.select_option('#ab-town',label='Calgary')
                    page.select_option('#ab-radius','5')
                    assert 'within 5 km' in page.locator('#ab-summary').inner_text()
                    page.click('#ab-province')
                    page.click('#ab-map')
                    page.click('#ab-local')
                    page.fill('#ab-id','40026')
                    page.select_option('#ab-slot','0')
                    page.click('#ab-go')
                    page.wait_for_function("document.querySelector('#ab-message').textContent.includes('2 linked reports')")
                    assert page.locator('#ab-cards article').first.locator('option').count()==2
                    page.locator('#ab-cards article').first.locator('select').select_option('40026')
                    assert '87 ft' in page.locator('#ab-cards article').first.inner_text()
                    page.fill('#ab-depth','7')
                    shared=page.locator('#ab-link').get_attribute('href')
                    assert '40026' in shared and 'metres=7' in shared and 'lat=' not in shared and 'lon=' not in shared
                    page.goto(f"http://127.0.0.1:{server.server_port}/welllayers/"+shared)
                    page.wait_for_selector('#ab-cards article')
                    assert '87 ft' in page.locator('#ab-cards article').first.inner_text()
                    page.fill('#ab-id','99999999')
                    page.click('#ab-go')
                    assert 'unchanged' in page.locator('#ab-message').inner_text()
                    assert '87 ft' in page.locator('#ab-cards article').first.inner_text()
                    page.fill('#ab-id','40159')
                    page.click('#ab-go')
                    page.get_by_text('No linked drilling report in this edition.').wait_for()
                    assert 'No logged intervals' in page.locator('#ab-plot').inner_text()
                    assert '∞' not in page.locator('#ab-plot').inner_text()
                    page.goto(f"http://127.0.0.1:{server.server_port}/welllayers/?view=ab")
                    page.wait_for_selector('#ab-cards article')
                page.fill('#ab-id','1422237')
                page.click('#ab-go')
                page.locator('#ab-cards article').first.get_by_text('A · GIC 1422237',exact=True).wait_for()
                assert page.input_value('#ab-id')=='1422237'
                page.fill('#ab-id','95098')
                page.click('#ab-go')
                page.locator('#ab-cards .ab-caution').filter(has_text='exceeds the reported drilled depth').first.wait_for(timeout=4000)
                page.goto(f"http://127.0.0.1:{server.server_port}/welllayers/?view=ab&wells=40000,257312&metres=0x10")
                page.wait_for_selector('#ab-probe strong')
                assert 'Invalid depth' in page.inner_text('#ab-message') and page.input_value('#ab-depth')=='10'
                assert not errors, errors
                browser.close()
            print("Browser checks passed: comparison filters, project subpath and mobile layout")
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
