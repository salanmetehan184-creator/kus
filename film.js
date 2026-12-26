import { THREE, CEVRE, EX, R, kis, yum, kar, merc, isikKur, isikAyarla, gunesYuk, gokKur, Arazi, Isiklar, bulutKur, Film } from './dunya.js';
import { ucanGuvercin, konmusGuvercin } from './guvercin.js';

const SEYIR = 430;
export function mesafe(a, b) { const h = Math.sin((b[0] - a[0]) * R / 2) ** 2 + Math.cos(a[0] * R) * Math.cos(b[0] * R) * Math.sin((b[1] - a[1]) * R / 2) ** 2; return 12742000 * Math.asin(Math.sqrt(h)); }

// Kuşun yolu yalnızca saate bağlıdır: kim ne zaman açarsa açsın kuş aynı yerdedir
export function yolKur(P) {
  const T = (P.t1 - P.t0) / 1000, D = mesafe(P.from, P.to), a = Math.min(60, T * .1), b = Math.min(80, T * .12), v = D / (T - a / 2 - b / 2);
  const dy = (P.to[0] - P.from[0]) * 111320, dx = (P.to[1] - P.from[1]) * 111320 * Math.cos((P.to[0] + P.from[0]) / 2 * R), L = Math.hypot(dx, dy), nx = dy / L, ny = -dx / L;
  const gidilen = s => { s = kis(s, 0, T); if (s < a) return v * s * s / (2 * a); if (s > T - b) return D - v * (T - s) ** 2 / (2 * b); return v * (s - a / 2); };
  const konum = s => { const d = gidilen(s), u = d / D, z = yum(0, 3500, d) * yum(0, 3500, D - d), y = z * (190 * Math.sin(d / 1130) + 80 * Math.sin(d / 510 + 1)), la = kar(P.from[0], P.to[0], u), lo = kar(P.from[1], P.to[1], u); return [la + ny * y / 111320, lo + nx * y / (111320 * Math.cos(la * R))]; };
  const yon = s => { s = kis(s, 1.5, T - 1.5); const p = konum(s - 1.2), q = konum(s + 1.2); return Math.atan2((q[1] - p[1]) * Math.cos(p[0] * R), q[0] - p[0]); };
  const agl = s => Math.min(235 + (SEYIR - 235) * yum(0, 130, s), 120 + (SEYIR - 120) * yum(0, 150, T - s)) + Math.min(yum(60, 160, s), yum(80, 200, T - s)) * (22 * Math.sin(s / 31) + 9 * Math.sin(s / 12.3));
  return { T, D, v, gidilen, konum, yon, agl, genel: Math.atan2(dx, dy) };
}

// Kamera planları: [yatay açı (0 arkadan), dikey açı, uzaklık, bakış kayması x, y, görüş açısı]
const PLAN = [
  [.46, .34, 3.5, .1, .62, 50], [1.0, .24, 3.3, .1, .42, 44], [-.30, .36, 8.5, 0, 1.7, 50], [2.42, .12, 2.9, 0, .15, 42], [-.70, .42, 2.9, 0, .55, 50], [-1.3, .20, 4.4, -.2, .55, 42], [.14, .27, 5.2, 0, 1.05, 48]];
const SURE = 21, GECIS = 5.5;

