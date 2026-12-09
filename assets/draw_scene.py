"""Draw the original winter alley pixel-art background. Python standard library only."""
import random
import struct
import zlib
from pathlib import Path

W, H, SCALE = 192, 144, 4
rng = random.Random(41)
pixels = [[(0, 0, 0)] * W for _ in range(H)]


def rect(x, y, width, height, color):
    rgb = tuple(bytes.fromhex(color))
    left, right = max(0, x), min(W, x + width)
    if right > left:
        for j in range(max(0, y), min(H, y + height)):
            pixels[j][left:right] = [rgb] * (right - left)


def poly(points, color):
    for y in range(max(0, min(p[1] for p in points)), min(H, max(p[1] for p in points))):
        cuts = []
        for (x1, y1), (x2, y2) in zip(points, points[1:] + points[:1]):
            if min(y1, y2) <= y < max(y1, y2):
                cuts.append(round(x1 + (y - y1) * (x2 - x1) / (y2 - y1)))
        cuts.sort()
        for left, right in zip(cuts[::2], cuts[1::2]):
            rect(left, y, right - left, 1, color)


rect(0, 0, W, H, '181b39')
rect(0, 27, W, 70, '292d51')
rect(145, 9, 17, 17, '394260')
rect(148, 7, 11, 21, 'b4b7dc')
rect(145, 11, 17, 13, 'd9d5ed')
rect(151, 12, 10, 10, 'e7e3eb')

# Layered shops and snow-covered roofs.
for x, y, width, height in [(0, 23, 24, 76), (19, 41, 21, 58), (108, 42, 25, 53),
                             (129, 31, 20, 59), (148, 45, 15, 42), (163, 32, 30, 57),
                             (177, 18, 17, 65)]:
    rect(x, y, width, height, rng.choice(['333454', '242940', '3b365f']))
    rect(x - 1, y, width + 2, 2, 'a1a4d0')
    rect(x + 2, y + 2, width - 3, 2, '555784')
    for wx in range(x + 4, x + width - 3, 6):
        for wy in range(y + 8, y + height - 7, 10):
            rect(wx, wy, 3, 5, rng.choice(['77718b', '4b4b74', 'fbd19a', 'b06b63', '252943']))
            rect(wx, wy + 3, 3, 1, '3b394e')

poly([(143, 81), (181, 79), (192, 91), (192, 144), (0, 144), (0, 117)], '8286b4')
poly([(149, 87), (168, 86), (192, 113), (192, 144), (101, 144)], '656c9c')
poly([(151, 88), (161, 88), (181, 144), (125, 144)], 'a0a0cd')
for _ in range(90):
    x, y = rng.randrange(W), rng.randrange(91, H)
    rect(x, y, rng.randrange(2, 10), 1, rng.choice(['a5acd1', 'bdc2e1', '7a7ca8']))
rect(151, 47, 2, 58, '3c314a')
rect(143, 45, 12, 2, '3c314a')
rect(142, 46, 6, 7, 'b97759')
rect(143, 47, 4, 5, 'ffe1a2')

# Warm stall exterior, tarpaulin and lamps.
poly([(9, 52), (111, 46), (139, 68), (137, 119), (8, 127)], '402437')
poly([(13, 66), (104, 61), (132, 70), (131, 108), (13, 116)], 'a74f40')
poly([(16, 68), (101, 63), (114, 70), (111, 107), (16, 115)], 'd8814e')
for x in range(19, 111, 13):
    poly([(x, 68), (x + 3, 68), (x + 7, 112), (x + 3, 113)], 'b65a43')
poly([(0, 58), (22, 43), (94, 34), (121, 42), (145, 64), (135, 73), (103, 63), (1, 84)], '53283e')
poly([(0, 58), (22, 42), (94, 35), (120, 43), (143, 65), (133, 67), (104, 57), (0, 77)], 'ad4941')
poly([(0, 69), (33, 53), (103, 42), (117, 47), (103, 58), (0, 77)], 'cb5944')
poly([(1, 57), (22, 42), (94, 33), (121, 41), (130, 52), (115, 46), (105, 48),
      (84, 42), (52, 51), (38, 50), (24, 55), (15, 53), (0, 63)], '8589b9')
poly([(0, 57), (21, 41), (93, 33), (121, 41), (125, 46), (93, 39), (60, 47), (34, 47), (0, 60)], 'e5ddf0')
poly([(2, 76), (103, 56), (139, 67), (134, 71), (103, 62), (2, 81)], 'ed9252')
rect(9, 76, 4, 50, '583141')
rect(12, 78, 2, 37, 'f5a55e')
rect(125, 68, 5, 49, '563143')
rect(126, 70, 1, 42, 'ea9355')

