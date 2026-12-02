import urllib.request

req = urllib.request.Request('https://boldframebd.pages.dev/assets/index-LzmB7IVx.js', headers={'User-Agent': 'Mozilla/5.0'})
with urllib.request.urlopen(req) as resp:
    js = resp.read().decode('utf-8')
    phrases = [
        'AUTHENTIC PLUS-SIZE FASHION • TAILORED FOR BD',
        'Chest 46',
        'No compromises. Specially drafted loose-fit armholes',
        'Find Your Size',
        'Browse Tailored Shirts',
        'Hotline:',
        '+880 1938-743699',
        '7-Day Free Doorstep Size Exchange',
        'Sign In',
        'Create Profile',
        'বাংলা',
        'BOLD',
        'FRAME',
        'TAILORED PLUS-SIZE',
        'Search by shirt, katua, pant, or chest size'
    ]
    for p in phrases:
        status = 'FOUND' if p in js else 'NOT FOUND'
        print(f"{p}: {status}")
