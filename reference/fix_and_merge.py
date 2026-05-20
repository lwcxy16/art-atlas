import cv2
import numpy as np

path = r'd:\CC_project\cc-test\art-atlas\reference\ditu.png'
img = cv2.imread(path, cv2.IMREAD_GRAYSCALE)
w, h = img.shape[1], img.shape[0]
_, land = cv2.threshold(img, 240, 255, cv2.THRESH_BINARY_INV)

def img_to_svg(ix, iy):
    return (round(ix * 1000 / w, 1), round(iy * 500 / h, 1))

def simplify(points, epsilon):
    if len(points) < 3:
        return points[:]
    dmax = 0; index = 0; end = len(points) - 1
    dx = points[end][0] - points[0][0]
    dy = points[end][1] - points[0][1]
    norm = (dx*dx + dy*dy) ** 0.5
    for i in range(1, end):
        if norm == 0:
            d = ((points[i][0]-points[0][0])**2 + (points[i][1]-points[0][1])**2) ** 0.5
        else:
            d = abs(dx*(points[0][1]-points[i][1]) - dy*(points[0][0]-points[i][0])) / norm
        if d > dmax: index = i; dmax = d
    if dmax >= epsilon:
        left = simplify(points[:index+1], epsilon)
        right = simplify(points[index:], epsilon)
        return left[:-1] + right
    return [points[0], points[-1]]

def clean_artifacts(points):
    if len(points) < 3: return points
    cleaned = [points[0]]
    for i in range(1, len(points)-1):
        if cleaned[-1] == points[i+1]: continue
        cleaned.append(points[i])
    cleaned.append(points[-1])
    return cleaned

def contour_to_svg(c, eps):
    pts = c.reshape(-1, 2)
    pts_list = [(int(p[0]), int(p[1])) for p in pts]
    cleaned = [pts_list[0]]
    for p in pts_list[1:]:
        if p != cleaned[-1]: cleaned.append(p)
    if cleaned and cleaned[0] != cleaned[-1]:
        cleaned.append(cleaned[0])
    simple = simplify(cleaned, eps)
    svg = [img_to_svg(x, y) for x, y in simple]
    return clean_artifacts(svg)

def extract_best(mask, x0, y0, x1, y1, min_area=200):
    region = np.zeros((h, w), dtype=np.uint8)
    region[y0:y1, x0:x1] = mask[y0:y1, x0:x1]
    contours, _ = cv2.findContours(region, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    if not contours: return None
    best = None; best_area = 0
    for c in contours:
        area = cv2.contourArea(c)
        if area < min_area: continue
        M = cv2.moments(c)
        if M['m00'] > 0:
            cx = M['m10']/M['m00']; cy = M['m01']/M['m00']
            if x0-10 <= cx <= x1+10 and y0-10 <= cy <= y1+10 and area > best_area:
                best = c; best_area = area
    if best is None:
        for c in sorted(contours, key=cv2.contourArea, reverse=True):
            if cv2.contourArea(c) > min_area: return c
    return best

# Build cut mask
land_cut = land.copy()
cv2.line(land_cut, (598, 264), (612, 296), 0, 6)  # Suez
cv2.line(land_cut, (238, 260), (256, 270), 0, 6)  # Panama
cv2.line(land_cut, (618, 22), (625, 202), 0, 5)   # Urals

shapes = {}

# ---- Continents from CUT mask ----
configs = [
    ('NA', 0, 5, 430, 295, 2.5, land_cut),
    ('SA', 165, 230, 398, 615, 2.0, land_cut),
    ('AF', 415, 155, 668, 545, 1.5, land_cut),
    ('AS', 625, 5, 1190, 445, 3.0, land_cut),
    ('AU', 965, 325, 1190, 555, 1.5, land_cut),
    # EU: use larger region, uncut mask so we get full Mediterranean
    ('EU', 410, 5, 630, 225, 1.5, land),
]

for code, x0, y0, x1, y1, eps, mask in configs:
    c = extract_best(mask, x0, y0, x1, y1)
    if c is None:
        print(f"// {code}: FAILED")
        continue
    svg = contour_to_svg(c, eps)
    area = cv2.contourArea(c)
    print(f"  {code}: {len(svg)} pts, area={area:.0f}")
    shapes[code] = svg

# ---- Islands from UNCUT mask ----
island_cfgs = [
    ('GL', 335, 3, 462, 103, 1.5, 100),
    ('GB', 455, 48, 515, 105, 1.0, 50),
    ('IS', 405, 28, 442, 63, 0.8, 50),
    ('JP', 1058, 90, 1118, 170, 1.0, 50),
    ('KR', 1045, 128, 1080, 162, 0.8, 50),
    ('TW', 1020, 193, 1048, 212, 0.8, 30),
    ('NZ', 1110, 418, 1168, 502, 1.0, 100),
    ('MG', 613, 293, 650, 344, 0.8, 50),
    ('LK', 735, 274, 760, 297, 0.5, 30),
    ('PH', 1023, 210, 1068, 270, 0.8, 50),
    ('ID', 983, 250, 1078, 324, 1.0, 100),
    ('CU', 253, 190, 328, 224, 0.8, 30),
]

for code, x0, y0, x1, y1, eps, min_a in island_cfgs:
    c = extract_best(land, x0, y0, x1, y1, min_area=min_a)
    if c is None:
        # Try with lower min_area
        c = extract_best(land, x0, y0, x1, y1, min_area=20)
    if c is None:
        print(f"  // {code}: FAILED")
        continue
    svg = contour_to_svg(c, eps)
    if len(svg) < 4:
        print(f"  // {code}: too few pts ({len(svg)})")
        continue
    area = cv2.contourArea(c)
    print(f"  {code}: {len(svg)} pts, area={area:.0f}")
    shapes[code] = svg

# ---- Generate TypeScript ----
names = {
    'NA':'North America','SA':'South America','AF':'Africa','EU':'Europe',
    'AS':'Asia','AU':'Australia','GL':'Greenland','GB':'United Kingdom & Ireland',
    'JP':'Japan','KR':'Korea','TW':'Taiwan','NZ':'New Zealand','MG':'Madagascar',
    'IS':'Iceland','LK':'Sri Lanka','PH':'Philippines','ID':'Indonesia & PNG',
    'CU':'Caribbean Islands',
}

def fmt_path(svg_pts):
    lines = []
    lines.append("M {:.1f},{:.1f}".format(svg_pts[0][0], svg_pts[0][1]))
    for i in range(1, len(svg_pts)):
        lines.append("L {:.1f},{:.1f}".format(svg_pts[i][0], svg_pts[i][1]))
    lines.append("Z")
    return lines

order = ['NA','SA','AF','EU','AS','AU','GL','GB','IS','JP','KR','TW','NZ','MG','LK','PH','ID','CU']

print("\n// ========== FINAL worldMapPaths.ts ==========")
print("export interface MapShape {")
print("  code: string;")
print("  name: string;")
print("  path: string;")
print("}")
print("")
print("export const CONTINENT_SHAPES: MapShape[] = [")

for code in order:
    if code not in shapes: continue
    name = names.get(code, code)
    svg = shapes[code]
    lines = fmt_path(svg)

    path_parts = []
    for i in range(0, len(lines), 6):
        group = lines[i:i+6]
        line = "      '" + " ".join(group) + "'"
        if i + 6 < len(lines): line += ","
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
