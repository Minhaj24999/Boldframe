import os
from PIL import Image, ImageDraw, ImageFont

products = [
    ("bf-katua-01", "Navy Blue Katua"),
    ("bf-katua-02", "Charcoal Black Katua"),
    ("bf-panjabi-01", "Pearl White Panjabi"),
    ("bf-tee-01", "Solid Black Tee"),
    ("bf-tee-02", "Olive Green Tee"),
    ("bf-polo-01", "Navy Pique Polo"),
    ("bf-shirt-01", "Oxford Navy Shirt"),
    ("bf-shirt-02", "Terracotta Cuban Shirt"),
    ("bf-winter-01", "French Terry Hoodie"),
    ("bf-winter-02", "Navy Corduroy Shirt"),
    ("bf-pant-01", "Deep Blue Denim Jeans"),
    ("bf-pant-02", "Tactical Cargo Pants"),
    ("bf-pant-03", "Khaki Chino Pants"),
    ("bf-pajama-01", "Straight Cotton Pajama"),
    ("bf-women-01", "Maroon Kurti"),
    ("bf-women-02", "Bohemian Kaftan"),
]

heroes = [
    ("hero-slide-1", "Hero 1: Sizing Cut"),
    ("hero-slide-2", "Hero 2: Folded Stack"),
    ("hero-slide-3", "Hero 3: Showroom Rack"),
]

cols = 4
rows = 5
tw, th = 300, 300

canvas = Image.new('RGB', (cols * tw, rows * th), (25, 25, 25))
draw = ImageDraw.Draw(canvas)

all_items = []
for pid, title in products:
    all_items.append((f"frontend/public/images/products/{pid}.jpg", f"{pid}: {title}"))
for hid, title in heroes:
    all_items.append((f"frontend/public/images/hero/{hid}.jpg", f"{hid}: {title}"))

for idx, (path, title) in enumerate(all_items):
    r = idx // cols
    c = idx % cols
    im = Image.open(path).convert('RGB')
    im.thumbnail((tw - 20, th - 40))
    x = c * tw + (tw - im.width) // 2
    y = r * th + (th - 40 - im.height) // 2
    canvas.paste(im, (x, y))
    draw.rectangle([c * tw, (r + 1) * th - 30, (c + 1) * tw, (r + 1) * th], fill=(0, 0, 0))
    draw.text((c * tw + 8, (r + 1) * th - 24), title, fill=(255, 255, 255))

canvas.save("scripts/final_verified_gallery.jpg", quality=90)
print("Saved scripts/final_verified_gallery.jpg")
