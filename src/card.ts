import { dayLabel, type Wrapped } from './stats';

export const CARD_W = 1080, CARD_H = 1350;

export function drawCard(canvas: HTMLCanvasElement, w: Wrapped) {
  canvas.width = CARD_W; canvas.height = CARD_H;
  const c = canvas.getContext('2d')!;
  const g = c.createLinearGradient(0, 0, CARD_W, CARD_H);
  g.addColorStop(0, '#1a1033'); g.addColorStop(0.6, '#3b1670'); g.addColorStop(1, '#ff4fa3');
  c.fillStyle = g; c.fillRect(0, 0, CARD_W, CARD_H);
  c.fillStyle = 'rgba(255,255,255,0.05)';
  for (let i = 0; i < 7; i++) { c.beginPath(); c.arc(900 - i * 150, 200 + i * 170, 140 + i * 12, 0, 7); c.fill(); }
  const F = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  const text = (t: string, x: number, y: number, size: number, color = '#fff', weight = 800, maxW = CARD_W - 140) => {
    c.font = `${weight} ${size}px ${F}`; c.fillStyle = color; c.textBaseline = 'alphabetic';
    while (c.measureText(t).width > maxW && size > 18) { size -= 2; c.font = `${weight} ${size}px ${F}`; }
    c.fillText(t, x, y);
  };
  text(`${w.year} WRAPPED`, 70, 120, 34, '#ffd24a', 800);
  text(`@${w.user}`, 70, 220, 92, '#fff', 900);
  text(w.persona.title, 70, 300, 50, '#ff9ccf', 800);

  const rows: [string, string][] = [
    ['COMMITS', w.totalCommits.toLocaleString('en-GB') + (w.sampled ? '+' : '')],
    ['LONGEST STREAK', `${w.streak.length} day${w.streak.length === 1 ? '' : 's'}`],
    ['BUSIEST DAY', w.busiest ? `${dayLabel(w.busiest.day)} (${w.busiest.count})` : '—'],
    ['AFTER MIDNIGHT', `${w.night.pct}% of commits`],
    ['TOP LANGUAGE', w.languages[0] ? `${w.languages[0].name} (${w.languages[0].pct}%)` : '—'],
  ];
  let y = 430;
  for (const [k, v] of rows) {
    c.fillStyle = 'rgba(255,255,255,0.10)'; roundRect(c, 70, y - 70, CARD_W - 140, 118, 28); c.fill();
    text(k, 105, y - 20, 24, '#d7c6ff', 700);
    text(v, 105, y + 28, 54, '#fff', 800, CARD_W - 250);
    y += 140;
  }
  c.fillStyle = 'rgba(0,0,0,0.30)'; roundRect(c, 70, y - 55, CARD_W - 140, 168, 28); c.fill();
  text('THE REPO YOU GHOSTED', 105, y - 5, 24, '#ffd24a', 700);
  text(w.ghost ? w.ghost.name : 'None. Suspiciously loyal.', 105, y + 55, 56, '#fff', 800, CARD_W - 250);
  if (w.ghost) text(`last touched ${w.ghost.daysSince} days ago`, 105, y + 95, 28, '#d7c6ff', 600);
  text(w.demo ? 'demo data · github-wrapped.thethomas.tech' : 'github-wrapped.thethomas.tech', 70, CARD_H - 50, 30, 'rgba(255,255,255,0.8)', 600);
}

function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
