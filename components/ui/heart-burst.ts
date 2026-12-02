import confetti from "canvas-confetti";

let heart: confetti.Shape | null = null;

/** A little burst of pink hearts for real celebrations. Skipped for reduced motion. */
export function heartBurst() {
  heart ??= confetti.shapeFromPath({
    path: "M167 72c19,-38 37,-56 75,-56 42,0 76,33 76,75 0,76 -76,151 -151,227 -76,-76 -151,-151 -151,-227 0,-42 33,-75 75,-75 38,0 57,18 76,56z",
  });
  void confetti({
    shapes: [heart],
    colors: ["#e8b4b8", "#b76a74", "#f6d6d9", "#eda9b2"],
    particleCount: 70,
    spread: 80,
    startVelocity: 35,
    scalar: 1.3,
    origin: { y: 0.6 },
    disableForReducedMotion: true,
  });
}
