import subprocess, time, json, urllib.request, asyncio, websockets, base64, os, shutil

TEMP_PROFILE = r'C:\Users\ASSDI\AppData\Local\Temp\edge_test_profile'

async def test_viewports():
    if os.path.exists(TEMP_PROFILE):
        try:
            shutil.rmtree(TEMP_PROFILE)
        except:
            pass
    os.makedirs(TEMP_PROFILE, exist_ok=True)
    
    proc = subprocess.Popen([
        r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
        '--headless=new',
        '--remote-debugging-port=9226',
        '--disable-gpu',
        f'--user-data-dir={TEMP_PROFILE}',
        '--window-size=1280,800',
        'https://boldframebd.pages.dev'
    ])
    try:
        # Wait for port to open
        for _ in range(20):
            try:
                resp = urllib.request.urlopen('http://127.0.0.1:9226/json', timeout=1)
                tabs = json.loads(resp.read())
                if tabs:
                    break
            except:
                await asyncio.sleep(0.5)
        else:
            print("Failed to connect to Edge debug port.")
            return

        ws_url = tabs[0]['webSocketDebuggerUrl']
        async with websockets.connect(ws_url) as ws:
            viewports = [320, 360, 375, 414, 768, 1024, 1280]
            for w in viewports:
                await ws.send(json.dumps({
                    'id': w,
                    'method': 'Emulation.setDeviceMetricsOverride',
                    'params': {'width': w, 'height': 800, 'deviceScaleFactor': 1, 'mobile': (w < 768)}
                }))
                await ws.recv()
                await asyncio.sleep(0.5)
                
                js = """
                (() => {
                    const topBar = document.querySelector('.top-bar');
                    const header = document.querySelector('.main-header');
                    const hero = document.querySelector('.hero');
                    const scrollW = document.documentElement.scrollWidth;
                    const innerW = window.innerWidth;
                    return {
                        width: innerW,
                        scrollWidth: scrollW,
                        hasOverflow: scrollW > innerW,
                        topBarRect: topBar ? topBar.getBoundingClientRect().toJSON() : null,
                        headerRect: header ? header.getBoundingClientRect().toJSON() : null,
                        heroRect: hero ? hero.getBoundingClientRect().toJSON() : null,
                    };
                })()
                """
                await ws.send(json.dumps({'id': 1000 + w, 'method': 'Runtime.evaluate', 'params': {'expression': js, 'returnByValue': True}}))
                res = await ws.recv()
                val = json.loads(res)['result']['result']['value']
                print(f"Viewport {w}px: scrollWidth={val['scrollWidth']}, overflow={val['hasOverflow']}")
            
            # Capture mobile 360 screenshot
            await ws.send(json.dumps({
                'id': 999,
                'method': 'Emulation.setDeviceMetricsOverride',
                'params': {'width': 360, 'height': 740, 'deviceScaleFactor': 2, 'mobile': True}
            }))
            await ws.recv()
            await asyncio.sleep(0.5)
            await ws.send(json.dumps({'id': 998, 'method': 'Page.captureScreenshot', 'params': {'format': 'png'}}))
            ss_data = json.loads(await ws.recv())['result']['data']
            with open('scripts/live_mobile_360.png', 'wb') as f:
                f.write(base64.b64decode(ss_data))
            print("SUCCESS: Saved mobile 360 screenshot to scripts/live_mobile_360.png")
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=2)
        except:
            proc.kill()

asyncio.run(test_viewports())
