import cv2
import numpy as np

path = r'd:\CC_project\cc-test\art-atlas\reference\ditu.png'
img = cv2.imread(path, cv2.IMREAD_GRAYSCALE)
w, h = img.shape[1], img.shape[0]

_, land = cv2.threshold(img, 240, 255, cv2.THRESH_BINARY_INV)

# Create cut mask with separation lines
land_cut = land.copy()

# Suez Canal: separate Africa from Asia
# Land bridge at y=260-294, x=580-619. Cut diagonally across
cv2.line(land_cut, (598, 264), (612, 296), 0, 6)

# Panama: separate NA from SA
# Narrowest connection around y=261-265, x=240-254
cv2.line(land_cut, (238, 260), (256, 270), 0, 6)

# Urals: extend from Arctic Ocean to Caspian Sea area
# Cut along x~620 from y~25 (Arctic) to y~200 (Caspian)
cv2.line(land_cut, (618, 22), (625, 202), 0, 5)

# Additional cut: Black Sea to Caspian (Caucasus mountains)
# This helps separate European Russia from the Middle East
cv2.line(land_cut, (605, 172), (618, 178), 0, 3)

cv2.imwrite(r'd:\CC_project\cc-test\art-atlas\reference\land_cut2.png', land_cut)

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

regions = {
    'NA': (0, 5, 430, 295),
    'SA': (165, 230, 398, 615),
    'EU': (415, 5, 625, 222),
    'AF': (415, 155, 668, 545),
    'AS': (625, 5, 1190, 445),
    'AU': (965, 325, 1190, 555),
}

continent_names = {
    'NA': 'North America', 'SA': 'South America',
    'AF': 'Africa', 'EU': 'Europe',
    'AS': 'Asia', 'AU': 'Australia',
}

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

# Extract all continents
shapes = {}
for code in ['NA', 'SA', 'AF', 'EU', 'AS', 'AU']:
    name = continent_names[code]
    x0, y0, x1, y1 = regions[code]

    c = extract_contour(land_cut, x0, y0, x1, y1)
    if c is None:
        print(f"// {code}: NO CONTOUR")
        continue

    pts = c.reshape(-1, 2)
    pts_list = [(int(p[0]), int(p[1])) for p in pts]

    cleaned = [pts_list[0]]
    for p in pts_list[1:]:
        if p != cleaned[-1]:
            cleaned.append(p)

    if cleaned[0] != cleaned[-1]:
        cleaned.append(cleaned[0])

    area = cv2.contourArea(c)
    print(f"// {code}: {len(cleaned)} raw pts, area={area:.0f}")

    # Pick appropriate epsilon based on area
    if area > 100000:
        target_eps = 2.5
    elif area > 30000:
        target_eps = 2.0
    elif area > 5000:
        target_eps = 1.5
    else:
        target_eps = 1.0

    best_result = None
    for eps in [1.0, 1.5, 2.0, 2.5, 3.0, 4.0]:
        simple = simplify(cleaned, eps)
        svg = [img_to_svg(x, y) for x, y in simple]
        n = len(svg)
        if 20 <= n <= 100:
            best_result = (eps, svg)
            break
        if best_result is None or abs(n - 60) < abs(len(best_result[1]) - 60):
            best_result = (eps, svg)

    if best_result is None:
        continue

    eps, svg = best_result
    shapes[code] = (name, svg, eps)

    lines = []
    lines.append("M {:.1f},{:.1f}".format(svg[0][0], svg[0][1]))
    for i in range(1, len(svg)):
        lines.append("L {:.1f},{:.1f}".format(svg[i][0], svg[i][1]))
    lines.append("Z")

    print(f"//   -> {len(svg)} pts (eps={eps})")

# Generate TypeScript output
print("")
print("// Generated from reference image ditu.png")
print("// Projection: equirectangular, 1000x500 viewBox")
print("")
print("export interface MapShape {")
print("  code: string;")
print("  name: string;")
print("  path: string;")
print("}")
print("")
print("export const CONTINENT_SHAPES: MapShape[] = [")

for code in ['NA', 'SA', 'AF', 'EU', 'AS', 'AU']:
    if code not in shapes:
        continue
    name, svg, eps = shapes[code]

    lines = []
    lines.append("M {:.1f},{:.1f}".format(svg[0][0], svg[0][1]))
    for i in range(1, len(svg)):
        lines.append("L {:.1f},{:.1f}".format(svg[i][0], svg[i][1]))
    lines.append("Z")

    path_parts = []
    max_per_line = 6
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
