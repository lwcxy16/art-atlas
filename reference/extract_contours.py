import cv2
import numpy as np
import json

path = r'd:\CC_project\cc-test\art-atlas\reference\ditu.png'
img = cv2.imread(path, cv2.IMREAD_GRAYSCALE)
w, h = img.shape[1], img.shape[0]

# Land mask and contours
_, land = cv2.threshold(img, 240, 255, cv2.THRESH_BINARY_INV)
contours, _ = cv2.findContours(land, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)

# Get mega-contours
americas_contour = None
eurasia_contour = None
for c in contours:
    area = cv2.contourArea(c)
    if area > 50000:
        M = cv2.moments(c)
        cx = M['m10'] / M['m00']
        if cx < 500:
            americas_contour = c
        else:
            eurasia_contour = c

def classify_point(x, y):
    if x < 430:
        return 'NA' if y < 292 else 'SA'
    elif x < 635:
        if y < 200: return 'EU'
        elif y < 440: return 'AF'
        else: return None
    else:
        if y < 430: return 'AS'
        elif y > 460: return 'AU'
        else: return None

def split_contour(contour):
    pts = contour.reshape(-1, 2)
    segments = {}
    current_region = None
    current_segment = []

    for x, y in pts:
        region = classify_point(x, y)
        if region != current_region:
            if current_segment and current_region and len(current_segment) > 50:
                segments.setdefault(current_region, []).append(current_segment)
            current_region = region
            current_segment = [(int(x), int(y))] if region else []
        elif region:
            current_segment.append((int(x), int(y)))

    if current_segment and current_region and len(current_segment) > 50:
        segments.setdefault(current_region, []).append(current_segment)

    return segments

def get_island_contours():
    islands = {}
    for c in contours:
        area = cv2.contourArea(c)
        if area < 50 or area > 50000:
            continue
        pts = c.reshape(-1, 2)
        xs = [p[0] for p in pts]
        ys = [p[1] for p in pts]
        cx = sum(xs) / len(xs)
        cy = sum(ys) / len(ys)

        name = None
        if 338 < cx < 457 and 3 < cy < 102 and area > 500:
            name = 'GL'
        elif 460 < cx < 510 and 50 < cy < 105 and 50 < area < 500:
            name = 'GB'
        elif 410 < cx < 435 and 30 < cy < 60 and area > 100:
            name = 'IS'
        elif 1070 < cx < 1110 and 90 < cy < 170:
            name = 'JP'
        elif 1020 < cx < 1040 and 195 < cy < 210:
            name = 'TW'
        elif 1110 < cx < 1160 and 420 < cy < 500:
            name = 'NZ'
        elif 620 < cx < 645 and 300 < cy < 340:
            name = 'MG'
        elif 740 < cx < 755 and 280 < cy < 295:
            name = 'LK'
        elif 1030 < cx < 1060 and 215 < cy < 265:
            name = 'PH'
        elif 990 < cx < 1070 and 255 < cy < 320 and area > 200:
            name = 'ID'
        elif 260 < cx < 320 and 195 < cy < 220:
            name = 'CU'

        if name:
            pts_list = [(int(p[0]), int(p[1])) for p in pts]
            if name not in islands:
                islands[name] = pts_list
            else:
                islands[name].extend(pts_list)

    return islands

# Process all segments
all_segments = {}
for name, segs in split_contour(americas_contour).items():
    all_segments.setdefault(name, []).extend(segs)
for name, segs in split_contour(eurasia_contour).items():
    all_segments.setdefault(name, []).extend(segs)

def merge_segments(segments):
    if not segments:
        return []
    if len(segments) == 1:
        return segments[0]

    result = list(segments[0])
    used = {0}

    while len(used) < len(segments):
        best_idx = None
        best_dist = float('inf')
        best_reverse = False

        ex, ey = result[-1]
        for i, seg in enumerate(segments):
            if i in used:
                continue
            d1 = (ex - seg[0][0])**2 + (ey - seg[0][1])**2
            d2 = (ex - seg[-1][0])**2 + (ey - seg[-1][1])**2

            if d1 < best_dist:
                best_dist = d1
                best_idx = i
                best_reverse = False
            if d2 < best_dist:
                best_dist = d2
                best_idx = i
                best_reverse = True

        if best_idx is None or best_dist > 500:
            break

        seg = segments[best_idx]
        if best_reverse:
            result.extend(reversed(seg))
        else:
            result.extend(seg)
        used.add(best_idx)

    cleaned = [result[0]]
    for p in result[1:]:
        if p != cleaned[-1]:
            cleaned.append(p)

    return cleaned

