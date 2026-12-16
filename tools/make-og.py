#!/usr/bin/env python3
"""生成文章 / 项目的专属 OG 图（1200×630），输出到 og/ 目录。

用法：python3 tools/make-og.py
依赖：Pillow；字体使用 macOS 自带的冬青黑体（Hiragino Sans GB）。
"""
import json
import os
import re
import sys

from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
OUT = 'og'
os.makedirs(OUT, exist_ok=True)

W, H = 1200, 630
FONT_PATH = '/System/Library/Fonts/Hiragino Sans GB.ttc'
BG = (14, 21, 41)
TEXT = (244, 246, 255)
MUTED = (160, 176, 208)
ACCENTS = {
    13: (131, 232, 208),
    11: (167, 139, 250),
    10: (99, 187, 223),
    7: (250, 204, 110),
    8: (244, 114, 182),
}


def font(size, bold=False):
    return ImageFont.truetype(FONT_PATH, size, index=1 if bold else 0)


def wrap(draw, text, fnt, max_width):
    lines, line = [], ''
    for tok in re.findall(r'[A-Za-z0-9]+(?:[._\-/][A-Za-z0-9]+)*|\s+|.', text):
        if tok == '\n':
            lines.append(line.rstrip())
            line = ''
            continue
        if tok.isspace():
            if line:
                line += ' '
            continue
        trial = line + tok
        if draw.textlength(trial, font=fnt) > max_width and line:
            lines.append(line.rstrip())
            line = tok
        else:
            line = trial
    if line.strip():
        lines.append(line.rstrip())
    return lines


def base_image(accent):
    img = Image.new('RGB', (W, H), BG)
    d = ImageDraw.Draw(img, 'RGBA')
    # 渐变底
    for y in range(H):
        t = y / H
        d.line([(0, y), (W, y)], fill=(int(14 + 16 * t), int(21 + 26 * t), int(41 + 44 * t)))
    # 装饰圆
    d.ellipse([880, -160, 1400, 360], fill=accent + (26,))
    d.ellipse([980, 30, 1180, 230], fill=accent + (38,))
    d.ellipse([-120, 470, 260, 850], outline=accent + (52,), width=2)
    d.ellipse([-70, 520, 210, 800], outline=accent + (32,), width=2)
    return img, d


def fish(d, cx, cy, scale, accent):
    s = scale
    d.ellipse([cx - 70 * s, cy - 42 * s, cx + 52 * s, cy + 42 * s], fill=accent)
    d.polygon([(cx + 40 * s, cy), (cx + 100 * s, cy - 46 * s), (cx + 100 * s, cy + 46 * s)], fill=accent)
    d.ellipse([cx + 6 * s, cy - 16 * s, cx + 22 * s, cy], fill=BG)
    d.ellipse([cx + 12 * s, cy - 12 * s, cx + 18 * s, cy - 6 * s], fill=(255, 255, 255))


def make_post(post):
    accent = ACCENTS.get(post['id'], (131, 232, 208))
    img, d = base_image(accent)
    d.text((72, 62), '菜鱼博客  ·  作品手记', font=font(26, True), fill=accent)
    title_font = font(68, True)
    lines = wrap(d, post['title'], title_font, 800)[:3]
    y = 150 if len(lines) < 3 else 118
    for line in lines:
        d.text((72, y), line, font=title_font, fill=TEXT)
        y += 88
    # 标签
    x = 74
    for tag in (post.get('tags') or [])[:4]:
        tw = d.textlength(tag, font=font(24))
        d.rounded_rectangle([x, y + 18, x + tw + 34, y + 64], radius=23, outline=accent + (150,), width=2)
        d.text((x + 17, y + 27), tag, font=font(24), fill=accent)
        x += tw + 48
    # 底部信息
    d.text((72, 540), f"{post['date']}  ·  cykx-ok.github.io/posts/{post['id']}/", font=font(24), fill=MUTED)
    fish(d, 1010, 480, 1.35, accent)
    d.text((905, 564), f"No. {post['id']:02d}", font=font(24, True), fill=accent + (220,))
    path = f'{OUT}/posts-{post["id"]}.png'
    img.save(path, optimize=True)
    print('og', path, os.path.getsize(path) // 1024, 'KB')


def make_project(p):
    accents = {
        'caiyu-mac': (99, 187, 223),
        'photo-index': (250, 204, 110),
        'calendar_helper': (131, 232, 208),
        'interview-board-mac': (167, 139, 250),
    }
    accent = accents.get(p['repo'], (131, 232, 208))
    img, d = base_image(accent)
    d.text((72, 62), '菜鱼博客  ·  开源项目', font=font(26, True), fill=accent)
    # 图标
    icon_path = p.get('icon')
    if icon_path and os.path.exists(icon_path) and icon_path.lower().endswith(('.png', '.webp', '.jpg')):
        icon = Image.open(icon_path).convert('RGBA').resize((132, 132), Image.LANCZOS)
        img.paste(icon, (1012, 52), icon)
    name_font = font(64, True)
    lines = wrap(d, p['name'], name_font, 800)[:2]
    y = 148
    for line in lines:
        d.text((72, y), line, font=name_font, fill=TEXT)
        y += 82
    # 版本 + 平台
    tag = p['releases'][0]['tag'] if p.get('releases') else ''
    badge = f'{tag}  ·  {p.get("language", "")}'
    tw = d.textlength(badge, font=font(26, True))
    d.rounded_rectangle([72, y + 10, 72 + tw + 40, y + 62], radius=26, fill=accent + (40,), outline=accent + (170,), width=2)
    d.text((92, y + 20), badge, font=font(26, True), fill=accent)
    # 描述
    desc = re.split(r'\s*[·|]\s*', p.get('description', ''))[0].strip()
    desc = re.sub(r'^[^：:]+[：:]\s*', '', desc)
    dfont = font(30)
    dy = y + 96
    for line in wrap(d, desc, dfont, 1010)[:3]:
        d.text((72, dy), line, font=dfont, fill=MUTED)
        dy += 44
    d.text((72, 556), f"cykx-ok.github.io/#project-{p['repo']}", font=font(24), fill=MUTED)
    path = f'{OUT}/projects-{p["repo"]}.png'
    img.save(path, optimize=True)
    print('og', path, os.path.getsize(path) // 1024, 'KB')


def main():
    site = json.load(open('content/site.json'))
    for post in site['posts']:
        if not post.get('draft'):
            make_post(post)
    projects = json.load(open('content/projects.json'))['projects']
    for p in projects:
        make_project(p)


if __name__ == '__main__':
    main()