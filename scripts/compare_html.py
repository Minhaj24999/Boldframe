import re

# Read files
with open('frontend/src/components/AnnouncementBar.jsx', 'r', encoding='utf-8') as f:
    announcement = f.read()

with open('frontend/src/components/Navbar.jsx', 'r', encoding='utf-8') as f:
    navbar = f.read()

with open('frontend/src/components/HeroSlider.jsx', 'r', encoding='utf-8') as f:
    hero = f.read()

# Check user classes and strings
expected_classes = [
    'top-bar', 'container', 'top-bar-inner', 'top-left', 'top-right', 'top-item',
    'divider', 'slash', 'lang-btn', 'icon', 'icon-orange', 'icon-green',
    'main-header', 'header-inner', 'header-left', 'menu-btn', 'brand-logo',
    'logo-mark', 'logo-frame', 'logo-text', 'logo-title', 'accent', 'logo-sub',
    'search-box', 'search-icon', 'header-actions', 'size-chart-btn', 'cart-btn', 'cart-badge',
    'hero', 'hero-inner', 'hero-content', 'hero-badge', 'badge-dot', 'hero-title',
    'hero-desc', 'hero-buttons', 'btn', 'btn-primary', 'btn-arrow', 'btn-secondary'
]

missing = []
all_content = announcement + navbar + hero
for cls in expected_classes:
    if f'"{cls}"' not in all_content and f"'{cls}'" not in all_content and f' {cls}' not in all_content and f'{cls} ' not in all_content:
        missing.append(cls)

print("Missing classes:", missing if missing else "NONE")

# Check expected text strings
expected_strings = [
    "Hotline:",
    "+880 1938-743699",
    "7-Day Free Doorstep Size Exchange",
    "Sign In",
    "Create Profile",
    "বাংলা",
    "BOLD",
    "FRAME",
    "TAILORED PLUS-SIZE",
    'Search by shirt, katua, pant, or chest size (e.g. 54")',
    "Size Chart",
    "Cart",
    "AUTHENTIC PLUS-SIZE FASHION • TAILORED FOR BD",
    'Chest 46" to 70" — Style & Comfort in Your Exact Fit',
    "No compromises. Specially drafted loose-fit armholes, breathable organic cotton, and zero-shrinkage tailoring crafted for Bangladesh's climate.",
    "Find Your Size",
    "Browse Tailored Shirts"
]

missing_strings = []
for s in expected_strings:
    if s not in all_content:
        missing_strings.append(s)

print("Missing text strings:", missing_strings if missing_strings else "NONE")
