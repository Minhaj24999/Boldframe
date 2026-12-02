import os
import shutil
from PIL import Image

def process_square_image(src_path, dst_path, size=(800, 800), bg_color=(255, 255, 255)):
    os.makedirs(os.path.dirname(dst_path), exist_ok=True)
    im = Image.open(src_path).convert('RGB')
    
    # If aspect ratio is already roughly square, center crop or resize with padding
    w, h = im.size
    target_w, target_h = size
    
    # Calculate scale to fit inside target box
    scale = min(target_w / w, target_h / h)
    new_w, new_h = int(w * scale), int(h * scale)
    im_resized = im.resize((new_w, new_h), Image.Resampling.LANCZOS)
    
    # Create background canvas
    # Use top-left pixel color as canvas background if close to white/neutral
    tl_color = im.getpixel((5, 5))
    if sum(tl_color) > 600 or (abs(tl_color[0]-tl_color[1]) < 15 and abs(tl_color[1]-tl_color[2]) < 15):
        bg = tl_color
    else:
        bg = bg_color
        
    canvas = Image.new('RGB', size, bg)
    x = (target_w - new_w) // 2
    y = (target_h - new_h) // 2
    canvas.paste(im_resized, (x, y))
    canvas.save(dst_path, 'JPEG', quality=88, optimize=True)
    print(f"Processed: {dst_path} ({os.path.getsize(dst_path)} bytes)")

def process_hero_image(src_path, dst_path, size=(1000, 1250)):
    os.makedirs(os.path.dirname(dst_path), exist_ok=True)
    im = Image.open(src_path).convert('RGB')
    w, h = im.size
    target_w, target_h = size
    scale = max(target_w / w, target_h / h)
    new_w, new_h = int(w * scale), int(h * scale)
    im_resized = im.resize((new_w, new_h), Image.Resampling.LANCZOS)
    
    # Center crop
    x = (new_w - target_w) // 2
    y = (new_h - target_h) // 2
    cropped = im_resized.crop((x, y, x + target_w, y + target_h))
    cropped.save(dst_path, 'JPEG', quality=88, optimize=True)
    print(f"Hero Processed: {dst_path} ({os.path.getsize(dst_path)} bytes)")

# Map of products to source files
product_sources = {
    "bf-katua-01": r"C:\Users\ASSDI\.gemini\antigravity\brain\60c01d02-a967-43e5-a380-be154acbcc21\test_image_1795425320284.jpg",
    "bf-katua-02": r"C:\Users\ASSDI\.gemini\antigravity\brain\60c01d02-a967-43e5-a380-be154acbcc21\bf_katua_02_1795425752824.jpg",
    "bf-panjabi-01": r"C:\Users\ASSDI\.gemini\antigravity\brain\60c01d02-a967-43e5-a380-be154acbcc21\bf_panjabi_01_1795425788368.jpg",
    "bf-tee-01": r"scripts/bing_picks/black_tee.jpg",
    "bf-tee-02": r"scripts/images/bf-tee-02.jpg",
    "bf-polo-01": r"scripts/candidates/polo/photo-1625910513413-c23b8bb81cba.jpg",
    "bf-shirt-01": r"scripts/bing_candidates/navy_shirt/2.jpg",
    "bf-shirt-02": r"scripts/bing_picks/terracotta_shirt.jpg",
    "bf-winter-01": r"scripts/bing_candidates/hoodie_grey/2.jpg",
    "bf-winter-02": r"scripts/images/test_corduroy.jpg",
    "bf-pant-01": r"scripts/candidates/curated/photo-1714143136372-ddaf8b606da7.jpg",
    "bf-pant-02": r"scripts/cargo_search/5.jpg",
    "bf-pant-03": r"scripts/bing_picks/khaki_chinos.jpg",
    "bf-pajama-01": r"scripts/bing_candidates/white_pajama_linen/2.jpg",
    "bf-women-01": r"scripts/kurti_search/1.jpg",
    "bf-women-02": r"scripts/candidates/women_kaftan/photo-1753192108753-81be0db2f7fe.jpg",
}

hero_sources = {
    "hero-slide-1": r"scripts/targets/navy_shirt/photo-1620812112510-ea35f4cc7875.jpg",
    "hero-slide-2": r"scripts/bing_candidates/hero_folded/1.jpg",
    "hero-slide-3": r"scripts/bing_candidates/hero_rack/3.jpg",
}

for pid, src in product_sources.items():
    dst_fe = f"frontend/public/images/products/{pid}.jpg"
    dst_be = f"backend/public/images/products/{pid}.jpg"
    process_square_image(src, dst_fe)
    os.makedirs(os.path.dirname(dst_be), exist_ok=True)
    shutil.copyfile(dst_fe, dst_be)

for hid, src in hero_sources.items():
    dst_fe = f"frontend/public/images/hero/{hid}.jpg"
    dst_be = f"backend/public/images/hero/{hid}.jpg"
    process_hero_image(src, dst_fe)
    os.makedirs(os.path.dirname(dst_be), exist_ok=True)
    shutil.copyfile(dst_fe, dst_be)

print("All images processed and synchronized to frontend/public and backend/public!")
