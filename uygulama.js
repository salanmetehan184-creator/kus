import { filmKur } from './film.js';
import { kis } from './dunya.js';
const $ = i => document.getElementById(i), bekle = ms => new Promise(r => setTimeout(r, ms)), goster = (e, a) => $(e).classList.toggle('gizli', !a);
const oku = k => { try { return localStorage.getItem(k); } catch { return null; } }, sakla = (k, v) => { try { localStorage.setItem(k, v); } catch { } };
const paket = (location.hash.match(/[\w.-]+/) || [''])[0].replace(/\.+$/, ''), hafiza = 'kus:' + paket.slice(-24), telefon = matchMedia('(pointer: coarse)').matches;

let kaynakZ, ekranZ, D = null, P = null, mod = 'kapi', tur = null, notlar = [], sonNot = -1, notZ, gecisHedef = 0, mesgul = false, onizlemeBitti = false;
const simdi = () => (Date.now() - P.t0) / 1000;
const olmasi = () => { if (P.onizle) return onizlemeBitti ? 'ev' : 'yol'; const s = simdi(); return s < 0 ? 'hazir' : s >= D.yol.T ? 'ev' : 'yol'; };

const filmP = filmKur($('film'), { from: [41.7, 27.2], to: [41.0, 28.7], t0: 0, t1: 72e5 }, { telefon }).then(d => { D = d; once = performance.now(); requestAnimationFrame(kare); return d; });
filmP.catch(e => { console.error(e); $('hata').textContent = 'Burada açılmadı. Linki Chrome ya da Safari ile aç.'; });

if (!Gizli.tam(paket)) { for (const e of ['soru', 'cevap', 'gir']) $(e).hidden = true; $('hata').textContent = 'Link eksik görünüyor. Mesajdaki linke yeniden dokun.'; }
else { try { $('soru').textContent = Gizli.soru(paket); } catch { $('hata').textContent = 'Link eksik görünüyor. Mesajdaki linke yeniden dokun.'; $('gir').disabled = true; } const e = oku(hafiza); if (e) gir(e, true); }
$('kapi').addEventListener('submit', e => { e.preventDefault(); gir($('cevap').value); });

async function gir(cevap, sessiz) {
  $('gir').disabled = true; $('hata').textContent = '';
  let q; try { q = await Gizli.ac(paket, cevap); } catch { $('gir').disabled = false; if (!sessiz) { $('hata').textContent = 'Cevap bu değil. Bir daha dene.'; $('cevap').select(); } return; }
  P = q; sakla(hafiza, cevap); $('cevap').blur(); notlar = (P.notes || []).map((n, i, h) => ({ yazi: (n || '').trim(), yer: (i + 1) / (h.length + 1) })).filter(n => n.yazi);
  await filmP; await bekle(sessiz ? 1400 : 100); $('kapi').classList.add('git'); await gecis(async () => { D.yolDegis(P); if (P.onizle) { D.saat = () => P.t1; turKur(); } modSec(olmasi()); }); $('kapi').hidden = true;
}

// Sahneler sıcak bir ışığın içinden birbirine geçer; yeni sahnenin haritası gelmeden açılmaz
async function gecis(f) { if (mesgul) return; mesgul = true; gecisHedef = 1; document.body.classList.add('isik'); await bekle(1500); await f(); const t = performance.now(); await bekle(500); while (!(mod === 'kapi' || D.hazir()) && performance.now() - t < 9000) await bekle(120); gecisHedef = 0; await bekle(700); document.body.classList.remove('isik'); mesgul = false; }

function modSec(m) {
  mod = m; sesAyar(); const yolda = m === 'yol'; goster('golge', true); goster('bilgi', yolda); goster('ses', yolda); goster('kondu', !yolda); goster('don', yolda && !!tur && !P.onizle);
  $('konduYazi').textContent = m === 'ev' ? 'Mektubun geldi' : 'Birazdan yola çıkıyor'; $('konduAlt').textContent = m === 'ev' ? '' : 'Kalkış saati ' + new Date(P.t0).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }); clearTimeout(ekranZ); if (!yolda) ekranZ = setTimeout(() => ekran(false), 60000); clearTimeout(kaynakZ); goster('kaynak', yolda); if (yolda) kaynakZ = setTimeout(() => goster('kaynak', false), 9000); $('ac').hidden = $('tekrar').hidden = m !== 'ev'; $('not').classList.remove('acik'); sonNot = -1; D.kesme(); yaziZ = 0; if (yolda && !tur) D.planBasla(0);
}