def img_to_svg(ix, iy):
    x = ix * 1000 / w
    y = iy * 500 / h
    return (round(x, 1), round(y, 1))

def simplify(points, epsilon):
    if len(points) < 3:
        return points[:]
    dmax = 0
    index = 0
    end = len(points) - 1
    dx = points[end][0] - points[0][0]
    dy = points[end][1] - points[0][1]
    norm = (dx*dx + dy*dy) ** 0.5

    for i in range(1, end):
        if norm == 0:
            d = ((points[i][0]-points[0][0])**2 + (points[i][1]-points[0][1])**2) ** 0.5
        else:
            d = abs(dx*(points[0][1]-points[i][1]) - dy*(points[0][0]-points[i][0])) / norm
        if d > dmax:
            index = i
            dmax = d

    if dmax >= epsilon:
        left = simplify(points[:index+1], epsilon)
        right = simplify(points[index:], epsilon)
        return left[:-1] + right
    else:
        return [points[0], points[-1]]

def format_path_lines(points):
    if not points:
        return []
    lines = []
    lines.append("M {:.1f},{:.1f}".format(points[0][0], points[0][1]))
    for i in range(1, len(points)):
        lines.append("L {:.1f},{:.1f}".format(points[i][0], points[i][1]))
    lines.append("Z")
    return lines

# Generate output
print("// Generated from reference image ditu.png")
print("// Projection: equirectangular, x = ((lng+180)/360)*1000, y = ((90-lat)/180)*500")
print("")
print("export interface MapShape {")
print("  code: string;")
print("  name: string;")
print("  path: string;")
print("}")
print("")
print("export const CONTINENT_SHAPES: MapShape[] = [")

continent_names = {
    'NA': 'North America',
    'SA': 'South America',
    'AF': 'Africa',
    'EU': 'Europe',
    'AS': 'Asia',
    'AU': 'Australia',
}

for code in ['NA', 'SA', 'AF', 'EU', 'AS', 'AU']:
    name = continent_names[code]
    segs = all_segments.get(code, [])
    if not segs:
        continue

    merged = merge_segments(segs)
    if merged and merged[0] != merged[-1]:
        merged.append(merged[0])

    simple = simplify(merged, 1.5)
    svg = [img_to_svg(x, y) for x, y in simple]
    path_lines = format_path_lines(svg)

    print("  {")
    print("    code: '{}',".format(code))
    print("    name: '{}',".format(name))
    print("    path: [")
    # Group lines into arrays of 6
    for i in range(0, len(path_lines), 6):
        group = path_lines[i:i+6]
        line = "      '" + " ".join(group) + "'"
        if i + 6 < len(path_lines):
            line += ","
        print(line)
    print("    ].join(' '),")
    print("  },")

print("];")

# Islands
print("")
print("// Island shapes extracted from reference")
print("export const ISLAND_SHAPES: MapShape[] = [")

island_names = {
    'GL': 'Greenland',
    'GB': 'United Kingdom & Ireland',
    'JP': 'Japan',
    'TW': 'Taiwan',
    'NZ': 'New Zealand',
    'MG': 'Madagascar',
    'IS': 'Iceland',
    'LK': 'Sri Lanka',
    'PH': 'Philippines',
    'ID': 'Indonesia & PNG',
    'CU': 'Caribbean Islands',
}

islands = get_island_contours()

for code in ['GL', 'GB', 'JP', 'TW', 'NZ', 'MG', 'IS', 'LK', 'PH', 'ID', 'CU']:
    name = island_names.get(code, code)
    pts = islands.get(code, [])
    if not pts:
        continue

    unique = [pts[0]]
    for p in pts[1:]:
        if p != unique[-1]:
            unique.append(p)

    if unique and unique[0] != unique[-1]:
        unique.append(unique[0])

    simple = simplify(unique, 1.0)
    svg = [img_to_svg(x, y) for x, y in simple]
    path_lines = format_path_lines(svg)

    print("  {")
    print("    code: '{}',".format(code))
    print("    name: '{}',".format(name))
    print("    path: [")
    for i in range(0, len(path_lines), 6):
        group = path_lines[i:i+6]
        line = "      '" + " ".join(group) + "'"
        if i + 6 < len(path_lines):
            line += ","
        print(line)
    print("    ].join(' '),")
    print("  },")

print("];")
