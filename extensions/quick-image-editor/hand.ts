const HAND = new Path2D(`M 108 -12 C 92 -8 78 -5 67 -4 C 52 -4 38 -1 28 5 C 17 11 8 19 6 27 C 5 33 11 36 16 31 C 20 26 25 22 31 21
  C 25 26 20 32 20 37 C 20 43 27 43 31 38 C 34 33 39 28 45 26 C 40 31 37 37 38 42 C 40 47 46 45 49 40 C 52 34 56 30 62 29
  C 61 33 61 38 64 40 C 69 42 73 37 74 31 C 77 25 83 20 90 17 C 97 14 104 13 110 13 Z`);

export function drawHand(context: CanvasRenderingContext2D, size: number, top: number, press: number) {
  context.save();
  context.translate(size * (0.12 + press * 0.02), top - size * 0.08);
  context.scale(size * 0.0088, size * 0.0088);
  context.rotate(-press * 0.12);
  context.lineWidth = 3;
  context.lineJoin = "round";
  context.fillStyle = "#ffffff";
  context.strokeStyle = "#1e1f22";
  context.fill(HAND);
  context.stroke(HAND);
  context.restore();
}
