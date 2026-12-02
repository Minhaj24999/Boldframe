import subprocess, time, json, urllib.request, asyncio, websockets, os, base64

async def verify_live(url="https://boldframebd.pages.dev"):
    proc = subprocess.Popen([
        r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
        '--headless=new',
        '--remote-debugging-port=9224',
        '--disable-gpu',
        '--window-size=1280,800',
        url
    ])
    await asyncio.sleep(3)
    try:
        resp = urllib.request.urlopen('http://127.0.0.1:9224/json')
        tabs = json.loads(resp.read())
        target_tab = None
        for t in tabs:
            if 'boldframebd' in t.get('url', ''):
                target_tab = t
                break
        if not target_tab:
            target_tab = tabs[0]
        
        ws_url = target_tab['webSocketDebuggerUrl']
        async with websockets.connect(ws_url) as ws:
            # 1. Desktop Verification
            await ws.send(json.dumps({
                'id': 1,
                'method': 'Emulation.setDeviceMetricsOverride',
                'params': {'width': 1280, 'height': 800, 'deviceScaleFactor': 1, 'mobile': False}
            }))
            await ws.recv()
            await asyncio.sleep(2)

            js_desktop = """
            (() => {
                const nav = document.querySelector('header');
                const centerBtn = nav.querySelector('button[aria-label="BoldFrame Home"]');
                const logoImg = centerBtn.querySelector('img');
                const badge = centerBtn.querySelector('span');
                const footer = document.querySelector('footer');
                const footerLogo = footer ? footer.querySelector('img[alt="BoldFrame"]') : null;
                const footerBadge = footer ? footer.querySelector('span.uppercase') : null;

                const getRect = (el) => el ? el.getBoundingClientRect().toJSON() : null;
                return {
                    logoSrc: logoImg ? logoImg.getAttribute('src') : null,
                    logoWidth: logoImg ? logoImg.naturalWidth : null,
                    logoHeight: logoImg ? logoImg.naturalHeight : null,
                    logoRect: getRect(logoImg),
                    badgeText: badge ? badge.innerText.trim() : null,
                    badgeRect: getRect(badge),
                    footerLogoRect: getRect(footerLogo),
                    footerBadgeText: footerBadge ? footerBadge.innerText.trim() : null,
                };
            })()
            """
            await ws.send(json.dumps({
                'id': 2,
                'method': 'Runtime.evaluate',
                'params': {'expression': js_desktop, 'returnByValue': True}
            }))
            res = await ws.recv()
            val_d = json.loads(res)['result']['result']['value']
            print("DESKTOP CHECKS:", json.dumps(val_d, indent=2))

            # Desktop Screenshot
            await ws.send(json.dumps({'id': 3, 'method': 'Page.captureScreenshot', 'params': {'format': 'png'}}))
            ss_res = await ws.recv()
            with open('scripts/live_desktop_verified.png', 'wb') as f:
                f.write(base64.b64decode(json.loads(ss_res)['result']['data']))

            # 2. Mobile 375 Verification
            await ws.send(json.dumps({
                'id': 4,
                'method': 'Emulation.setDeviceMetricsOverride',
                'params': {'width': 375, 'height': 667, 'deviceScaleFactor': 2, 'mobile': True}
            }))
            await ws.recv()
            await asyncio.sleep(2)

            js_mobile = """
            (() => {
                const nav = document.querySelector('header');
                const centerBtn = nav.querySelector('button[aria-label="BoldFrame Home"]');
                const logoImg = centerBtn.querySelector('img');
                const badge = centerBtn.querySelector('span');
                const menu = nav.querySelector('button[aria-label="Open Category Drawer"]');
                const cart = nav.querySelector('button[aria-label="Open Shopping Cart"]');
                
                const getRect = (el) => el ? el.getBoundingClientRect().toJSON() : null;
                return {
                    windowInnerWidth: window.innerWidth,
                    scrollWidth: document.documentElement.scrollWidth,
                    menuRect: getRect(menu),
                    logoRect: getRect(logoImg),
                    badgeRect: getRect(badge),
                    cartRect: getRect(cart),
                    badgeText: badge ? badge.innerText.trim() : null,
                };
            })()
            """
            await ws.send(json.dumps({
                'id': 5,
                'method': 'Runtime.evaluate',
                'params': {'expression': js_mobile, 'returnByValue': True}
            }))
            res_m = await ws.recv()
            val_m = json.loads(res_m)['result']['result']['value']
            print("MOBILE 375 CHECKS:", json.dumps(val_m, indent=2))

            # Mobile Screenshot
            await ws.send(json.dumps({'id': 6, 'method': 'Page.captureScreenshot', 'params': {'format': 'png'}}))
            ss_res_m = await ws.recv()
            with open('scripts/live_mobile_verified.png', 'wb') as f:
                f.write(base64.b64decode(json.loads(ss_res_m)['result']['data']))

            # 3. Mobile 320 Verification
            await ws.send(json.dumps({
                'id': 7,
                'method': 'Emulation.setDeviceMetricsOverride',
                'params': {'width': 320, 'height': 568, 'deviceScaleFactor': 2, 'mobile': True}
            }))
            await ws.recv()
            await asyncio.sleep(1)
            await ws.send(json.dumps({
                'id': 8,
                'method': 'Runtime.evaluate',
                'params': {'expression': js_mobile, 'returnByValue': True}
            }))
            res_m320 = await ws.recv()
            val_m320 = json.loads(res_m320)['result']['result']['value']
            print("MOBILE 320 CHECKS:", json.dumps(val_m320, indent=2))
            
    finally:
        proc.terminate()

asyncio.run(verify_live())
