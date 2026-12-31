export type Bounds = { left: number; top: number; width: number; height: number };

export function settingsLayout(width: number, height: number, screen = { width, height }) {
  // Only the popup (678 × 313) needs to fit inside the safe area.
  const s = Math.min(screen.width / 844, screen.height / 390, width / 690, height / 355, 1.25);
  const x = (designX: number) => width / 2 + (designX - 422) * s;
  const middle = height / 2 + (58 * s < 44 ? 0 : 9 * s);
  const step = Math.max(44, 58 * s);

  const first = middle - step;
  const last = middle + step;
  const records = first + 4 * s;
  const title = records + Math.max(44, 55 * s);
  const bottom = last + Math.max(44, 64 * s);
  const header = first - 47 * s;
  const box = (cx: number, cy: number, w: number, h: number): Bounds => ({
    left: x(cx - w / 2), top: cy - h * s / 2, width: w * s, height: h * s,
  });
  const target = (cx: number, cy: number, w: number, h: number): Bounds => {
    const tw = Math.max(44, w * s), th = Math.max(44, h * s);
    return { left: x(cx) - tw / 2, top: cy - th / 2, width: tw, height: th };
  };
  const targets = {
    bgm: target(316.5, first, 159, 28),
    sfx: target(316.5, middle, 159, 28),
    on: target(291, last, 106, 34),
    off: target(397, last, 106, 34),
    records: target(606, records, 246, 48),
    title: target(606, title, 246, 48),
    cross: target(729, Math.min(header - 23 * s, records - 44), 34, 34),
    close: target(422, bottom, 187, 41),
  };
  return { s, box, first, middle, last, header, title, bottom, targets,
    frame: { left: x(83), top: header - 54 * s, width: 678 * s, height: bottom + 32 * s - (header - 54 * s) } };
}

// Coordinates are relative to the entire touch target. Only the thumb's travel counts.
export function sliderGeometry(width: number, value: number) {
  const radius = width * 14 / 159;
  const travel = width - 2 * radius;
  const center = radius + travel * value / 100;
  return { radius, center, grab(x: number) {
    const offset = Math.abs(x - center) <= radius ? x - center : 0;
    return (position: number) => Math.round(100 * Math.max(0, Math.min(1, (position - offset - radius) / travel)));
  } };
}
