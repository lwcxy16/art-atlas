"""Write the final worldMapPaths.ts by merging extracted paths with existing ones."""
import cv2
import numpy as np

path = r'd:\CC_project\cc-test\art-atlas\reference\ditu.png'
img = cv2.imread(path, cv2.IMREAD_GRAYSCALE)
w, h = img.shape[1], img.shape[0]
_, land = cv2.threshold(img, 240, 255, cv2.THRESH_BINARY_INV)

def img_to_svg(ix, iy):
    return (round(ix * 1000 / w, 1), round(iy * 500 / h, 1))

def simplify(points, epsilon):
    if len(points) < 3: return points[:]
    dmax = 0; index = 0; end = len(points) - 1
    dx = points[end][0] - points[0][0]; dy = points[end][1] - points[0][1]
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

def contour_to_svg_list(c, eps):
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

def extract_contour(mask, x0, y0, x1, y1, min_area=200):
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
cv2.line(land_cut, (598, 264), (612, 296), 0, 6)
cv2.line(land_cut, (238, 260), (256, 270), 0, 6)
cv2.line(land_cut, (618, 22), (625, 202), 0, 5)

# Extract from reference image
extracted = {}

# Continents from cut mask
for code, x0, y0, x1, y1, eps in [
    ('NA', 0, 5, 430, 295, 2.5),
    ('SA', 165, 230, 398, 615, 2.0),
    ('AF', 415, 155, 668, 545, 1.5),
    ('AS', 625, 5, 1190, 445, 3.0),
    ('AU', 965, 325, 1190, 555, 1.5),
]:
    c = extract_contour(land_cut, x0, y0, x1, y1)
    if c is not None:
        extracted[code] = contour_to_svg_list(c, eps)

# Islands from uncut mask
for code, x0, y0, x1, y1, eps in [
    ('GL', 335, 3, 462, 103, 1.5),
    ('GB', 455, 48, 515, 105, 1.0),
    ('IS', 405, 28, 442, 63, 0.8),
    ('JP', 1058, 90, 1118, 170, 1.0),
    ('KR', 1045, 128, 1080, 162, 0.8),
    ('TW', 1020, 193, 1048, 212, 0.8),
    ('NZ', 1110, 418, 1168, 502, 1.0),
    ('MG', 613, 293, 650, 344, 0.8),
    ('LK', 735, 274, 760, 297, 0.5),
    ('PH', 1023, 210, 1068, 270, 0.8),
    ('ID', 983, 250, 1078, 324, 1.0),
    ('CU', 253, 190, 328, 224, 0.8),
]:
    c = extract_contour(land, x0, y0, x1, y1, min_area=30)
    if c is not None:
        svg = contour_to_svg_list(c, eps)
        if len(svg) >= 4:
            extracted[code] = svg

# For EU, use the existing manually-crafted path (which has correct topology)
# The extracted EU path only covers Scandinavia due to Urals cut issues
EU_EXISTING = "M 475,147 L 478,142 L 481,139 L 486,138 L 486,142 L 489,146 L 494,144 L 497,139 L 500,133 L 497,128 L 500,125 L 506,122 L 514,117 L 522,114 L 531,111 L 525,107 L 519,104 L 511,100 L 503,96 L 497,92 L 492,86 L 497,82 L 500,78 L 503,75 L 506,72 L 511,68 L 514,72 L 508,80 L 511,67 L 514,61 L 519,55 L 522,48 L 517,42 L 508,38 L 497,35 L 483,32 L 469,30 L 453,28 L 442,26 L 433,24 L 444,20 L 467,17 L 494,14 L 522,13 L 550,14 L 575,16 L 592,18 L 606,22 L 617,28 L 625,33 L 633,38 L 639,44 L 644,50 L 647,55 L 642,61 L 636,67 L 631,72 L 625,78 L 619,84 L 611,90 L 603,96 L 597,102 L 592,108 L 586,115 L 581,122 L 578,128 L 575,133 L 572,138 L 569,142 L 567,144 L 564,147 L 561,150 L 558,148 L 556,147 L 558,144 L 561,140 L 564,137 L 563,133 L 558,129 L 553,126 L 547,131 L 544,136 L 539,141 L 539,146 L 536,152 L 533,156 L 531,159 L 528,157 L 531,152 L 533,144 L 536,138 L 533,130 L 528,124 L 525,118 L 522,114 L 519,112 L 514,116 L 506,120 L 500,122 L 494,126 L 489,130 L 483,134 L 478,140 Z"

