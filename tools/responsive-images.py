#!/usr/bin/env python3
"""响应式图片与体积压缩（构建前运行一次即可，产物会提交进仓库）。

- 扫描 assets/ 与 screenshots/ 下被站点使用的位图（跳过 GIF 与已生成的 assets/resp/）
- 对宽度 >= 480 的图片生成 480 / 960（大图再加 1440）三档 WebP 变体，输出到 assets/resp/
- 对 > 150 KB 的 JPEG 原图做一次有损压缩（最大宽 2000，质量自适应）
- 写入 content/images.json：{ "/assets/x.jpg": { "w":1920, "h":1080, "variants":[{"w":480,"src":"/assets/resp/..."}] } }
- 已存在且产物齐全的图片默认跳过；`--force` 强制重建。

用法：python3 tools/responsive-images.py [--force]
"""
import hashlib
import json
import os
import sys
import time
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
MANIFEST = 'content/images.json'
OUT_DIR = 'assets/resp'
EXTS = ('.jpg', '.jpeg', '.png', '.webp')
MAX_VARIANT = 190 * 1024
FORCE = '--force' in sys.argv


def rel_key(path):
    return '/' + path.replace(os.sep, '/')


def collect_sources():
    found = []
    for base in ('assets', 'screenshots'):
        for dp, _, files in os.walk(base):
            rel_dp = dp.replace(os.sep, '/')
            if rel_dp.startswith('assets/resp'):
                continue
            for name in sorted(files):
                if not name.lower().endswith(EXTS):
                    continue
                full = os.path.join(dp, name).replace(os.sep, '/')
                found.append(full)
    return sorted(found)


def save_jpeg_compress(path):
    """把大 JPEG 压到合理体积；返回是否修改。"""
    if not path.lower().endswith(('.jpg', '.jpeg')):
        return False
    size = os.path.getsize(path)
    if size <= 150 * 1024:
        return False
    try:
        img = Image.open(path)
        img.load()
    except Exception:
        return False
    if img.mode not in ('RGB', 'L'):
        img = img.convert('RGB')
    ow, oh = img.size
    if ow > 2000:
        nh = round(oh * 2000 / ow)
        img = img.resize((2000, nh), Image.LANCZOS)
    best = None
    for q in (82, 78, 74, 70, 66, 62):
        tmp = path + '.tmp.jpg'
        img.save(tmp, 'JPEG', quality=q, optimize=True, progressive=True)
        bs = os.path.getsize(tmp)
        if best is None or bs < best[0]:
            best = (bs, q, tmp)
        if bs <= 200 * 1024:
            break
    if best[0] < size * 0.92:
        os.replace(best[2], path)
        print(f'  压缩 {path}: {size // 1024} KB -> {best[0] // 1024} KB (q={best[1]})')
        return True
    try:
        os.remove(path + '.tmp.jpg')
    except OSError:
        pass
    return False


def variant_widths(ow, source_bytes):
    widths = [480]
    if ow >= 1008:
        widths.append(960)
    if ow >= 1800 and source_bytes >= 120 * 1024:
        widths.append(1440)
    if ow <= 1600 and ow not in widths and ow >= 520:
        widths.append(ow)
    elif ow > 1600:
        pass
    return sorted(set(w for w in widths if w <= ow))


def make_variants(path, ow, oh):
    digest = hashlib.sha1(path.encode('utf-8')).hexdigest()[:10]
    os.makedirs(OUT_DIR, exist_ok=True)
    img = Image.open(path)
    img.load()
    variants = []
    for width in variant_widths(ow, os.path.getsize(path)):
        height = max(1, round(oh * width / ow))
        frame = img
        if width != ow or (img.mode not in ('RGB', 'RGBA')):
            if img.mode == 'P':
                img = img.convert('RGBA' if 'transparency' in img.info else 'RGB')
            frame = img.convert('RGBA' if img.mode == 'RGBA' else 'RGB')
            if width != ow:
                frame = frame.resize((width, height), Image.LANCZOS)
        else:
            frame = img
        out_rel = f'{OUT_DIR}/{digest}-{width}.webp'
        out_full = os.path.join(ROOT, out_rel)
        best = None
        for quality in (80, 74, 68, 62, 56, 50):
            frame.save(out_full, 'WEBP', quality=quality, method=4)
            bs = os.path.getsize(out_full)
            if best is None or bs < best[0]:
                best = (bs, quality)
            if bs <= MAX_VARIANT:
                break
        variants.append({'w': width, 'src': rel_key(out_rel)})
    return variants


def main():
    started = time.time()
    previous = {}
    if os.path.exists(MANIFEST) and not FORCE:
        try:
            previous = json.load(open(MANIFEST, encoding='utf-8')).get('images', {})
        except Exception:
            previous = {}
    sources = collect_sources()
    images = {}
    made = skipped = compressed = 0
    for path in sources:
        key = rel_key(path)
        entry = previous.get(key)
        if entry and not FORCE:
            files_ok = all(os.path.exists(v['src'].lstrip('/')) for v in entry.get('variants', []))
            if files_ok and entry.get('variants'):
                # 原图被压缩过 / 过小没有变体的文件也照常保留在 manifest 之外
                images[key] = entry
                skipped += 1
                continue
        try:
            img = Image.open(path)
            ow, oh = img.size
        except Exception as exc:
            print(f'  跳过无法识别的图片 {path}: {exc}')
            continue
        if path.lower().endswith(('.jpg', '.jpeg')) and save_jpeg_compress(path):
            compressed += 1
        if ow < 480 or os.path.getsize(path) < 28 * 1024:
            continue
        try:
            variants = make_variants(path, ow, oh)
        except Exception as exc:
            print(f'  生成变体失败 {path}: {exc}')
            continue
        if variants:
            images[key] = {'w': ow, 'h': oh, 'variants': variants}
            made += 1
    payload = {'version': 1, 'updatedAt': time.strftime('%Y-%m-%d'), 'images': images}
    with open(MANIFEST, 'w', encoding='utf-8') as handle:
        json.dump(payload, handle, ensure_ascii=False, separators=(',', ':'))
        handle.write('\n')
    total_bytes = sum(os.path.getsize(os.path.join(dp, f)) for dp, _, fs in os.walk(OUT_DIR) for f in fs)
    print(f'✓ 响应式图片：处理 {made} 张、跳过 {skipped} 张、压缩原图 {compressed} 张；变体目录 {total_bytes / 1048576:.1f} MB；耗时 {time.time() - started:.1f}s')


if __name__ == '__main__':
    main()