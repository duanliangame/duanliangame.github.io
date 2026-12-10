"""Exercise the SDK's HTTP route selection in Chromium without production credentials."""
import os
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright


URL = os.environ.get("URL", "http://127.0.0.1:8765/index.html")
DIRECT = "https://direct.invalid"
EDGE = "https://edge.invalid"
PROFILE = DIRECT + "/rest/v1/profiles"
ORDER = DIRECT + "/rest/v1/rpc/shop_order"
AUTH = DIRECT + "/auth/v1/token?grant_type=password"
MOCK = Path(__file__).with_name("mock-supabase.js").read_text(encoding="utf-8")
INIT = """
const createClient = window.supabase.createClient;
window.DUANLIAN_SUPA = { URL:'https://direct.invalid', KEY:'local-test-key',
  HTTP_EDGE:'https://edge.invalid/api/sb' };
window.supabase.createClient = (url, key, opts) => {
  window.routeFetch = opts.global.fetch;
  return createClient(url, key, opts);
};
"""


def run(browser, scenario, edge=True):
    context = browser.new_context(service_workers="block")
    context.add_init_script(MOCK + INIT + ("" if edge else "window.DUANLIAN_SUPA.HTTP_EDGE='';"))
    records = []

    def intercept(route):
        request = route.request
        url = urlparse(request.url)
        if request.url.startswith(URL.rsplit("/", 1)[0] + "/"):
            route.continue_()
            return
        if url.hostname not in ("direct.invalid", "edge.invalid"):
            route.abort()
            return
        headers = {
            "access-control-allow-origin": "*",
            "access-control-allow-methods": "GET,HEAD,POST,OPTIONS",
            "access-control-allow-headers": "apikey,authorization,content-type",
            "content-type": "application/json",
        }
        if request.method == "OPTIONS":
            route.fulfill(status=204, headers=headers)
            return
        key = (url.hostname, request.method, url.path.removeprefix("/api/sb"))
        records.append((key, request.post_data, request.headers.get("authorization")))
        result = scenario(*key)
        if result == "down":
            route.abort()
        else:
            route.fulfill(status=result, headers=headers, body="{}")

    context.route("**/*", intercept)
    page = context.new_page()
    page.goto(URL)
    page.wait_for_function("typeof window.routeFetch === 'function'")
    return context, page, records


def read(page, url):
    return page.evaluate("async url => (await routeFetch(url)).status", url)


def write(page, url):
    return page.evaluate("""async url => (await routeFetch(new Request(url,{
      method:'POST', headers:{'authorization':'Bearer fake-token','content-type':'application/json'},
      body:JSON.stringify({item:'fixture'})
    }))).status""", url)


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get("CHROME"))

    def degraded(host, method, path):
        if host == "direct.invalid":
            return "down"
        if path == "/auth/v1/token":
            return 401
        return 503 if method == "POST" else 200

    ctx, page, records = run(browser, degraded)
    assert read(page, PROFILE) == 200
    assert read(page, PROFILE) == 200
    assert write(page, AUTH) == 401
    assert write(page, ORDER) == 503
    assert [row[0] for row in records] == [
        ("direct.invalid", "GET", "/rest/v1/profiles"),
        ("edge.invalid", "GET", "/rest/v1/profiles"),
        ("edge.invalid", "GET", "/rest/v1/profiles"),
        ("edge.invalid", "POST", "/auth/v1/token"),
        ("edge.invalid", "POST", "/rest/v1/rpc/shop_order"),
    ], records
    assert records[-1][1:] == ('{"item":"fixture"}', "Bearer fake-token")
    ctx.close()

    ctx, page, records = run(browser, lambda host, *_: 502 if host == "direct.invalid" else 200)
    assert write(page, ORDER) == 200
    assert [row[0] for row in records] == [
        ("direct.invalid", "GET", "/auth/v1/health"),
        ("edge.invalid", "GET", "/auth/v1/health"),
        ("edge.invalid", "POST", "/rest/v1/rpc/shop_order"),
    ], records
    ctx.close()

    ctx, page, records = run(browser, lambda *_: 503, edge=False)
    assert read(page, PROFILE) == 503
    assert [row[0] for row in records] == [("direct.invalid", "GET", "/rest/v1/profiles")], records
    ctx.close()

    ctx, page, records = run(browser, lambda *_: 403)
    assert read(page, PROFILE) == 403
    assert [row[0] for row in records] == [("direct.invalid", "GET", "/rest/v1/profiles")], records
    ctx.close()
    browser.close()
print("HTTP routing: failover, preferred route, denied requests, write preflight, and no replay passed")