for x, y in [(21, 87), (38, 82), (101, 72), (116, 76)]:
    rect(x, y - 5, 2, 6, '633746')
    rect(x - 3, y, 8, 7, 'e8954d')
    rect(x - 2, y + 1, 6, 5, 'ffc26d')
    rect(x - 1, y + 1, 4, 4, 'fff1a2')

# Vendor and waiting customers.
def person(x, y, jacket, hat, scarf, flip=False):
    poly([(x + 3, y + 15), (x + 15, y + 15), (x + 20, y + 29),
          (x + 17, y + 35), (x, y + 35), (x - 1, y + 28)], '33213d')
    poly([(x + 3, y + 17), (x + 14, y + 17), (x + 18, y + 29),
          (x + 16, y + 33), (x + 1, y + 33)], jacket)
    rect(x + 3, y + 31, 4, 8, '37283f')
    rect(x + 12, y + 31, 4, 8, '37283f')
    rect(x + 2, y + 38, 6, 3, '261f38')
    rect(x + 12, y + 38, 6, 3, '261f38')
    rect(x + 3, y + 2, 13, 14, '42283d')
    rect(x + (4 if flip else 6), y + 7, 10, 8, 'f5b18c')
    rect(x + (5 if flip else 10), y + 9, 2, 2, '50313d')
    rect(x + (4 if flip else 11), y + 12, 3, 1, 'e17e78')
    rect(x + 2, y + 4, 15, 4, hat)
    rect(x + 4, y + 1, 11, 5, hat)
    rect(x + 7, y - 1, 5, 3, hat)
    rect(x + 2, y + 16, 14, 4, scarf)
    rect(x + (4 if flip else 13), y + 20, 4, 7, scarf)


person(174, 57, '585684', 'ad97ae', '6f67a6', True)
person(156, 66, '464b76', '8277a1', 'e4b49b', True)
person(140, 79, 'a84b61', 'eccaad', 'f0c7a8', True)
person(58, 72, '57394a', 'f1bea1', 'da8653')
rect(63, 94, 10, 13, 'c77a50')
poly([(71, 94), (78, 98), (85, 103), (80, 106), (71, 102)], '53394b')
rect(80, 102, 5, 3, 'ffc095')

# Counter and iron molds.
poly([(10, 107), (112, 102), (132, 110), (130, 124), (10, 132)], '5b3444')
poly([(9, 108), (112, 101), (135, 110), (121, 116), (8, 120)], 'ba704f')
poly([(10, 108), (112, 102), (134, 110), (120, 112), (9, 117)], 'e99d63')
poly([(32, 103), (84, 100), (98, 108), (41, 113)], '382b37')
poly([(35, 103), (84, 101), (94, 107), (42, 111)], '514047')
for x, y in [(42, 106), (55, 105), (68, 104), (81, 104)]:
    poly([(x, y), (x + 3, y - 2), (x + 8, y - 2), (x + 10, y),
          (x + 13, y - 2), (x + 13, y + 2), (x + 10, y + 1), (x + 7, y + 3),
          (x + 2, y + 3)], 'efaa54')
    rect(x + 2, y, 1, 1, '5c3739')
    rect(x + 4, y - 1, 4, 1, 'ffe098')
rect(16, 104, 10, 10, '793c40')
rect(17, 103, 8, 9, 'f1a455')
rect(19, 104, 5, 6, 'ffe58d')
rect(16, 102, 10, 2, '593142')
for x, y in [(45, 100), (48, 96), (51, 92), (85, 99), (87, 95), (89, 92)]:
    rect(x, y, 3, 1, 'e3bd9a')
    rect(x + 1, y - 1, 1, 3, 'c99c8c')

for _ in range(100):
    x, y = rng.randrange(W), rng.randrange(H)
    rect(x, y, 2 if rng.randrange(5) == 0 else 1, 1, rng.choice(['d3d8f0', '979bc8', '888ab9']))

data = bytearray()
for row in pixels:
    stripe = b'\0' + b''.join(bytes(rgb) * SCALE for rgb in row)
    data.extend(stripe * SCALE)


def chunk(kind, body):
    return struct.pack('>I', len(body)) + kind + body + struct.pack('>I', zlib.crc32(kind + body))


header = struct.pack('>IIBBBBB', W * SCALE, H * SCALE, 8, 2, 0, 0, 0)
Path(__file__).with_name('winter-alley.png').write_bytes(
    b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', header) + chunk(b'IDAT', zlib.compress(data)) + chunk(b'IEND', b'')
)
