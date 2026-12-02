import difflib

user_css = """/* Base Reset & Variables */
:root {
  --navy-darkest: #0f1a2c;
  --navy-dark: #132038;
  --navy-hero-start: #18253d;
  --navy-hero-end: #121e33;
  --orange: #f27b35;
  --orange-hover: #e06822;
  --green: #22c55e;
  --white: #ffffff;
  --text-dark: #0f172a;
  --text-muted: #64748b;
  --text-light: #cbd5e1;
  --border-light: #e2e8f0;
  --search-bg: #f1f5f9;
}

* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: "Inter", -apple-system, BlinkMacSystemFont, sans-serif;
  color: var(--text-dark);
  background-color: var(--navy-hero-end);
  -webkit-font-smoothing: antialiased;
}

a {
  text-decoration: none;
  color: inherit;
}

button {
  font-family: inherit;
  cursor: pointer;
  border: none;
  background: none;
}

.container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 24px;
}

.icon {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
}

.icon-orange {
  color: var(--orange);
}

.icon-green {
  color: var(--green);
}

/* =========================================
   1. Top Utility Bar
   ========================================= */
.top-bar {
  background-color: var(--navy-darkest);
  color: #e2e8f0;
  font-size: 13px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.top-bar-inner {
  min-height: 42px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  padding-top: 6px;
  padding-bottom: 6px;
}

.top-left,
.top-right {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
}

.top-item {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  color: #e2e8f0;
  transition: color 0.2s ease;
}

.top-item strong {
  color: var(--white);
  font-weight: 600;
}

a.top-item:hover {
  color: var(--orange);
}

.divider,
.slash {
  color: rgba(255, 255, 255, 0.25);
  user-select: none;
}

.lang-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background-color: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: var(--white);
  font-size: 13px;
  font-weight: 500;
  padding: 4px 12px;
  border-radius: 999px;
  transition: background-color 0.2s ease;
}

.lang-btn:hover {
  background-color: rgba(255, 255, 255, 0.15);
}

/* =========================================
   2. Main Header
   ========================================= */
.main-header {
  background-color: var(--white);
  border-bottom: 1px solid var(--border-light);
}

.header-inner {
  min-height: 76px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 18px;
  flex-shrink: 0;
}

.menu-btn {
  width: 36px;
  height: 36px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--navy-dark);
  border-radius: 8px;
  transition: background-color 0.2s ease;
}

.menu-btn:hover {
  background-color: var(--search-bg);
}

.menu-btn svg {
  width: 22px;
  height: 22px;
}

/* Brand Logo */
.brand-logo {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

.logo-mark {
  width: 42px;
  height: 42px;
  background-color: var(--navy-dark);
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.logo-frame {
  width: 24px;
  height: 24px;
  border: 2px solid var(--white);
  border-radius: 5px;
  color: var(--white);
  font-family: "Plus Jakarta Sans", sans-serif;
  font-weight: 800;
  font-size: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.logo-text {
  display: flex;
  flex-direction: column;
  line-height: 1.1;
}

.logo-title {
  font-family: "Plus Jakarta Sans", sans-serif;
  font-size: 22px;
  font-weight: 800;
  letter-spacing: -0.5px;
  color: var(--navy-dark);
}

.logo-title .accent {
  color: var(--orange);
}

.logo-sub {
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 1.9px;
  color: var(--text-muted);
  margin-top: 2px;
}

/* Search Box */
.search-box {
  flex: 1;
  max-width: 440px;
  position: relative;
  display: flex;
  align-items: center;
}

.search-icon {
  position: absolute;
  left: 16px;
  width: 17px;
  height: 17px;
  color: #94a3b8;
  pointer-events: none;
}

.search-box input {
  width: 100%;
  height: 44px;
  background-color: var(--search-bg);
  border: 1px solid transparent;
  border-radius: 10px;
  padding: 0 16px 0 42px;
  font-size: 14px;
  color: var(--text-dark);
  outline: none;
  transition: all 0.2s ease;
}

.search-box input::placeholder {
  color: #64748b;
}

.search-box input:focus {
  background-color: var(--white);
  border-color: var(--orange);
  box-shadow: 0 0 0 3px rgba(242, 123, 53, 0.14);
}

/* Header Action Buttons */
.header-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
}

.size-chart-btn {
  height: 44px;
  padding: 0 16px;
  border-radius: 10px;
  border: 1px solid var(--border-light);
  background-color: var(--white);
  color: var(--navy-dark);
  font-size: 14px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  transition: all 0.2s ease;
}

.size-chart-btn:hover {
  border-color: #cbd5e1;
  background-color: #f8fafc;
}

.cart-btn {
  height: 44px;
  padding: 0 16px;
  border-radius: 10px;
  background-color: var(--navy-dark);
  color: var(--white);
  font-size: 14px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  transition: background-color 0.2s ease;
}

.cart-btn:hover {
  background-color: #1e2f4f;
}

.cart-badge {
  min-width: 22px;
  height: 22px;
  padding: 0 6px;
  border-radius: 999px;
  background-color: var(--orange);
  color: var(--white);
  font-size: 12px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

/* =========================================
   3. Hero Section
   ========================================= */
.hero {
  background: radial-gradient(circle at 18% 30%, #1e2f4f 0%, transparent 55%),
              linear-gradient(135deg, var(--navy-hero-start) 0%, var(--navy-hero-end) 100%);
  color: var(--white);
  padding: 56px 0 64px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.hero-content {
  max-width: 860px;
}

.hero-badge {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 7px 14px;
  border-radius: 999px;
  background-color: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.16);
  font-size: 11.5px;
  font-weight: 700;
  letter-spacing: 0.9px;
  color: #e2e8f0;
  margin-bottom: 24px;
}

.badge-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background-color: var(--orange);
}

.hero-title {
  font-family: "Plus Jakarta Sans", sans-serif;
  font-size: clamp(32px, 4.2vw, 44px);
  font-weight: 800;
  line-height: 1.18;
  letter-spacing: -0.8px;
  color: var(--white);
  margin-bottom: 18px;
}

.hero-desc {
  max-width: 600px;
  font-size: 17px;
  line-height: 1.65;
  color: var(--text-light);
  margin-bottom: 32px;
}

.hero-buttons {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
}

.btn {
  height: 50px;
  padding: 0 24px;
  border-radius: 10px;
  font-size: 15px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  transition: all 0.2s ease;
}

.btn-primary {
  background-color: var(--orange);
  color: var(--white);
  box-shadow: 0 8px 20px rgba(242, 123, 53, 0.28);
}

.btn-primary:hover {
  background-color: var(--orange-hover);
  transform: translateY(-1px);
}

.btn-arrow {
  width: 17px;
  height: 17px;
  transition: transform 0.2s ease;
}

.btn-primary:hover .btn-arrow {
  transform: translateX(3px);
}

.btn-secondary {
  background-color: rgba(255, 255, 255, 0.05);
  color: var(--white);
  border: 1px solid rgba(255, 255, 255, 0.22);
}

.btn-secondary:hover {
  background-color: rgba(255, 255, 255, 0.12);
  border-color: rgba(255, 255, 255, 0.35);
}

/* =========================================
   Responsive Breakpoints
   ========================================= */
@media (max-width: 960px) {
  .header-inner {
    flex-wrap: wrap;
    padding-top: 14px;
    padding-bottom: 14px;
  }

  .search-box {
    order: 3;
    max-width: 100%;
    flex-basis: 100%;
  }
}

@media (max-width: 640px) {
  .top-bar-inner {
    justify-content: center;
    text-align: center;
  }

  .divider {
    display: none;
  }

  .size-chart-btn span {
    display: none;
  }

  .hero {
    padding: 40px 0 48px;
  }

  .btn {
    width: 100%;
  }
}"""

with open('frontend/src/index.css', 'r', encoding='utf-8') as f:
    content = f.read()

# Find start of user CSS
start_idx = content.find('/* Base Reset & Variables */')
file_user_css = content[start_idx:].strip()

diff = list(difflib.unified_diff(
    user_css.strip().splitlines(keepends=True),
    file_user_css.splitlines(keepends=True),
    fromfile='user_spec',
    tofile='index.css'
))

if not diff:
    print("MATCH 100%: CSS exactly matches user specification!")
else:
    print("DIFF FOUND:")
    for line in diff:
        print(line, end='')
