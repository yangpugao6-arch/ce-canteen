# -*- coding: utf-8 -*-
"""
生成桌面应用图标 app.ico
设计：校园绿渐变圆角方块 + 白色「食」字（品牌字）
运行：python make_icon.py
"""
import os
from PIL import Image, ImageDraw, ImageFont

SIZE = 512
OUT = 'app.ico'


def load_font(size):
    candidates = [
        r'C:\Windows\Fonts\msyhbd.ttc',   # 微软雅黑 粗体
        r'C:\Windows\Fonts\msyh.ttc',     # 微软雅黑
        r'C:\Windows\Fonts\simhei.ttf',   # 黑体
    ]
    for p in candidates:
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, size)
            except Exception:
                continue
    return None


def main():
    top = (74, 222, 128)     # campus-400
    bottom = (22, 163, 74)   # campus-600

    # 纵向渐变（用 1xN 条带再放大，避免逐像素循环）
    strip = Image.new('RGBA', (1, SIZE))
    for y in range(SIZE):
        t = y / (SIZE - 1)
        c = tuple(int(top[i] * (1 - t) + bottom[i] * t) for i in range(3)) + (255,)
        strip.putpixel((0, y), c)
    bg = strip.resize((SIZE, SIZE))

    # 圆角遮罩
    mask = Image.new('L', (SIZE, SIZE), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, SIZE, SIZE], radius=96, fill=255)

    img = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
    img.paste(bg, (0, 0), mask)

    d = ImageDraw.Draw(img)
    font = load_font(int(SIZE * 0.62))
    if font is None:
        # 字体缺失时退化为一个白色圆盘 + 绿色筷子示意
        r = SIZE // 3
        d.ellipse([SIZE / 2 - r, SIZE / 2 - r, SIZE / 2 + r, SIZE / 2 + r], fill=(255, 255, 255, 255))
    else:
        text = '食'
        bbox = d.textbbox((0, 0), text, font=font)
        w = bbox[2] - bbox[0]
        h = bbox[3] - bbox[1]
        x = (SIZE - w) / 2 - bbox[0]
        y = (SIZE - h) / 2 - bbox[1]
        d.text((x, y), text, font=font, fill=(255, 255, 255, 255))

    # 多尺寸 ICO（Windows 各缩放档位）
    img.save(OUT, format='ICO', sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
    print('已生成', OUT)


if __name__ == '__main__':
    main()