// Yolculuğun kısaltılmışı: kalkış, notların olduğu yerler, varış
function turKur() {
  const T = D.yol.T, d = notlar.length ? notlar.map(n => T * n.yer - 1) : [T * .3, T * .6]; tur = { i: 0, gec: 0, p: [[8, 24], ...d.map(s => [s, 18]), [T - 75, 75]] }; onizlemeBitti = false; D.planBasla(0);
}
$('tekrar').onclick = () => gecis(() => { turKur(); modSec('yol'); });
$('don').onclick = () => gecis(() => { tur = null; modSec(olmasi()); });

// İnişe az kala ve inişten sonraki kısa sürede ekran kararmasın
let uyanik = null, uyIste = false;
async function ekran(ac) { if (ac && !uyanik && !uyIste && !document.hidden && navigator.wakeLock) { uyIste = true; try { uyanik = await navigator.wakeLock.request('screen'); uyanik.addEventListener('release', () => { uyanik = null; }); } catch { } setTimeout(() => { uyIste = false; }, 5000); } else if (!ac && uyanik) uyanik.release(); }

// ---------- Kare ----------
let once = 0, yaziZ = 0, zaman = 0, say = 0, top = 0, isin = 7, denenen = 0, esik = 34;
function akicilik(h) { if (h > .4) { say = top = 0; return; } if (isin > 0) { isin -= h; return; } say++; top += h; if (top < 2.5) return; const f = say / top; say = top = 0;
  // Kalite düştüğü hâlde hız artmadıysa sorun yük değil, telefonun 30 kare sınırıdır (pil tasarrufu): kaliteyi geri ver
  if (denenen && f < denenen * 1.12 && f > 26) { D.kaliteCik(); denenen = 0; esik = 24; isin = 2.5; return; }
  denenen = 0; if (f < esik && D.kaliteDus()) { denenen = f; isin = 2.5; } }
function kare(n) {
  requestAnimationFrame(kare); const h = (n - once) / 1000; once = n; const dt = kis(h, 0, .1); zaman += dt; akicilik(h);
  D.gecis += (gecisHedef - D.gecis) * Math.min(1, dt * 3.2); if (Math.abs(gecisHedef - D.gecis) < .004) D.gecis = gecisHedef;
  if (mod === 'kapi') return D.kapi(dt);
  let s = simdi();
  if (tur) {
    if (!mesgul || tur.gec > 0) tur.gec += dt; const son = tur.i === tur.p.length - 1;
    if (tur.gec >= tur.p[tur.i][1] - 1.4 && !mesgul && !son) gecis(() => { tur.i++; tur.gec = 0; D.kesme(); clearTimeout(notZ); $('not').classList.remove('acik'); D.planBasla([0, 1, 3, 4, 6][tur.i % 5]); });
    else if (son && tur.gec >= tur.p[tur.i][1] && !mesgul) gecis(() => { tur = null; onizlemeBitti = true; modSec('ev'); });
    s = tur ? Math.min(D.yol.T, tur.p[tur.i][0] + tur.gec) : D.yol.T;
  } else if (!mesgul && olmasi() !== mod) gecis(() => modSec(olmasi()));
  if (mod === 'yol') { s = kis(s, 0, D.yol.T); D.ucus(s, dt); yaz(s); } else D.varis(dt, mod === 'ev');
}

function yakin(p) { let en = null, e = 1e9; for (const y of YERLER) { const d = Math.hypot((y[1] - p[0]) * 111.3, (y[2] - p[1]) * 84), k = d; if (k < e) { e = k; en = [y[0], d]; } } return en ? en[0] + (en[1] < 1.6 ? ' üzerinde' : ' yakınlarında') : ''; }
function sure(s) { s = Math.max(0, Math.ceil(s)); if (s < 90) return s + ' saniye'; const d = Math.ceil(s / 60); return d < 60 ? d + ' dakika' : Math.floor(d / 60) + ' saat' + (d % 60 ? ' ' + d % 60 + ' dakika' : ''); }
function yaz(s) {
  const T = D.yol.T, d = D.yol.gidilen(s), or = d / D.yol.D; if (zaman - yaziZ > .5) { yaziZ = zaman; ekran(!!tur || T - s < 240); $('sure').textContent = sure(T - s); const km = (D.yol.D - d) / 1000; $('yer').textContent = T - s < 80 ? 'Evine geldi, alçalıyor' : `Şu an ${yakin(D.yol.konum(s))}, ${km < 10 ? km.toFixed(1).replace('.', ',') : Math.round(km)} km uzakta`; }
  let n = -1; notlar.forEach((q, i) => { if (or >= q.yer) n = i; });
  if (n !== sonNot && !mesgul) { sonNot = n; clearTimeout(notZ); $('not').classList.remove('acik'); if (n >= 0) notZ = setTimeout(() => { $('not').textContent = notlar[n].yazi; $('not').classList.add('acik'); notZ = setTimeout(() => $('not').classList.remove('acik'), 9500); }, 1200); }
}

