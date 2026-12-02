import urllib.request

req = urllib.request.Request('https://boldframebd.pages.dev/assets/index-BWOHyIb_.css', headers={'User-Agent': 'Mozilla/5.0'})
with urllib.request.urlopen(req) as resp:
    css = resp.read().decode('utf-8')
    classes = [
        '--navy-darkest',
        '--navy-dark',
        '--navy-hero-start',
        '--navy-hero-end',
        '--orange',
        '--orange-hover',
        'top-bar',
        'top-bar-inner',
        'top-left',
        'top-right',
        'top-item',
        'main-header',
        'header-inner',
        'header-left',
        'brand-logo',
        'logo-mark',
        'logo-frame',
        'logo-title',
        'logo-sub',
        'search-box',
        'search-icon',
        'size-chart-btn',
        'cart-btn',
        'cart-badge',
        'hero',
        'hero-badge',
        'hero-title',
        'hero-desc',
        'btn-primary',
        'btn-secondary'
    ]
    for c in classes:
        status = 'FOUND' if c in css else 'NOT FOUND'
        print(f"{c}: {status}")