export async function filmKur(tuval, P, { telefon = false } = {}) {
  const cizer = new THREE.WebGLRenderer({ canvas: tuval, antialias: false, powerPreference: 'high-performance', stencil: false }); cizer.outputColorSpace = THREE.LinearSRGBColorSpace; cizer.autoClear = false;
  const U = isikKur(), film = new Film(cizer, U); let yol = yolKur(P); const dunya = new THREE.Scene(), kusS = new THREE.Scene(), sonS = new THREE.Scene();
  const KALITE = [[1.75, 4], [1.4, 4], [1.15, 2], [.95, 2], [.75, 0]]; let kal = telefon ? 1 : 0;
  dunya.add(gokKur(U)); const arazi = new Arazi(U, { K: telefon ? .62 : .5, enFazla: telefon ? 170 : 260 }); dunya.add(arazi.grup); const isik = new Isiklar(U, arazi, { yari: telefon ? 5600 : 7000, oran: telefon ? .8 : 1 }); dunya.add(isik.grup);
  const bulut = await bulutKur(U, telefon ? 120 : 190); dunya.add(bulut);
  const kus = ucanGuvercin(U), konuk = konmusGuvercin(U); kusS.add(kus.kok); kus.kok.rotation.order = 'YXZ';
  // Evi gösteren sıcak ışık
  const evDoku = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.12, 'rgba(255,214,150,.75)'); g.addColorStop(.4, 'rgba(255,160,80,.16)'); g.addColorStop(1, 'rgba(255,130,60,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const ev = new THREE.Sprite(new THREE.SpriteMaterial({ map: evDoku, blending: THREE.AdditiveBlending, depthTest: false, transparent: true })); ev.renderOrder = 4; dunya.add(ev);

  // Varış: kuş, arkada bulanık şehir ışıkları, sıcak bir pencere ışığı
  const tasM = new THREE.ShaderMaterial({ uniforms: { ...U, uSicak: konuk.ek.uSicak }, vertexShader: 'varying vec3 n,p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;n=normal;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: GLSLtas() });
  const tas = new THREE.Mesh(new THREE.BoxGeometry(14, 4, .62, 1, 1, 1), tasM); tas.position.set(0, -2, 0); sonS.add(tas, konuk.kok, konuk.zarf); const izD = new THREE.Mesh(new THREE.PlaneGeometry(.42, .22), new THREE.MeshBasicMaterial({ map: evGolge(), transparent: true, depthWrite: false })); izD.rotation.x = -Math.PI / 2; izD.position.set(-.27, .002, .1); sonS.add(izD);

  const kam = new THREE.PerspectiveCamera(42, 1, 3, 180000), kk = new THREE.PerspectiveCamera(42, 1, .04, 60), bulanik = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
  let W = 1, H = 1;
  function boyutla() { W = tuval.clientWidth || innerWidth; H = tuval.clientHeight || innerHeight; const pr = Math.min(devicePixelRatio || 1, KALITE[kal][0]); cizer.setPixelRatio(1); cizer.setSize(Math.round(W * pr), Math.round(H * pr), false); film.boyut(Math.round(W * pr), Math.round(H * pr), KALITE[kal][1]); isik.px.value = H * pr; kam.aspect = kk.aspect = W / H; }
  boyutla(); addEventListener('resize', boyutla);

  let zemin = null, yatis = 0, zaman = 0, elle = { x: 0, y: 0, z: 1, hx: 0, hy: 0, hz: 1, son: -1e9 }, planT = 0;
  const D = { U, get yol() { return yol; }, gecis: 0, kam, film, arazi, isik, elle, get kalite() { return kal; }, sabitPlan: null, sabitGunes: null };
  D.kaliteCik = () => { if (kal > 0) { kal--; arazi.K = Math.max(telefon ? .62 : .5, arazi.K - .08); boyutla(); } };
  D.kaliteDus = () => { if (kal < KALITE.length - 1) { kal++; arazi.K = Math.min(.9, arazi.K + .08); boyutla(); return true; } return false; };
  D.yolDegis = q => { P = q; yol = yolKur(q); zemin = null; planT = 0; };
  D.kesme = () => { zemin = null; }; D.planBasla = i => { planT = i * SURE; };

  function plan(t) {
    if (D.sabitPlan != null) return PLAN[D.sabitPlan]; const n = Math.floor(t / SURE), u = t % SURE, A = PLAN[n % PLAN.length], B = PLAN[(n + 1) % PLAN.length], k = yum(SURE - GECIS, SURE, u), kay = [.10, .02, .25, 0, 0, 0];
    return A.map((a, i) => { const s = u / SURE - .5, d = (i === 0 ? kay[0] * s * (n % 2 ? 1 : -1) : i === 1 ? kay[1] * s : i === 2 ? kay[2] * s : 0), s2 = (u - SURE) / SURE - .5; let b = B[i]; if (i === 0) b = a + Math.atan2(Math.sin(b - a), Math.cos(b - a)); return kar(a + d, b + (i < 3 ? d * -1 * (1 - Math.min(1, k)) + (i === 0 ? kay[0] * s2 * (n % 2 ? -1 : 1) : kay[i] * s2) * k : 0), k); });
  }
  const isikYeri = (p, m) => { const q = merc(p[0], p[1]), S = arazi.S; return m.set((q[0] - arazi.mx) * S, 0, (q[1] - arazi.my) * S); };
  function yerlestir(p, saat, yon, yukZorla) {
    const m = merc(p[0], p[1]), S = CEVRE * Math.cos(p[0] * R); arazi.konumla(m[0], m[1], S); const h = arazi.yukseklik(m[0], m[1]); if (h != null) zemin = zemin == null || Math.abs(h * EX - zemin) > 400 ? h * EX : zemin; D.zeminH = h == null ? null : h * EX;
    isikAyarla(U, D.sabitGunes ?? gunesYuk(saat, p[0], p[1]), yol.genel); return m;
  }

  D.ucus = (s, dt) => {
    zaman += dt; planT += dt; U.uZaman.value = zaman; U.uBokeh.value = 0; U.uSis.value = 1;
    const p = yol.konum(s), yon = yol.yon(s), m = yerlestir(p, P.t0 + s * 1000, yon), kalan = yol.T - s; if (D.zeminH != null) zemin += (D.zeminH - zemin) * Math.min(1, dt * .35);
    const y = (zemin ?? 0) + yol.agl(s), tir = kis((yol.agl(s + 1) - yol.agl(s - 1)) / 2 / Math.max(5, yol.v), -.5, .55), fren = yum(14, 2, kalan);
    let dy = yol.yon(s + 2) - yol.yon(s - 2); dy = Math.atan2(Math.sin(dy), Math.cos(dy)); yatis += (kis(dy * 5, -.5, .5) - yatis) * Math.min(1, dt * 1.6);
    const guc = Math.max(yum(-.35, .55, Math.sin(zaman * .52) + .45 * Math.sin(zaman * .21 + 1)), kis(tir * 6), 1 - yum(0, 40, s)) * .92;
    kus.kok.position.set(.05 * Math.sin(zaman * .43), .04 * Math.sin(zaman * .61), 0); kus.kok.rotation.set(tir * .7 + fren * .5 + .03 * Math.sin(zaman * .5), -yon + .04 * Math.sin(zaman * .37), -yatis + .05 * Math.sin(zaman * .7)); kus.canlan(dt, zaman, guc, fren);
    kus.ek.uSicak.value.setRGB(.10, .055, .03).multiplyScalar(U.uGece.value * (1 - yum(60, 500, yol.agl(s)) * .6));
    // Kamera
    const e = elle; e.x += (e.hx - e.x) * Math.min(1, dt * 6); e.y += (e.hy - e.y) * Math.min(1, dt * 6); e.z += (e.hz - e.z) * Math.min(1, dt * 6); if (performance.now() - e.son > 5000) { const k = Math.exp(-dt * .5); e.hx *= k; e.hy *= k; e.hz = 1 + (e.hz - 1) * k; }
    const q = plan(planT), dar = kis(1.12 / (W / H) * .62, 1, 1.5), ac = -yon + q[0] + e.x, dk = kis(q[1] + e.y + .62 * yum(20, 5, kalan), -.5, 1.25), r = q[2] * dar * e.z, sar = .012;
    kk.fov = q[5]; const sx = sar * Math.sin(zaman * .9), sy = sar * Math.sin(zaman * 1.13 + 1);
    kk.position.set(Math.sin(ac) * Math.cos(dk) * r, Math.sin(dk) * r, Math.cos(ac) * Math.cos(dk) * r); const sag = Math.cos(ac), geri = -Math.sin(ac); kk.up.set(0, 1, 0);
    kk.lookAt(sag * q[3] + sx, q[4] * (W < H ? .9 : .7) - (W < H ? .16 * r * .5 : 0) * 0 + sy, geri * q[3]); kk.updateProjectionMatrix(); kk.updateMatrixWorld();
    kam.fov = kk.fov; kam.near = 3; kam.updateProjectionMatrix(); kam.quaternion.copy(kk.quaternion); kam.position.set(kk.position.x, y + kk.position.y, kk.position.z); kam.updateMatrixWorld();
    arazi.guncelle(kam); isik.guncelle(m[0], m[1], arazi.S, U.uGece.value > .01 || kalan < 1500); bulut.guncelle(m[0] * CEVRE * .7545, m[1] * CEVRE * .7545, zemin ?? 0, kam, yum(260, 90, yol.agl(s)));
    isikYeri(P.to, ev.position); const em = Math.hypot(ev.position.x, ev.position.z); ev.position.y = (zemin ?? 0) + 16 - em * em / 12742000; ev.visible = em < 9000; const eb = kis(em * .075, 20, 420) * (1 + .06 * Math.sin(zaman * 2)); ev.scale.set(eb, eb, 1); ev.material.color.setRGB(1, .82, .6).multiplyScalar((.8 + .9 * U.uGece.value) * (1 - yum(6000, 9000, em)));
    cizer.setRenderTarget(film.ana); cizer.clear(); cizer.render(dunya, kam); cizer.clearDepth(); cizer.render(kusS, kk);
    film.son.uniforms.uIsi.value = Math.max(D.gecis, yum(3.2, 0, kalan)); film.bitir();
  };

  D.varis = (dt, evde) => { // evde=false: kalkıştan önce, kendi evinde bekler
    zaman += dt; U.uZaman.value = zaman; const p = evde ? P.to : P.from, m = yerlestir(p, D.saat ? D.saat() : Date.now(), 0); if (D.zeminH != null) zemin = D.zeminH;
    const g = U.uGece.value; U.uBokeh.value = 1; U.uSis.value = 1.1; const e = elle; e.x += (e.hx - e.x) * Math.min(1, dt * 5); e.y += (e.hy - e.y) * Math.min(1, dt * 5); if (performance.now() - e.son > 3000) { e.hx *= Math.exp(-dt); e.hy *= Math.exp(-dt); }
    const b = yol.genel + (evde ? Math.PI : 0) + .03 * Math.sin(zaman * .1) - e.x * .12, dar = W < H;
    kam.fov = 30; kam.near = 3; kam.updateProjectionMatrix(); kam.position.set(0, (zemin ?? 0) + 230, 0); kam.rotation.set(-.10, -b, 0, 'YXZ'); kam.updateMatrixWorld();
    arazi.guncelle(kam); isik.guncelle(m[0], m[1], arazi.S, true); bulut.guncelle(m[0] * CEVRE * .7545, m[1] * CEVRE * .7545, zemin ?? 0, kam, 1); ev.visible = false;
    cizer.setRenderTarget(film.ana); cizer.clear(); cizer.render(dunya, kam);
    // arka planı mercek bulanıklığıyla erit, sonra kuşu net çiz
    let k = film.ana; const A = film.asagi.uniforms, Y = film.yukari.uniforms; for (let i = 0; i < 4; i++) { A.t.value = k.texture; A.p.value.set(1 / k.width, 1 / k.height); A.ilk.value = 0; film.gec(film.asagi, film.z[i]); k = film.z[i]; }
    bulanik.setSize(film.z[1].width, film.z[1].height); film.kopya.uniforms.t.value = film.z[isikliMi(g) ? 1 : 3].texture; film.gec(film.kopya, bulanik); film.kopya.uniforms.t.value = bulanik.texture; cizer.setRenderTarget(film.ana); cizer.clear(); film.q.material = film.kopya; cizer.render(film.s, film.kam); cizer.clearDepth();
    kk.fov = 27; const r = dar ? 4.75 : 3.7, ax = .06 + e.x * .25 + .02 * Math.sin(zaman * .3); kk.position.set(Math.sin(ax) * r, .47 + e.y * .3, Math.cos(ax) * r); kk.lookAt(.05, dar ? .06 : .28, 0); kk.updateProjectionMatrix(); kk.updateMatrixWorld();
    konuk.kok.rotation.y = Math.PI / 2 + .30; konuk.kok.position.set(.13, 0, -.03); konuk.zarf.position.set(-.27, .088, .07); konuk.zarf.rotation.set(-.2, .22, .035); konuk.ek.uSicak.value.setRGB(.62, .36, .17).multiplyScalar(kar(.12, .55, g)); const yed = U.uIsik.value.clone(); U.uIsik.value.set(-.5, .55, -.62).normalize(); U.uIsikC.value.multiplyScalar(1.25); konuk.canlan(dt, zaman); cizer.render(sonS, kk); U.uIsik.value.copy(yed);
    film.son.uniforms.uIsi.value = Math.max(D.gecis, film.son.uniforms.uIsi.value - dt * .55); film.bitir();
  };
  // Giriş: yalnızca o saatin gökyüzü ve ağır ağır geçen bulutlar
  D.kapi = dt => {
    zaman += dt; U.uZaman.value = zaman; U.uBokeh.value = 0; U.uSis.value = .8; const h = D.sabitGunes ?? gunesYuk(Date.now(), 41.2, 28.2); isikAyarla(U, h, yol.genel); arazi.grup.visible = isik.grup.visible = ev.visible = false;
    kam.fov = 52; kam.position.set(0, 1450, 0); kam.rotation.set(.27 + .01 * Math.sin(zaman * .2), -yol.genel - .0 + .03 * Math.sin(zaman * .07), 0, 'YXZ'); kam.updateProjectionMatrix(); kam.updateMatrixWorld(); bulut.guncelle(4000 + zaman * 16, 9000 + zaman * 11, 0, kam, 0, 2.1);
    cizer.setRenderTarget(film.ana); cizer.clear(); cizer.render(dunya, kam); arazi.grup.visible = isik.grup.visible = true; film.son.uniforms.uIsi.value = D.gecis; film.bitir();
  };
  const isikliMi = g => g > .5;
  D.hazir = () => arazi.hazir();
  return D;
}
function evGolge() { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 1, 32, 32, 32); g.addColorStop(0, 'rgba(8,5,10,.7)'); g.addColorStop(1, 'rgba(8,5,10,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }
function GLSLtas() {
  return `uniform vec3 uIsik,uIsikC,uGok,uYer,uSicak;varying vec3 n,p;float hs(vec2 q){vec3 a=fract(vec3(q.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}float gn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
  void main(){vec2 q=abs(n.y)>.5?p.xz:p.xy;float k=gn(q*9.)*.4+gn(q*31.)*.35+gn(q*120.)*.25;vec3 a=vec3(.46,.41,.37)*(.72+.5*k);vec3 N=normalize(n+vec3(gn(q*60.)-.5,0.,gn(q*60.+9.)-.5)*.35);
  float yk=length(p.xz-vec2(0.,.02));float g=1.-.62*exp(-yk*yk*22.)*step(.5,n.y);vec3 c=a*(uIsikC*max(0.,dot(N,uIsik))*.4+uGok*.5*(.4+.6*max(0.,n.y))+uSicak*(n.z>.5?1.:.55))*g;c*=smoothstep(3.2,.4,abs(p.x));c*=mix(1.,(.10+.90*smoothstep(-.95,-.02,p.y)),step(.5,n.z));gl_FragColor=vec4(c,1.);}`;
}
