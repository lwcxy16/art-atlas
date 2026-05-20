import cv2
import numpy as np

path = r'd:\CC_project\cc-test\art-atlas\reference\ditu.png'
img = cv2.imread(path, cv2.IMREAD_GRAYSCALE)
w, h = img.shape[1], img.shape[0]

_, land = cv2.threshold(img, 240, 255, cv2.THRESH_BINARY_INV)

# Create a copy and draw separation cuts
land_cut = land.copy()

# Suez Canal: vertical cut to separate Africa from Asia
# The land bridge is at x=580-619, y=260-294. Cut at x=600
cv2.line(land_cut, (600, 266), (610, 294), 0, 5)

# Panama: horizontal cut to separate NA from SA
# Narrowest at y=261-265, x=240-251
cv2.line(land_cut, (240, 263), (254, 268), 0, 5)

# Urals: vertical cut to separate Europe from Asia
# Narrowest around y=188-194, x=620
cv2.line(land_cut, (618, 138), (625, 198), 0, 4)

# Save cut mask for debugging
cv2.imwrite(r'd:\CC_project\cc-test\art-atlas\reference\land_cut.png', land_cut)

# Now extract contours from each continent region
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
    'EU': (420, 5, 640, 220),
    'AF': (420, 160, 665, 543),
    'AS': (595, 5, 1190, 443),
    'AU': (965, 325, 1190, 553),
}

continent_names = {
    'NA': 'North America', 'SA': 'South America',
    'AF': 'Africa', 'EU': 'Europe',
    'AS': 'Asia', 'AU': 'Australia',
}

print("// Generated from reference image ditu.png via contour extraction with cuts")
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
    name = continent_names[code]
    x0, y0, x1, y1 = regions[code]

    # Create region mask
    region = np.zeros((h, w), dtype=np.uint8)
    region[y0:y1, x0:x1] = land_cut[y0:y1, x0:x1]

    contours, _ = cv2.findContours(region, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)

    if not contours:
        print(f"  // {code}: NO CONTOURS")
        continue

    # Find largest valid contour (centroid in region)
    best = None
    best_area = 0
    for c in contours:
        area = cv2.contourArea(c)
        if area < 200:
            continue
        M = cv2.moments(c)
        if M['m00'] > 0:
            cx = M['m10'] / M['m00']
            cy = M['m01'] / M['m00']
            if x0-5 <= cx <= x1+5 and y0-5 <= cy <= y1+5:
                if area > best_area:
                    best = c
                    best_area = area

    if best is None:
        for c in sorted(contours, key=cv2.contourArea, reverse=True):
            if cv2.contourArea(c) > 200:
                best = c
                break

    if best is None:
        print(f"  // {code}: no valid contour found")
        continue

    # Get points
    pts = best.reshape(-1, 2)
    pts_list = [(int(p[0]), int(p[1])) for p in pts]

    # Clean duplicates
    cleaned = [pts_list[0]]
    for p in pts_list[1:]:
        if p != cleaned[-1]:
            cleaned.append(p)

    if cleaned[0] != cleaned[-1]:
        cleaned.append(cleaned[0])

    area = cv2.contourArea(best)
    print(f"  // {code}: {len(cleaned)} raw pts, area={area:.0f}")

    # Try epsilons, pick one with reasonable point count
    best_result = None
    for eps in [1.0, 1.5, 2.0, 2.5, 3.0, 4.0]:
        simple = simplify(cleaned, eps)
        svg = [img_to_svg(x, y) for x, y in simple]
        if 25 <= len(svg) <= 90:
            best_result = (eps, svg)
            break
        if best_result is None:
            best_result = (eps, svg)

    if best_result is None:
        continue

    eps, svg = best_result

    # Build path string
    lines = []
    lines.append("M {:.1f},{:.1f}".format(svg[0][0], svg[0][1]))
    for i in range(1, len(svg)):
        lines.append("L {:.1f},{:.1f}".format(svg[i][0], svg[i][1]))
    lines.append("Z")

    path_parts = []
    for i in range(0, len(lines), 6):
        group = lines[i:i+6]
        line = "      '" + " ".join(group) + "'"
        if i + 6 < len(lines):
            line += ","
        path_parts.append(line)

    print(f"  //   -> {len(svg)} simplified pts (eps={eps})")
    print("  {")
    print("    code: '{}',".format(code))
    print("    name: '{}',".format(name))
    print("    path: [")
    for pp in path_parts:
        print(pp)
    print("    ].join(' '),")
    print("  },")

print("];")
