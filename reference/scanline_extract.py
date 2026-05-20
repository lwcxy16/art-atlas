import cv2
import numpy as np

path = r'd:\CC_project\cc-test\art-atlas\reference\ditu.png'
img = cv2.imread(path, cv2.IMREAD_GRAYSCALE)
w, h = img.shape[1], img.shape[0]

_, land = cv2.threshold(img, 240, 255, cv2.THRESH_BINARY_INV)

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

def build_continent_path(land_mask, x0, y0, x1, y1):
    """Build SVG path for a continent from its land mask region.

    Uses scanline approach: for each row, find outermost land pixels.
    Creates a closed polygon by tracing the coastline.
    """
    pts_west = []  # Left/west coast (N->S)
    pts_east = []  # Right/east coast (S->N)

    for y in range(y0, y1):
        land_xs = []
        for x in range(x0, x1):
            if land_mask[y, x]:
                land_xs.append(x)

        if land_xs:
            pts_west.append((land_xs[0], y))
            pts_east.append((land_xs[-1], y))

    if not pts_west:
        return [], []

    # Sort west N->S, east S->N
    pts_west.sort(key=lambda p: p[1])
    pts_east.sort(key=lambda p: p[1], reverse=True)

    return pts_west, pts_east

# Define continent regions (image coordinates)
# Key: code, (x0, y0, x1, y1)
regions = [
    ('NA', 0, 8, 420, 292),
    ('SA', 168, 235, 395, 610),
    ('EU', 423, 8, 635, 218),
    ('AF', 423, 162, 660, 540),
    ('AS', 600, 8, 1185, 437),
    ('AU', 968, 328, 1185, 547),
]

# Islands
island_regions = [
    ('GL', 335, 3, 460, 102),
    ('GB', 455, 48, 515, 105),
    ('IS', 405, 28, 440, 62),
    ('JP', 1055, 90, 1120, 170),
    ('TW', 1020, 195, 1045, 210),
    ('NZ', 1110, 420, 1165, 500),
    ('MG', 615, 295, 648, 342),
    ('LK', 738, 275, 758, 295),
    ('PH', 1025, 212, 1065, 268),
    ('ID', 985, 252, 1075, 322),
    ('CU', 255, 192, 325, 222),
]

def build_all_points(west, east):
    """Combine west and east coasts into a single ordered list."""
    all_pts = list(west) + list(east)
    return all_pts

# Generate output
print("// Generated from reference image ditu.png via scanline extraction")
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

for code, x0, y0, x1, y1 in regions:
    name = continent_names[code]
    west, east = build_continent_path(land, x0, y0, x1, y1)
    all_pts = build_all_points(west, east)

    if len(all_pts) < 4:
        print(f"  // {code}: insufficient data")
        continue

    # Remove row-level noise: filter to unique y values for west/east coasts
    # Take every Nth point to reduce density
    west_step = max(1, len(west) // 60)
    east_step = max(1, len(east) // 60)

    west_sampled = west[::west_step]
    east_sampled = east[::east_step]

    # Ensure endpoints
    if west_sampled[-1] != west[-1]:
        west_sampled.append(west[-1])
    if east_sampled[0] != east[0]:
        east_sampled.insert(0, east[0])

    all_sampled = west_sampled + east_sampled

    # Simplification with various epsilons to find best
    best = None
    for eps in [1.0, 1.5, 2.0, 2.5]:
        simple = simplify(all_sampled, eps)
        svg = [img_to_svg(x, y) for x, y in simple]
        if best is None or (20 <= len(svg) <= 100):
            best = (eps, simple, svg)

    if best is None:
        best = (1.5, simplify(all_sampled, 1.5), [img_to_svg(x,y) for x,y in simplify(all_sampled, 1.5)])

    eps, simple, svg = best

    # Format as JS array
    lines = []
    lines.append("M {:.1f},{:.1f}".format(svg[0][0], svg[0][1]))
    for i in range(1, len(svg)):
        lines.append("L {:.1f},{:.1f}".format(svg[i][0], svg[i][1]))
    lines.append("Z")

    # Split into groups of 6 for readability
    path_lines = []
    for i in range(0, len(lines), 6):
        group = lines[i:i+6]
        line = "      '" + " ".join(group) + "'"
        if i + 6 < len(lines):
            line += ","
        path_lines.append(line)

    print(f"  // {code}: {len(west)}+{len(east)} raw coast pts -> {len(svg)} simplified (eps={eps})")
    print("  {")
    print("    code: '{}',".format(code))
    print("    name: '{}',".format(name))
    print("    path: [")
    for pl in path_lines:
        print(pl)
    print("    ].join(' '),")
    print("  },")

print("];")

# Islands
print("")
print("// Island shapes")
for code, x0, y0, x1, y1 in island_regions:
    west, east = build_continent_path(land, x0, y0, x1, y1)
    all_pts = build_all_points(west, east)

    if len(all_pts) < 6:
        print(f"  // {code}: insufficient data ({len(all_pts)} pts)")
        continue

    simple = simplify(all_pts, 1.0)
    svg = [img_to_svg(x, y) for x, y in simple]

    if len(svg) < 5:
        continue

    lines = []
    lines.append("M {:.1f},{:.1f}".format(svg[0][0], svg[0][1]))
    for i in range(1, len(svg)):
        lines.append("L {:.1f},{:.1f}".format(svg[i][0], svg[i][1]))
    lines.append("Z")

    print(f"  // {code}: {len(svg)} pts")
    # Print as single string for islands (shorter)
    path = " ".join(lines)
    print("  {{ code: '{}', name: '{}', path: '{}' }},".format(code, code, path))
