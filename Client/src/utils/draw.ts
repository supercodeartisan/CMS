import confetti from "canvas-confetti";

export function pickWinnerIndex(n: number): number {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0] % n;
}

export function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

export function fireConfettiShort(): void {
  const bursts = 5;
  const totalMs = 1100;
  const step = Math.floor(totalMs / bursts);
  for (let i = 0; i < bursts; i++) {
    window.setTimeout(() => {
      const strength = 1 - i / bursts;
      confetti({
        particleCount: Math.max(16, Math.round(55 * strength)),
        spread: 70,
        startVelocity: Math.round(38 * strength) + 16,
        ticks: 130,
        decay: 0.93,
        scalar: 1,
        origin: { x: 0.5, y: 0.5 },
      });
    }, i * step);
  }
}
