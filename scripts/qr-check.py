#!/usr/bin/env python3
"""Check that every designer QR in docs/cards/qr/ and docs/cards/voice/ still scans.

Two independent readers decode each design under conditions a phone meets:
small on screen, blur, heavy JPEG, tilt, rotation and dim light. A read only
counts if it returns exactly the link in docs/cards/qr/links.json.

  ZX  zxing-cpp (the ZXing engine many Android scanners use)
  WC  OpenCV's WeChat QR reader

This is a stand-in for real phones, not a replacement: before printing, scan
the printed proof with an iPhone camera and an Android camera.

Setup (once):  pip install zxing-cpp opencv-contrib-python-headless pillow numpy
Run:           python3 scripts/qr-check.py      (exit 1 if any core check fails)
"""
import json
import sys
from pathlib import Path

import cv2
import numpy as np
import zxingcpp
from PIL import Image, ImageEnhance, ImageFilter

CARDS = Path(__file__).resolve().parent.parent / 'docs' / 'cards'
# Each folder has a links.json: design, url and the PNG to read ("file").
DIRS = [CARDS / 'qr', CARDS / 'voice']
WECHAT = cv2.wechat_qrcode_WeChatQRCode()


def width(im, w):
    return im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)


def jpeg(im, q):
    from io import BytesIO
    b = BytesIO()
    im.save(b, 'JPEG', quality=q)
    return Image.open(BytesIO(b.getvalue())).convert('RGB')


def tilt(im, k=0.18):
    w, h = im.size
    src = np.float32([[0, 0], [w, 0], [w, h], [0, h]])
    dst = np.float32([[w * k, h * k * 0.4], [w * (1 - k), 0], [w, h], [0, h * (1 - k * 0.4)]])
    m = cv2.getPerspectiveTransform(src, dst)
    out = cv2.warpPerspective(np.array(im), m, (w, h), borderValue=(255, 255, 255))
    return Image.fromarray(out)


def dim(im):
    g = ImageEnhance.Contrast(im.convert('L')).enhance(0.55)
    return ImageEnhance.Brightness(g).enhance(0.7).convert('RGB')


# name: (transform, core). Core checks must pass with both readers.
CONDITIONS = {
    'full 2160px': (lambda im: im, True),
    '1080px': (lambda im: width(im, 1080), True),
    '540px': (lambda im: width(im, 540), True),
    '360px': (lambda im: width(im, 360), False),
    '270px': (lambda im: width(im, 270), False),
    'blur': (lambda im: width(im, 1080).filter(ImageFilter.GaussianBlur(3)), True),
    'jpeg q30': (lambda im: jpeg(width(im, 720), 30), True),
    'tilt': (lambda im: tilt(width(im, 1080)), True),
    'rotate 15°': (lambda im: width(im, 1080).rotate(15, expand=True, fillcolor='white'), True),
    'dim light': (lambda im: dim(width(im, 1080)), True),
}


def read_zx(im):
    return {r.text for r in zxingcpp.read_barcodes(np.array(im), formats=zxingcpp.BarcodeFormat.QRCode)}


def read_wc(im):
    texts, _ = WECHAT.detectAndDecode(cv2.cvtColor(np.array(im), cv2.COLOR_RGB2BGR))
    return set(texts)


def main():
    links = [dict(d, dir=p) for p in DIRS if (p / 'links.json').exists()
             for d in json.loads((p / 'links.json').read_text())]
    names = list(CONDITIONS)
    print(f"{'file':24}" + ''.join(f'{c:>13}' for c in names))
    failed = []
    for d in links:
        f = d.get('file', f"{d['design']}.png")
        im = Image.open(d['dir'] / f).convert('RGB')
        label = Path(f).stem if d['dir'].name == 'qr' else f"{d['dir'].name}/{Path(f).stem}"
        row = f"{label[:24]:24}"
        for c in names:
            fn, core = CONDITIONS[c]
            t = fn(im)
            zx, wc = d['url'] in read_zx(t), d['url'] in read_wc(t)
            row += f"{('ZX' if zx else '--') + ' ' + ('WC' if wc else '--'):>13}"
            if core and not (zx and wc):
                failed.append(f"{label} / {c}")
        print(row)
    print()
    if failed:
        print('FAILED core checks:', ', '.join(failed))
        sys.exit(1)
    print('All core checks passed with both readers (360px and 270px are extra stress tests).')


if __name__ == '__main__':
    main()
