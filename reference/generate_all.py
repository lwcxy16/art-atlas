import cv2
import numpy as np

path = r'd:\CC_project\cc-test\art-atlas\reference\ditu.png'
img = cv2.imread(path, cv2.IMREAD_GRAYSCALE)
w, h = img.shape[1], img.shape[0]

_, land = cv2.threshold(img, 240, 255, cv2.THRESH_BINARY_INV)

# Create cut mask
land_cut = land.copy()
# Suez
cv2.line(land_cut, (598, 264), (612, 296), 0, 6)
# Panama
cv2.line(land_cut, (238, 260), (256, 270), 0, 6)
# Urals (Arctic to Caspian)
cv2.line(land_cut, (618, 22), (625, 202), 0, 5)
# Caucasus supplement
cv2.line(land_cut, (605, 172), (618, 178), 0, 3)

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

def clean_artifacts(points):
    """Remove back-and-forth artifacts (A->B->A patterns)."""
    if len(points) < 3:
        return points
    cleaned = [points[0]]
    for i in range(1, len(points) - 1):
        prev = cleaned[-1]
        curr = points[i]
        nxt = points[i+1]
        # If prev == nxt, this is a back-and-forth, skip curr
        if prev == nxt:
            continue
        cleaned.append(curr)
    cleaned.append(points[-1])
    return cleaned

def extract_contour(mask, x0, y0, x1, y1, min_area=200):
    region = np.zeros((h, w), dtype=np.uint8)
    region[y0:y1, x0:x1] = mask[y0:y1, x0:x1]
    contours, _ = cv2.findContours(region, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    if not contours:
        return None
    best = None
    best_area = 0
    for c in contours:
        area = cv2.contourArea(c)
        if area < min_area:
            continue
        M = cv2.moments(c)
        if M['m00'] > 0:
            cx = M['m10'] / M['m00']
            cy = M['m01'] / M['m00']
            if x0-5 <= cx <= x1+5 and y0-5 <= cy <= y1+5 and area > best_area:
                best = c
                best_area = area
    if best is None:
        for c in sorted(contours, key=cv2.contourArea, reverse=True):
            if cv2.contourArea(c) > min_area:
                return c
    return best

def process_contour(c, eps):
    pts = c.reshape(-1, 2)
    pts_list = [(int(p[0]), int(p[1])) for p in pts]
    cleaned = [pts_list[0]]
    for p in pts_list[1:]:
        if p != cleaned[-1]:
            cleaned.append(p)
    if cleaned[0] != cleaned[-1]:
        cleaned.append(cleaned[0])
    simple = simplify(cleaned, eps)
    svg = [img_to_svg(x, y) for x, y in simple]
    svg = clean_artifacts(svg)
    return svg

def format_path(svg_points):
    lines = []
    lines.append("M {:.1f},{:.1f}".format(svg_points[0][0], svg_points[0][1]))
    for i in range(1, len(svg_points)):
        lines.append("L {:.1f},{:.1f}".format(svg_points[i][0], svg_points[i][1]))
    lines.append("Z")
    return lines

# Continent extraction
regions = {
    'NA': (0, 5, 430, 295, 'North America', 2.5),
    'SA': (165, 230, 398, 615, 'South America', 2.0),
    'AF': (415, 155, 668, 545, 'Africa', 1.5),
    'EU': (415, 5, 625, 222, 'Europe', 1.0),
    'AS': (625, 5, 1190, 445, 'Asia', 3.0),
    'AU': (965, 325, 1190, 555, 'Australia', 1.5),
}

# Island extraction
island_regions = {
    'GL': (335, 3, 462, 103, 'Greenland', 1.5),
    'GB': (455, 48, 515, 105, 'United Kingdom & Ireland', 0.8),
    'IS': (405, 28, 442, 63, 'Iceland', 0.8),
    'JP': (1055, 90, 1120, 170, 'Japan', 1.0),
    'KR': (1045, 128, 1080, 160, 'Korea', 0.5),
    'TW': (1020, 193, 1048, 212, 'Taiwan', 0.5),
    'NZ': (1110, 418, 1168, 502, 'New Zealand', 1.0),
    'MG': (615, 293, 650, 344, 'Madagascar', 0.8),
    'LK': (735, 274, 760, 297, 'Sri Lanka', 0.5),
    'PH': (1023, 210, 1068, 270, 'Philippines', 0.8),
    'ID': (983, 250, 1078, 324, 'Indonesia & PNG', 1.5),
    'CU': (253, 190, 328, 224, 'Caribbean Islands', 0.8),
}

output = []

# Process continents
for code in ['NA', 'SA', 'AF', 'EU', 'AS', 'AU']:
    x0, y0, x1, y1, name, eps = regions[code]
    c = extract_contour(land_cut, x0, y0, x1, y1)
    if c is None:
        continue
    area = cv2.contourArea(c)
    svg = process_contour(c, eps)
    print(f"  {{ code: '{code}', name: '{name}', {len(svg)} pts, area={area:.0f} }}")
    output.append((code, name, svg))

# Process islands
for code in ['GL', 'GB', 'IS', 'JP', 'KR', 'TW', 'NZ', 'MG', 'LK', 'PH', 'ID', 'CU']:
    x0, y0, x1, y1, name, eps = island_regions[code]
    c = extract_contour(land, x0, y0, x1, y1, min_area=50)
    if c is None:
        print(f"  // {code}: no contour")
        continue
    area = cv2.contourArea(c)
    svg = process_contour(c, eps)
    if len(svg) < 4:
        continue
    print(f"  {{ code: '{code}', name: '{name}', {len(svg)} pts, area={area:.0f} }}")
    output.append((code, name, svg))

# Generate TypeScript
print("")
print("=" * 60)
print("FINAL TYPESCRIPT OUTPUT")
print("=" * 60)
print("")
print("export interface MapShape {")
print("  code: string;")
print("  name: string;")
print("  path: string;")
print("}")
print("")
print("export const CONTINENT_SHAPES: MapShape[] = [")

for code, name, svg in output:
    lines = format_path(svg)
    max_per_line = 6
    path_parts = []
    for i in range(0, len(lines), max_per_line):
        group = lines[i:i+max_per_line]
        line = "      '" + " ".join(group) + "'"
        if i + max_per_line < len(lines):
            line += ","
        path_parts.append(line)

    print("  {")
    print("    code: '{}',".format(code))
    print("    name: '{}',".format(name))
    print("    path: [")
    for pp in path_parts:
        print(pp)
    print("    ].join(' '),")
    print("  },")

print("];")
