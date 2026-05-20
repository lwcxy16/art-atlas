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

def extract_continent_contour(land_mask, x0, y0, x1, y1, padding=5):
    """Extract the outer contour of a continent from a region of the land mask."""
    # Expand region slightly for padding
    px0 = max(0, x0 - padding)
    py0 = max(0, y0 - padding)
    px1 = min(w, x1 + padding)
    py1 = min(h, y1 + padding)

    # Create a mask for just this region
    region = np.zeros((h, w), dtype=np.uint8)
    region[py0:py1, px0:px1] = land_mask[py0:py1, px0:px1]

    # Find all contours in this region
    contours, _ = cv2.findContours(region, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)

    if not contours:
        return None

    # Find the largest contour that has its centroid within the region
    best = None
    best_area = 0
    for c in contours:
        area = cv2.contourArea(c)
        if area < 100:
            continue
        M = cv2.moments(c)
        if M['m00'] > 0:
            cx = M['m10'] / M['m00']
            cy = M['m01'] / M['m00']
            # Check if centroid is within the core region (not just padding)
            if x0 <= cx <= x1 and y0 <= cy <= y1 and area > best_area:
                best = c
                best_area = area

    if best is None:
        # Fallback: just take the largest contour
        for c in sorted(contours, key=cv2.contourArea, reverse=True):
            if cv2.contourArea(c) > 100:
                best = c
                break

    return best

# Define continent regions (image coords)
regions = {
    'NA': (0, 8, 420, 292),
    'SA': (168, 232, 395, 612),
    'EU': (423, 8, 635, 218),
    'AF': (423, 162, 660, 540),
    'AS': (600, 8, 1185, 440),
    'AU': (968, 328, 1185, 550),
}

continent_names = {
    'NA': 'North America',
    'SA': 'South America',
    'AF': 'Africa',
    'EU': 'Europe',
    'AS': 'Asia',
    'AU': 'Australia',
}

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
    name = continent_names[code]
    x0, y0, x1, y1 = regions[code]

    contour = extract_continent_contour(land, x0, y0, x1, y1)

    if contour is None:
        print(f"  // {code}: NO CONTOUR FOUND")
        continue

    # Convert to point list
    pts = contour.reshape(-1, 2)
    pts_list = [(int(p[0]), int(p[1])) for p in pts]

    # Remove consecutive duplicates
    cleaned = [pts_list[0]]
    for p in pts_list[1:]:
        if p != cleaned[-1]:
            cleaned.append(p)

    # Close the contour if not already closed
    if cleaned[0] != cleaned[-1]:
        cleaned.append(cleaned[0])

    print(f"  // {code}: {len(cleaned)} raw contour pts, area={cv2.contourArea(contour):.0f}")

    # Try different simplification levels
    best_result = None
    for eps in [1.0, 1.5, 2.0, 2.5, 3.0]:
        simple = simplify(cleaned, eps)
        svg = [img_to_svg(x, y) for x, y in simple]
        if 20 <= len(svg) <= 80:
            best_result = (eps, svg)
            break
        elif best_result is None:
            best_result = (eps, svg)

    if best_result is None:
        print(f"  // {code}: simplification failed")
        continue

    eps, svg = best_result

    # Build path string
    lines = []
    lines.append("M {:.1f},{:.1f}".format(svg[0][0], svg[0][1]))
    for i in range(1, len(svg)):
        lines.append("L {:.1f},{:.1f}".format(svg[i][0], svg[i][1]))
    lines.append("Z")

    # Group into lines of ~6 segments
    path_parts = []
    for i in range(0, len(lines), 6):
        group = lines[i:i+6]
        line = "      '" + " ".join(group) + "'"
        if i + 6 < len(lines):
            line += ","
        path_parts.append(line)

    print(f"  //   simplified to {len(svg)} pts (eps={eps})")
    print("  {")
    print("    code: '{}',".format(code))
    print("    name: '{}',".format(name))
    print("    path: [")
    for pp in path_parts:
        print(pp)
    print("    ].join(' '),")
    print("  },")

print("];")
