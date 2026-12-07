import './style.css';
import { fetchWrapped, WrappedError } from './api';
import { demoWrapped } from './demo';
import { drawCard } from './card';
import { busiestJoke, dayLabel, ghostJoke, nightJoke, type Wrapped } from './stats';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const year = new Date().getFullYear();
let slides: string[] = [], idx = 0, wrapped: Wrapped | null = null;

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

function buildSlides(w: Wrapped): string[] {
  const out: string[] = [];
  out.push(`<p class="kicker">${w.year} · ${w.demo ? 'demo data' : '@' + esc(w.user)}</p><h2>You made <b class="big">${w.totalCommits.toLocaleString('en-GB')}${w.sampled ? '+' : ''}</b> commits.</h2><p>${
    w.totalCommits === 0 ? 'Public ones, anyway. We will not ask about the private ones.' : `On <b>${w.activeDays}</b> different days. ${w.sampled ? 'GitHub only lets us peek at your latest few hundred, so this is a sample.' : 'Not bad for someone who says they “don’t really code that much”.'}`}</p>`);
  if (w.busiest) out.push(`<p class="kicker">Busiest day</p><h2>${esc(dayLabel(w.busiest.day))}</h2><p class="big">${w.busiest.count} commits</p><p>A ${esc(w.busiest.weekday)}, mostly in <b>${esc(w.busiest.topRepo)}</b>. ${busiestJoke(w.busiest.count)}</p>`);
  out.push(`<p class="kicker">Longest streak</p><h2><b class="big">${w.streak.length}</b> day${w.streak.length === 1 ? '' : 's'}</h2><p>${
    w.streak.length ? `${esc(dayLabel(w.streak.start))} → ${esc(dayLabel(w.streak.end))}. ${w.streak.length >= 14 ? 'Please blink twice if you need help.' : 'Consistency is just procrastination with a schedule.'}` : 'No streak to speak of. A streak requires showing up.'}</p>`);
  out.push(`<p class="kicker">Top languages</p><h2>You speak fluent…</h2><ul class="langs">${
    w.languages.length ? w.languages.map(l => `<li><span>${esc(l.name)}</span><i style="--w:${Math.max(l.pct, 6)}%"></i><em>${l.pct}%</em></li>`).join('') : '<li><span>Vibes</span><i style="--w:100%"></i><em>100%</em></li>'}</ul>`);
  out.push(`<p class="kicker">Late-night commits</p><h2><b class="big">${w.night.pct}%</b> after midnight</h2><p>${nightJoke(w.night.pct, w.night.count)}${w.night.latest ? ` Latest offender: <b>${esc(w.night.latest)}</b> in <b>${esc(w.night.latestRepo ?? '')}</b>.` : ''}</p>`);
  out.push(`<p class="kicker">The repo you ghosted</p><h2>${w.ghost ? esc(w.ghost.name) : 'None!'}</h2><p>${
    w.ghost ? `${w.ghost.stars ? `${w.ghost.stars}★ and ` : ''}untouched for <b>${w.ghost.daysSince} days</b>. ${ghostJoke(w.ghost.daysSince)}` : 'Every repo touched recently. Loyal. Slightly scary.'}</p>`);
  out.push(`<p class="kicker">Your ${w.year} personality</p><h2>${esc(w.persona.title)}</h2><p>${esc(w.persona.blurb)}</p><p class="small">Next: your shareable card.</p>`);
  return out;
}

function show(i: number) {
  idx = i;
  $('slide').innerHTML = slides[i];
  $('slide').className = 'slide s' + (i % 6);
  document.querySelectorAll('#bars i').forEach((b, k) => b.classList.toggle('on', k <= i));
  $('next').textContent = i === slides.length - 1 ? 'Make my card' : 'Next';
  $('prev').toggleAttribute('disabled', i === 0);
}

function start(w: Wrapped) {
  wrapped = w; slides = buildSlides(w);
  $('bars').innerHTML = slides.map(() => '<i></i>').join('');
  $('screen-home').classList.add('hidden'); $('screen-story').classList.remove('hidden'); $('screen-card').classList.add('hidden');
  show(0);
}
function showCard() {
  $('screen-story').classList.add('hidden'); $('screen-card').classList.remove('hidden');
  drawCard($<HTMLCanvasElement>('card'), wrapped!);
}
function say(msg: string, demo = false) {
  $('status').textContent = msg;
  $('demo-btn').classList.toggle('hidden', !demo);
}

$('next').onclick = () => (idx === slides.length - 1 ? showCard() : show(idx + 1));
$('prev').onclick = () => idx > 0 && show(idx - 1);
$('slide').onclick = () => $('next').click();
document.addEventListener('keydown', e => {
  if ($('screen-story').classList.contains('hidden')) return;
  if (e.key === 'ArrowRight' || e.key === ' ') $('next').click();
  if (e.key === 'ArrowLeft') $('prev').click();
});
$('demo-btn').onclick = () => start(demoWrapped(year));
$('again').onclick = () => { $('screen-card').classList.add('hidden'); $('screen-home').classList.remove('hidden'); };
$('download').onclick = () => {
  $<HTMLCanvasElement>('card').toBlob(b => {
    if (!b) return; const a = document.createElement('a');
    a.href = URL.createObjectURL(b); a.download = `github-wrapped-${wrapped!.user}-${wrapped!.year}.png`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }, 'image/png');
};
$('share').onclick = () => {
  $<HTMLCanvasElement>('card').toBlob(async b => {
    if (!b) return;
    const file = new File([b], 'github-wrapped.png', { type: 'image/png' });
    try {
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], text: `My ${wrapped!.year} GitHub Wrapped` });
      else $('download').click();
    } catch { /* user cancelled */ }
  });
};

$<HTMLFormElement>('form').onsubmit = async e => {
  e.preventDefault();
  const user = $<HTMLInputElement>('user').value.trim().replace(/^@/, '');
  if (!user) return;
  const btn = $<HTMLButtonElement>('go'); btn.disabled = true; say(`Reading ${user}’s commit confessions…`);
  try { start(await fetchWrapped(user, year)); say(''); }
  catch (err) {
    if (err instanceof WrappedError && err.kind === 'ratelimit') {
      const t = err.resetAt ? ` Try again after ${err.resetAt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}.` : '';
      say(`GitHub’s free, no-login API limit is used up.${t} Meanwhile, see how it looks with demo data:`, true);
    } else if (err instanceof WrappedError) say(err.message + (err.kind === 'network' ? ' Demo data works offline:' : ''), err.kind === 'network');
    else say('Something odd happened. Try demo data?', true);
  } finally { btn.disabled = false; }
};
$('demo-link').onclick = e => { e.preventDefault(); $('demo-btn').click(); };