# Parse EU path into list of (x,y) tuples for format consistency
eu_parts = EU_EXISTING.replace('M ','').replace(' L ',' ').replace(' Z','').split()
# Actually keep EU as-is since it was carefully crafted

# Generate output
names = {
    'NA':'North America','SA':'South America','AF':'Africa','EU':'Europe',
    'AS':'Asia','AU':'Australia','GL':'Greenland','GB':'United Kingdom & Ireland',
    'JP':'Japan','KR':'Korea','TW':'Taiwan','NZ':'New Zealand','MG':'Madagascar',
    'IS':'Iceland','LK':'Sri Lanka','PH':'Philippines','ID':'Indonesia & PNG',
    'CU':'Caribbean Islands',
}

def fmt_points(pts):
    lines = []
    lines.append("M {:.1f},{:.1f}".format(pts[0][0], pts[0][1]))
    for i in range(1, len(pts)):
        lines.append("L {:.1f},{:.1f}".format(pts[i][0], pts[i][1]))
    lines.append("Z")
    return lines

order = ['NA','SA','AF','EU','AS','AU','GL','GB','IS','JP','KR','TW','NZ','MG','LK','PH','ID','CU']

lines_out = []
lines_out.append("// World continent & island outlines — extracted from reference image (ditu.png)")
lines_out.append("// Projection: equirectangular, 1000x500 SVG viewBox")
lines_out.append("")
lines_out.append("export interface MapShape {")
lines_out.append("  code: string;")
lines_out.append("  name: string;")
lines_out.append("  path: string;")
lines_out.append("}")
lines_out.append("")
lines_out.append("export const CONTINENT_SHAPES: MapShape[] = [")

for code in order:
    name = names.get(code, code)

    if code == 'EU':
        # Use existing carefully-crafted EU path
        path_str = EU_EXISTING
    elif code in extracted:
        pts = extracted[code]
        path_lines = fmt_points(pts)
        path_str = " ".join(path_lines)
    else:
        continue

    # Format into array of strings (6 segments per line)
    parts = path_str.split(' ')
    # Group: M x,y, then pairs of L x,y
    grouped = []
    i = 0
    while i < len(parts):
        if parts[i] == 'M':
            grouped.append(parts[i] + ' ' + parts[i+1])
            i += 2
        elif parts[i] == 'L':
            grouped.append(parts[i] + ' ' + parts[i+1])
            i += 2
        elif parts[i] == 'Z':
            grouped.append('Z')
            i += 1
        else:
            i += 1

    per_line = 6
    path_parts = []
    for j in range(0, len(grouped), per_line):
        grp = grouped[j:j+per_line]
        line = "      '" + " ".join(grp) + "'"
        if j + per_line < len(grouped):
            line += ","
        path_parts.append(line)

    lines_out.append("  {")
    lines_out.append("    code: '{}',".format(code))
    lines_out.append("    name: '{}',".format(name))
    lines_out.append("    path: [")
    lines_out.extend(path_parts)
    lines_out.append("    ].join(' '),")
    lines_out.append("  },")

lines_out.append("];")
lines_out.append("")

output = "\n".join(lines_out)
outpath = r'd:\CC_project\cc-test\art-atlas\src\data\worldMapPaths.ts'
with open(outpath, 'w', encoding='utf-8') as f:
    f.write(output)

print("Written to", outpath)
print("Total lines:", len(lines_out))
for code in order:
    if code == 'EU':
        print(f"  {code}: existing path")
    elif code in extracted:
        print(f"  {code}: {len(extracted[code])} pts from reference")
    else:
        print(f"  {code}: MISSING")