// Telefon arka planda 3D görüntüyü silerse dönünce sayfayı tazele (cevap hatırlandığı için soru yeniden sorulmaz)
let kayip = false; const tazele = () => { if (kayip && !document.hidden && $('mektup').hidden) location.reload(); };
$('film').addEventListener('webglcontextlost', e => { e.preventDefault(); kayip = true; setTimeout(tazele, 400); }); document.addEventListener('visibilitychange', () => setTimeout(tazele, 400));

// ---------- Parmakla bakış ----------
const parmak = new Map(), tv = $('film'); let ar = 0;
tv.addEventListener('pointerdown', e => { tv.setPointerCapture(e.pointerId); parmak.set(e.pointerId, [e.clientX, e.clientY]); ar = 0; });
tv.addEventListener('pointermove', e => { const o = parmak.get(e.pointerId); if (!o || !D) return; const l = D.elle; if (parmak.size === 1) { l.hx -= (e.clientX - o[0]) * .0065; l.hy = kis(l.hy + (e.clientY - o[1]) * .004, -.5, 1); } parmak.set(e.pointerId, [e.clientX, e.clientY]); l.son = performance.now(); if (parmak.size === 2) { const [a, b] = [...parmak.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (ar) l.hz = kis(l.hz * ar / d, .6, 2.4); ar = d; } });
for (const t of ['pointerup', 'pointercancel']) tv.addEventListener(t, e => { parmak.delete(e.pointerId); ar = 0; });
tv.addEventListener('wheel', e => { e.preventDefault(); if (D) { D.elle.hz = kis(D.elle.hz * Math.exp(e.deltaY * .001), .6, 2.4); D.elle.son = performance.now(); } }, { passive: false });

// ---------- Rüzgâr ----------
let ses; function sesAyar() { if (ses) ses.g.gain.setTargetAtTime(ses.a && mod === 'yol' && !document.hidden ? .42 : 0, ses.A.currentTime, .9); }
document.addEventListener('visibilitychange', sesAyar); $('ses').onclick = () => {
  if (!ses) { const A = new (window.AudioContext || window.webkitAudioContext)(), n = A.sampleRate * 8, b = A.createBuffer(2, n, A.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let s = 0; for (let i = 0; i < n; i++) { s = .982 * s + .1 * (Math.random() * 2 - 1); d[i] = s * Math.min(1, i / 2e4, (n - i) / 2e4); } } const k = A.createBufferSource(); k.buffer = b; k.loop = true; const f = A.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 520; const g = A.createGain(); g.gain.value = 0; const lf = A.createOscillator(), lg = A.createGain(); lf.frequency.value = .11; lg.gain.value = 210; lf.connect(lg).connect(f.frequency); lf.start(); k.connect(f).connect(g).connect(A.destination); k.start(); ses = { A, g, a: false }; }
  ses.a = !ses.a; ses.A.resume(); sesAyar(); $('ses').setAttribute('aria-pressed', ses.a); $('ses').textContent = ses.a ? 'Sesi kapat' : 'Sesi aç';
};

// ---------- Mektup ----------
$('ac').onclick = () => {
  const m = $('mektup'), ad = (P.me || '').trim(); $('harf').textContent = ad ? ad[0].toLocaleUpperCase('tr') : '♥'; $('zarfYazi').textContent = 'Açmak için mühre dokun'; $('hitap').textContent = P.her ? P.her.trim() + ',' : ''; $('imza').textContent = ad;
  const p = P.letter.trim().split(/\n\s*\n/); $('metin').replaceChildren(...p.map((t, i) => { const e = document.createElement('p'); e.textContent = t; e.style.setProperty('--g', 2.6 + Math.min(i, 8) * .8 + 's'); return e; })); $('hitap').style.setProperty('--g', '2s'); $('imza').style.setProperty('--g', 2.8 + Math.min(p.length, 8) * .8 + 's');
  m.classList.remove('acildi', 'gir'); m.hidden = false; m.scrollTop = 0; goster('kondu', false); requestAnimationFrame(() => m.classList.add('gir')); $('zarf').focus({ preventScroll: true });
};
$('zarf').onclick = () => { $('mektup').classList.add('acildi'); $('kagit').focus({ preventScroll: true }); };
const kapat = () => { $('mektup').hidden = true; if (kayip) return location.reload(); goster('kondu', mod !== 'yol'); $('ac').focus({ preventScroll: true }); };
$('kapat').onclick = kapat; addEventListener('keydown', e => { if (e.key === 'Escape' && !$('mektup').hidden) kapat(); });
if (location.hostname === 'localhost') window.__kus = { get D() { return D; }, get tur() { return tur; }, get mod() { return mod; }, get ses() { return ses; } };
