function clipPolygon(points, axis, boundary, keepGreater) {
  const inside = (p) => keepGreater ? p[axis] >= boundary : p[axis] <= boundary;
  const result = [];
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    const aInside = inside(a), bInside = inside(b);
    if (aInside !== bInside) {
      const t = (boundary - a[axis]) / (b[axis] - a[axis]);
      result.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
    if (bInside) result.push(b);
  }
  return result;
}

export function clipShadowToTile(points, x, y, size = 64) {
  for (const [axis, boundary, greater] of [
    ['x', x, true], ['x', x + size, false],
    ['y', y, true], ['y', y + size, false],
  ]) {
    if (!points.length) break;
    points = clipPolygon(points, axis, boundary, greater);
  }
  return points;
}
