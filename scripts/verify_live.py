import urllib.request
import json

base_url = "https://boldframebd.pages.dev"

# 1. Test /api/products
api_url = f"{base_url}/api/products"
print(f"Testing {api_url}...")
req = urllib.request.Request(api_url, headers={'User-Agent': 'Mozilla/5.0'})
with urllib.request.urlopen(req, timeout=15) as resp:
    data = json.loads(resp.read().decode('utf-8'))
    print(f"Products returned: {len(data)}")
    assert len(data) >= 16, f"Expected 16 products, got {len(data)}"
    for p in data:
        print(f"  {p['id']}: {p['image']}")
        assert p['image'].startswith('/images/products/'), f"Invalid image path: {p['image']}"

# 2. Test every single image on Cloudflare Pages
print("\nTesting all 16 product images and 3 hero images on live site...")
failed = []
for p in data:
    img_url = f"{base_url}{p['image']}"
    try:
        r = urllib.request.Request(img_url, headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(r, timeout=10) as res:
            if res.status != 200:
                failed.append((img_url, res.status))
            else:
                print(f"  [200 OK] {p['image']} ({len(res.read())} bytes)")
    except Exception as e:
        failed.append((img_url, str(e)))

for i in [1, 2, 3]:
    hero_url = f"{base_url}/images/hero/hero-slide-{i}.jpg"
    try:
        r = urllib.request.Request(hero_url, headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(r, timeout=10) as res:
            if res.status != 200:
                failed.append((hero_url, res.status))
            else:
                print(f"  [200 OK] /images/hero/hero-slide-{i}.jpg ({len(res.read())} bytes)")
    except Exception as e:
        failed.append((hero_url, str(e)))

if failed:
    print(f"\nFAILED {len(failed)} images:")
    for f in failed:
        print(" ", f)
    exit(1)
else:
    print("\nALL 19 IMAGES (16 products + 3 hero slides) ARE LIVE WITH HTTP 200 ON CLOUDFLARE PAGES!")
