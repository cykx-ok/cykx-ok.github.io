#!/usr/bin/env python3
"""为交互实验室的功能总览生成轻量 WebP 缩略图（GIF 首帧 / MP4 海报）。

- 输出到 assets/lab-thumbs/<内容哈希>.webp（宽 480，小体积）
- 图解单图仍展示原始 GIF/MP4；总览网格只加载这些缩略图，避免一次打开几十个动图
- 构建时由 tools/build.mjs 读取并写入 content/lab-manifest.json

用法：python3 tools/lab-thumbs.py [--force]
"""
import hashlib
import json
import os
import sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
OUT = 'assets/lab-thumbs'
FORCE = '--force' in sys.argv
WIDTH = 480


def thumb_name(path):
    h = hashlib.sha1(path.encode('utf-8')).hexdigest()[:10]
    return f'{OUT}/{h}.webp'


def make_thumb(path, force=False):
    out = thumb_name(path)
    if os.path.exists(out) and not force:
        return out, False
    try:
        if path.lower().endswith('.gif'):
            img = Image.open(path)
            img.seek(0)
            frame = img.convert('RGBA')
            bg = Image.new('RGBA', frame.size, (9, 18, 34, 255))
            frame = Image.alpha_composite(bg, frame).convert('RGB')
        elif path.lower().endswith('.mp4'):
            poster = path[:-4] + '.jpg'
            if not os.path.exists(poster):
                return None, False
            frame = Image.open(poster).convert('RGB')
        else:
            return None, False
        w, h = frame.size
        if w > WIDTH:
            frame = frame.resize((WIDTH, max(1, round(h * WIDTH / w))), Image.LANCZOS)
        os.makedirs(OUT, exist_ok=True)
        best = None
        for q in (76, 68, 60, 52):
            frame.save(out, 'WEBP', quality=q, method=4)
            size = os.path.getsize(out)
            if best is None or size < best:
                best = size
            if size <= 60 * 1024:
                break
        return out, True
    except Exception as exc:
        print(f'  跳过 {path}: {exc}')
        return None, False


def main():
    made = total = missing = 0
    for repo in sorted(os.listdir('assets/trials')):
        guide = os.path.join('assets/trials', repo, 'guide.json')
        if not os.path.exists(guide):
            continue
        try:
            rows = json.load(open(guide, encoding='utf-8'))
        except Exception:
            continue
        seen = set()
        for row in rows:
            if not isinstance(row, list) or len(row) < 3:
                continue
            f = row[2]
            if f in seen:
                continue
            seen.add(f)
            if not f.lower().endswith(('.gif', '.mp4')):
                continue
            total += 1
            path = os.path.join('assets/trials', repo, f)
            if not os.path.exists(path):
                missing += 1
                continue
            out, created = make_thumb(path, FORCE)
            if created:
                made += 1
                print(f'  {path} -> {out} ({os.path.getsize(out) // 1024} KB)')
    print(f'✓ lab-thumbs：{made} 张新生成 / {total} 个动图与视频' + (f'，{missing} 个源文件缺失' if missing else ''))


if __name__ == '__main__':
    main()
