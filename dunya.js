// Gökyüzü, gerçek arazi (uydu + yükseklik), şehir ışıkları, bulutlar ve film rengi.
// Yerel eksen: x doğu, y yukarı, z güney; birim metre; başlangıç noktası hep kuşun altı.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.188.0/build/three.module.js';
import { VectorTile } from 'https://cdn.jsdelivr.net/npm/@mapbox/vector-tile@2.0.3/+esm';
import PbfReader from 'https://cdn.jsdelivr.net/npm/pbf@4.0.1/+esm';

export const CEVRE = 40075016.686, EX = 1.45, R = Math.PI / 180;
export const kis = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const yum = (a, b, x) => { x = kis((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const kar = (a, b, t) => a + (b - a) * t;
export const merc = (lat, lon) => [(lon + 180) / 360, (1 - Math.asinh(Math.tan(lat * R)) / Math.PI) / 2];

// ---------- Işık: o anki gerçek güneş yüksekliğine göre ----------
const KARE = [
  // güneş yüksekliği (derece), tepe, orta, ufuk, parıltı, güneş rengi, güç, gök ışığı, yer ışığı, gece, pozlama
  [32, '#2c63b0', '#7fb0dc', '#dcebf2', '#fff0c8', '#fff3de', 3.3, '#9cbde8', '#726b52', 0, .96],
  [13, '#3a6cab', '#8fb4d2', '#f3dcb4', '#ffc27a', '#ffdca8', 3.5, '#8fb0d8', '#6b6048', 0, 1.0],
  [8, '#34609f', '#9aaec6', '#fbcf98', '#ffae5c', '#ffc27e', 3.6, '#8ea6cf', '#6f5a43', 0, 1.02],
  [3.4, '#33508f', '#b391a0', '#ffb273', '#ff8a3c', '#ff9a52', 3.5, '#8f92c0', '#6e4c42', .04, 1.06],
  [.4, '#2b4180', '#94708f', '#f79a6c', '#ff6a30', '#ff7638', 2.5, '#8078ae', '#5c3f48', .3, 1.12],
  [-4, '#182a5c', '#4f5487', '#c07a80', '#c9603e', '#b9b0e0', .9, '#5a62a0', '#57404c', .74, 1.2],
  [-9, '#0a1838', '#1d3160', '#4c5680', '#4e3c50', '#a9bdf0', 1.0, '#3d4c86', '#5e4638', 1, 1.25],
  [-13, '#061029', '#102347', '#2c426a', '#203052', '#adc2f4', 1.05, '#334276', '#634833', 1, 1.28]
].map(k => k.map(v => typeof v === 'string' ? new THREE.Color(v) : v));

export function isikKur() {
  const c = () => ({ value: new THREE.Color() });
  return { uGunes: { value: new THREE.Vector3(0, .2, -1) }, uAy: { value: new THREE.Vector3(0, .2, -1) }, uIsik: { value: new THREE.Vector3(0, 1, 0) }, uIsikC: c(), uTepe: c(), uOrta: c(), uUfuk: c(), uPar: c(), uGok: c(), uYer: c(), uGece: { value: 0 }, uPoz: { value: 1 }, uZaman: { value: 0 }, uBokeh: { value: 0 }, uSis: { value: 1 } };
}
// Güneşin o andaki yüksekliği (derece)
export function gunesYuk(ms, enlem, boylam) {
  const g = ms / 864e5 - 10957.5, M = (357.529 + .98560028 * g) * R, L = (280.459 + .98564736 * g + 1.915 * Math.sin(M) + .02 * Math.sin(2 * M)) * R, e = 23.439 * R;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L)), H = ((18.697374558 + 24.06570982441908 * g) % 24 * 15 + boylam) * R - ra;
  return Math.asin(Math.sin(enlem * R) * Math.sin(dec) + Math.cos(enlem * R) * Math.cos(dec) * Math.cos(H)) / R;
}
export function isikAyarla(U, yuk, yon) {
  const h = kis(yuk, -13, 32); let i = 0; while (i < KARE.length - 2 && h < KARE[i + 1][0]) i++;
  const A = KARE[i], B = KARE[i + 1], t = kis((A[0] - h) / (A[0] - B[0])), y = h * R, az = yon - .3; // güneş hep uçuş yönünde: kanatlar arkadan aydınlansın
  U.uGunes.value.set(Math.sin(az) * Math.cos(y), Math.sin(y), -Math.cos(az) * Math.cos(y));
  const ay = kar(3, 15, 1 - yum(-13, -1, yuk)) * R, aa = yon + .24; U.uAy.value.set(Math.sin(aa) * Math.cos(ay), Math.sin(ay), -Math.cos(aa) * Math.cos(ay));
  const g = 1 - yum(-5, 0, yuk); U.uIsik.value.copy(U.uGunes.value); U.uIsik.value.y = Math.max(U.uIsik.value.y, .035); U.uIsik.value.lerp(U.uAy.value.clone().setY(.45).normalize(), g).normalize();
  const m = (u, k) => U[u].value.copy(A[k]).lerp(B[k], t);
  m('uTepe', 1); m('uOrta', 2); m('uUfuk', 3); m('uPar', 4); m('uIsikC', 5).multiplyScalar(kar(A[6], B[6], t)); m('uGok', 7); m('uYer', 8);
  U.uGece.value = kar(A[9], B[9], t); U.uPoz.value = kar(A[10], B[10], t);
}

export const GLSL = `
uniform vec3 uGunes,uAy,uIsik,uIsikC,uTepe,uOrta,uUfuk,uPar,uGok,uYer;uniform float uGece,uZaman,uSis;
vec3 gokRengi(vec3 d){
  float h=max(d.y,0.);vec2 a=normalize(d.xz+1e-5),b=normalize(uGunes.xz);float az=.5+.5*dot(a,b),s=max(dot(d,uGunes),0.);
  vec3 c=mix(uUfuk,uOrta,smoothstep(0.,.17+.12*az,h));c=mix(c,uTepe,smoothstep(.08,.62,h));
  c=mix(c,mix(uOrta,uTepe,.35),(1.-az)*(1.-az)*.75*(1.-smoothstep(0.,.5,h)));
  c+=uPar*(pow(az,5.)*exp(-h*8.)*.55+pow(s,9.)*.28+pow(s,70.)*.42+pow(s,900.)*.9);
  return c;}
vec3 sisle(vec3 c,vec3 d,float m,float y){ // hava perspektifi: uzak yerler gökyüzünün rengine karışır
  float f=1.-exp(-pow(m/30000.,1.25)*uSis);float alcak=(1.-exp(-m/7500.))*exp(-max(y,0.)/260.)*.42*uSis;f=clamp(f+alcak*(1.-f),0.,1.);
  vec3 g=gokRengi(normalize(vec3(d.x,max(d.y,0.)*.4+.012,d.z)));return mix(c,g,f);}
float hs(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float gn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
`;

// ---------- Gökyüzü ----------
function gokKur(U) {
  const m = new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false, depthTest: false,
    vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}',
    fragmentShader: GLSL + `varying vec3 d;
    float yildiz(vec3 v,float o){vec3 a=abs(v);vec2 u=a.x>a.y&&a.x>a.z?v.yz/v.x:a.y>a.z?v.xz/v.y+7.:v.xy/v.z+13.;u*=o;vec2 i=floor(u),f=fract(u)-.5;float k=hs(i);vec2 c=(vec2(hs(i+3.1),hs(i+7.7))-.5)*.7;float r=length(f-c);float par=pow(hs(i+1.7),6.);return step(.72,k)*smoothstep(.085+.07*par,.0,r)*(.16+1.5*par)*(.8+.2*sin(uZaman*(1.+3.*k)+k*40.));}
    void main(){vec3 v=normalize(d);vec3 c=gokRengi(v);
      float s=dot(v,uGunes);float ufk=smoothstep(-.012,.004,v.y);
      c+=uIsikC*(1.-uGece)*smoothstep(.99990,.99996,s)*14.*ufk;
      // ince sirüs tabakası
      if(v.y>.015){vec2 q=v.xz/(v.y+.11)*1.15+vec2(uZaman*.0012,0.);q=mat2(.8,.6,-.6,.8)*q;q.x*=.42;vec2 b=vec2(gn(q*2.),gn(q*2.+9.));float f=gn(q*1.4+b)*.5+gn(q*3.4+b*1.6)*.27+gn(q*8.+b*2.)*.14+gn(q*19.)*.07;f=smoothstep(.5,.86,f)*smoothstep(.015,.17,v.y);
        float ar=pow(max(s,0.),6.);vec3 ck=mix(uOrta*.9+uGok*.25,uPar*1.1+uIsikC*.16,.25+.6*ar);c=mix(c,ck,f*(.62-.42*uGece));}
      if(uGece>.02){float g=smoothstep(.02,.3,v.y);c+=vec3(1.,.95,.88)*(yildiz(v,46.)+yildiz(v.zxy,85.)*.55)*uGece*uGece*g*1.25;
        float ma=dot(v,uAy),gir=smoothstep(.35,.9,uGece);vec3 x=normalize(cross(uAy,vec3(0,1,0))),y=cross(x,uAy);vec2 mp=vec2(dot(v,x),dot(v,y))/.0215;float mr=length(mp);
        float leke=gn(mp*2.1+4.)*.6+gn(mp*5.+2.)*.4;c=mix(c,vec3(1.,.93,.8)*(1.75-.95*smoothstep(.42,.72,leke))*sqrt(max(0.,1.-mr*mr*.55)),smoothstep(1.,.95,mr)*gir);
        c+=vec3(.75,.8,1.)*(pow(max(ma,0.),900.)*.28+pow(max(ma,0.),60.)*.055)*gir;}
      gl_FragColor=vec4(c,1.);}`
  });
  const g = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), m); g.frustumCulled = false; g.renderOrder = -10; return g;
}

// ---------- Arazi ----------
// Kısa kopmalarda birkaç kez yeniden dener
async function getir(url, kez = 4) { for (let i = 0; ; i++) { try { const c = await fetch(url); if (c.ok) return c; if (c.status === 404 || i >= kez - 1) throw 0; } catch (e) { if (e === 0 || i >= kez - 1) throw e; } await new Promise(t => setTimeout(t, 700 * 2 ** i)); } }
// Yükseklik karosunu tuvalden geçirmeden çöz: Safari'nin parmak izi koruması tuvalden okunan pikselleri değiştirebiliyor
async function pngCoz(buf) {
  const b = new Uint8Array(buf), d = new DataView(buf), par = []; let i = 8; if (d.getUint32(16) !== 256 || b[24] !== 8 || b[25] !== 2 || b[28]) throw Error('png');
  while (i < b.length) { const n = d.getUint32(i), t = String.fromCharCode(b[i + 4], b[i + 5], b[i + 6], b[i + 7]); if (t === 'IDAT') par.push(b.subarray(i + 8, i + 8 + n)); if (t === 'IEND') break; i += n + 12; }
  const h = new Uint8Array(await new Response(new Blob(par).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()), W = 768, o = new Uint8Array(W * 256);
  for (let y = 0, p = 0; y < 256; y++) { const f = h[p++], q = y * W; for (let x = 0; x < W; x++) { const a = x > 2 ? o[q + x - 3] : 0, u = y ? o[q + x - W] : 0, c = x > 2 && y ? o[q + x - W - 3] : 0; let e = 0; if (f === 1) e = a; else if (f === 2) e = u; else if (f === 3) e = (a + u) >> 1; else if (f === 4) { const k = a + u - c, A = Math.abs(k - a), B = Math.abs(k - u), C = Math.abs(k - c); e = A <= B && A <= C ? a : B <= C ? u : c; } o[q + x] = h[p++] + e; } }
  return o;
}
const yukCoz = (p, n) => { const v = new Float32Array(65536); for (let i = 0; i < 65536; i++) v[i] = Math.max(0, p[i * n] * 256 + p[i * n + 1] + p[i * n + 2] / 256 - 32768); return v; };

export class Arazi {
  constructor(U, { izgara = 24, K = .5, enFazla = 230, maxZ = 18 } = {}) {
    Object.assign(this, { U, izgara, K, enFazla, maxZ }); this.grup = new THREE.Group(); this.dugum = new Map(); this.dem = new Map(); this.kuyruk = []; this.akan = 0; this.sayac = 0; this.S = 1; this.mx = this.my = 0;
    const n = izgara + 3, idx = []; this.n = n;
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
    this.idx = new THREE.Uint16BufferAttribute(idx, 1);
    const uv = new Float32Array(n * n * 2); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { uv[(j * n + i) * 2] = kis((i - 1) / izgara); uv[(j * n + i) * 2 + 1] = kis((j - 1) / izgara); }
    this.uv = new THREE.BufferAttribute(uv, 2);
    this.vs = `varying vec2 vU;varying vec3 vP,vN;varying float vH;uniform float uB;
      void main(){vU=uv;vN=normal;vec4 w=modelMatrix*vec4(position,1.);vH=w.y/${EX.toFixed(2)};float m=length(w.xz-cameraPosition.xz);w.y-=m*m/12742000.;vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
    this.fs = GLSL + `varying vec2 vU;varying vec3 vP,vN;varying float vH;uniform sampler2D uD;uniform float uSol;uniform vec2 uKay;
      void main(){vec3 t=texture2D(uD,vU).rgb;vec3 a=pow(t,vec3(2.2));float l=dot(a,vec3(.25,.65,.1));
        vec3 V=vP-cameraPosition;float m=length(V);V/=m;
        // renk düzeltmesi: uydunun soğuk yeşilini sıcak kır rengine çek
        a=mix(vec3(l),a,1.12);a=pow(max(a,0.),vec3(.9))*1.18;a*=mix(vec3(1.),vec3(1.1,1.,.82),.65*(1.-uGece)*(1.-smoothstep(.12,.36,uGunes.y)));
        vec2 yer=vP.xz+uKay;float ince=gn(yer*.9)*.5+gn(yer*2.3)*.5;a*=1.+(ince-.5)*.34*smoothstep(1500.,250.,m);
        vec3 N=normalize(vN);vec2 ux=dFdx(vU),uy=dFdy(vU);float ayak=max(1./200.,.7*max(length(ux),length(uy)));float mUv=length(dFdx(vP.xz))/max(length(ux),1e-7);
        vec3 k3=vec3(.25,.65,.1);float lx=dot(pow(texture2D(uD,clamp(vU+vec2(ayak,0.),0.,1.)).rgb,vec3(2.2)),k3)-dot(pow(texture2D(uD,clamp(vU-vec2(ayak,0.),0.,1.)).rgb,vec3(2.2)),k3),lz=dot(pow(texture2D(uD,clamp(vU+vec2(0.,ayak),0.,1.)).rgb,vec3(2.2)),k3)-dot(pow(texture2D(uD,clamp(vU-vec2(0.,ayak),0.,1.)).rgb,vec3(2.2)),k3);
        vec2 eg=vec2(lx,lz)/(2.*ayak*mUv)*9.;eg/=1.+1.6*length(eg);N=normalize(N-vec3(eg.x,0.,eg.y)*smoothstep(5000.,300.,m)*mix(.3,1.,smoothstep(150.,600.,m))); // evler ve ağaçlar ışık alsın
        float bg=gn(yer/900.+uZaman*.004)*.65+gn(yer/370.)*.35;float bulutG=mix(1.,.42,smoothstep(.52,.74,bg));
        float dif=max(dot(N,uIsik),0.)/max(uIsik.y,.2);
        vec3 c=a*(uIsikC*min(dif,2.2)*bulutG*.36*mix(1.,.1,uGece)+uGok*.95);
        float su=smoothstep(.9,.15,vH)*smoothstep(.985,.998,normalize(vN).y)*smoothstep(-.02,.045,t.b-t.r+.02);
        if(su>.01){vec2 w=yer*.018;float e=3.;vec2 g1=vec2(gn(w*e+uZaman*.16)-gn(w*e+vec2(.35,0.)+uZaman*.16),gn(w*e+uZaman*.16)-gn(w*e+vec2(0.,.35)+uZaman*.16))+.6*vec2(gn(w*11.-uZaman*.3)-gn(w*11.+vec2(.4,0.)-uZaman*.3),gn(w*11.-uZaman*.3)-gn(w*11.+vec2(0.,.4)-uZaman*.3));
          vec3 Ns=normalize(vec3(g1.x*.3,1.,g1.y*.3));vec3 Rf=reflect(V,Ns);Rf.y=abs(Rf.y);float fr=.04+.96*pow(1.-max(dot(-V,Ns),0.),5.);
          vec3 sc=a*.35*uGok+gokRengi(Rf)*fr+uIsikC*pow(max(dot(Rf,uIsik),0.),mix(260.,120.,uGece))*mix(2.4,1.1,uGece);c=mix(c,sc,su);}
        c=mix(c,c*vec3(.72,.82,1.18),uGece*.5);
        c=sisle(c,V,m,vP.y);gl_FragColor=vec4(c,1.);}`;
  }
  konumla(mx, my, S) { this.mx = mx; this.my = my; this.S = S; }
  demAl(z, x, y) {
    const k = z + '/' + x + '/' + y; let d = this.dem.get(k);
    if (!d) {
      d = { v: null, t: 0 }; this.dem.set(k, d);
      d.p = getir(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${k}.png`).then(r => r.arrayBuffer()).then(async f => {
        try { d.v = yukCoz(await pngCoz(f), 3); return d.v; } catch { }
        const im = await createImageBitmap(new Blob([f], { type: 'image/png' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), c = this.tuval || (this.tuval = Object.assign(document.createElement('canvas'), { width: 256, height: 256 })), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); im.close();
        d.v = yukCoz(g.getImageData(0, 0, 256, 256).data, 4); return d.v;
      }).catch(() => { d.v = new Float32Array(65536); return d.v; });
    }
    d.t = this.sayac; return d;
  }
  static ornek(v, u, w) { u = kis(u * 256 - .5, 0, 254.99); w = kis(w * 256 - .5, 0, 254.99); const i = u | 0, j = w | 0, a = u - i, b = w - j, q = j * 256 + i; return (v[q] * (1 - a) + v[q + 1] * a) * (1 - b) + (v[q + 256] * (1 - a) + v[q + 257] * a) * b; }
  // Verilen noktanın deniz seviyesinden yüksekliği (yüklenmediyse null)
  yukseklik(mx, my) { const n = 4096, x = mx * n | 0, y = my * n | 0, d = this.demAl(12, x, y); return d.v ? Arazi.ornek(d.v, mx * n - x, my * n - y) : null; }
  iste(d, oncelik) { d.t = this.sayac; d.o = oncelik; if (d.durum) return; d.durum = 1; this.kuyruk.push(d); }
  isle() {
    if (this.akan >= 14 || !this.kuyruk.length) return;
    this.kuyruk = this.kuyruk.filter(d => { if (this.sayac - d.t > 90) { d.durum = 0; return false; } return true; }); this.kuyruk.sort((a, b) => a.o - b.o);
    while (this.akan < 14 && this.kuyruk.length) { const d = this.kuyruk.shift(); this.akan++; this.yukle(d).catch(() => { d.durum = 3; setTimeout(() => { if (d.durum === 3) d.durum = 0; }, 8000); }).finally(() => { this.akan--; }); }
  }
  async yukle(d) {
    const { z, x, y } = d, dz = kis(z - 2, 5, 12), k = 1 << (z - dz), dx = Math.floor(x / k), dy = Math.floor(y / k);
    const [im, v] = await Promise.all([
      fetch(`https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}?blankTile=false`).then(r => { if (!r.ok) throw 0; return r.blob(); }).then(b => createImageBitmap(b)),
      this.demAl(dz, dx, dy).p]);
    const n = this.n, I = this.izgara, h = new Float32Array(n * n), pos = new Float32Array(n * n * 3), nor = new Float32Array(n * n * 3);
    const yer = (i, j) => Arazi.ornek(v, (x - dx * k + i / I) / k, (y - dy * k + j / I) / k) * EX;
    const lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * (y + .5) / 2 ** z))), boy = CEVRE * Math.cos(lat) / 2 ** z, ad = boy / I; let mn = 1e9, mxh = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const q = j * n + i, a = kis(i - 1, 0, I), b = kis(j - 1, 0, I), e = i === 0 || j === 0 || i === n - 1 || j === n - 1, H = yer(a, b); h[q] = H; mn = Math.min(mn, H); mxh = Math.max(mxh, H);
      pos[q * 3] = a / I; pos[q * 3 + 1] = e ? H - boy * .05 - 4 : H; pos[q * 3 + 2] = b / I;
      const N = new THREE.Vector3((yer(a - 1, b) - yer(a + 1, b)) / (2 * ad), 1, (yer(a, b - 1) - yer(a, b + 1)) / (2 * ad)); N.x *= 1.6; N.z *= 1.6; N.normalize(); nor.set([N.x, N.y, N.z], q * 3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', this.uv); g.setIndex(this.idx);
    const t = new THREE.Texture(im); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true; t.onUpdate = () => { im.close && im.close(); t.onUpdate = null; };
    const mat = new THREE.ShaderMaterial({ uniforms: { ...this.U, uD: { value: t }, uKay: this.kay || (this.kay = { value: new THREE.Vector2() }) }, vertexShader: this.vs, fragmentShader: this.fs });
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.visible = false; m.matrixAutoUpdate = false; this.grup.add(m); Object.assign(d, { mesh: m, durum: 2, mn, mxh });
  }
  guncelle(kam) {
    this.sayac++; const c = kam.position, S = this.S;
    (this.kay || (this.kay = { value: new THREE.Vector2() })).value.set((this.mx * CEVRE * .75) % 90000, (this.my * CEVRE * .75) % 90000);
    kam.updateMatrixWorld(); const kes = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(kam.projectionMatrix, kam.matrixWorldInverse)), kutu = new THREE.Box3();
    const ciz = [], bul = (z, x, y) => { const k = z + '/' + x + '/' + y; let d = this.dugum.get(k); if (!d) { d = { z, x, y, durum: 0, t: 0 }; this.dugum.set(k, d); } return d; };
    const gez = (z, x, y) => { // dönüş: bu alan çizildi mi; çizilecekler geçici listeye
      const n = 2 ** z, s = S / n, X = (x / n - this.mx) * S, Z = (y / n - this.my) * S, d = bul(z, x, y);
      const ddx = Math.max(X - c.x, 0, c.x - X - s), ddz = Math.max(Z - c.z, 0, c.z - Z - s), alt = Math.max(0, c.y - (d.mxh ?? 0)), m = Math.hypot(ddx, ddz, alt);
      kutu.min.set(X, -300 - m * m / 12e6, Z); kutu.max.set(X + s, (d.mxh ?? 700) + 60, Z + s); if (m > 130000 || !kes.intersectsBox(kutu)) return [];
      const bol = z < this.maxZ && s / m > this.K; this.iste(d, z < 11 ? z : 11 + m / 1000 + z * .1);
      if (bol) { const l = []; let tam = true; for (let i = 0; i < 4; i++) { const q = gez(z + 1, x * 2 + (i & 1), y * 2 + (i >> 1)); if (!q) { tam = false; } else l.push(...q); } if (tam) return l; }
      return d.durum === 2 ? [d] : null;
    };
    const z0 = 7, n0 = 2 ** z0, bx = Math.floor(this.mx * n0), by = Math.floor(this.my * n0);
    for (const d of this.son || []) d.mesh.visible = false;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const l = gez(z0, bx + i, by + j); if (l) ciz.push(...l); }
    for (const d of ciz) { const n = 2 ** d.z, s = S / n, e = d.mesh.matrix.elements; e[0] = s; e[5] = 1; e[10] = s; e[12] = (d.x / n - this.mx) * S; e[13] = 0; e[14] = (d.y / n - this.my) * S; d.mesh.matrixWorldNeedsUpdate = true; d.mesh.visible = true; d.t = this.sayac; }
    this.son = ciz; this.isle(); if (this.sayac % 60 === 0) this.temizle();
  }
  temizle() {
    const l = [...this.dugum.entries()].filter(([, d]) => d.durum === 2); if (l.length > this.enFazla) { l.sort((a, b) => a[1].t - b[1].t); for (const [k, d] of l.slice(0, l.length - this.enFazla)) { if (this.sayac - d.t < 30) break; this.grup.remove(d.mesh); d.mesh.geometry.dispose(); d.mesh.material.uniforms.uD.value.dispose(); d.mesh.material.dispose(); this.dugum.delete(k); } }
    if (this.dem.size > 60) for (const [k, d] of [...this.dem].sort((a, b) => a[1].t - b[1].t).slice(0, this.dem.size - 60)) if (this.sayac - d.t > 200) this.dem.delete(k);
  }
  hazir() { return !!this.son && this.son.length > 3 && this.akan + this.kuyruk.length < 6; }
}

// ---------- Şehir ışıkları: gerçek sokaklar, gerçek binalar ----------
export class Isiklar {
  constructor(U, arazi, { yari = 7000, oran = 1 } = {}) {
    Object.assign(this, { U, arazi, yari, oran }); this.grup = new THREE.Group(); this.k = new Map(); this.akan = 0; this.px = { value: 1 };
    this.mat = new THREE.ShaderMaterial({
      uniforms: { ...U, uPx: this.px }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 aR;attribute vec4 aB;varying vec3 vC;varying float vA;uniform float uPx,uGece,uZaman,uBokeh;
        void main(){vec3 p=position;float gir=smoothstep(aR.w*.55,aR.w*.55+.35,uGece);float f=1.;
          if(aB.w>0.){float t=fract(uZaman*aB.w+aR.w*7.);p=mix(position,aB.xyz,t);f=smoothstep(0.,.08,t)*smoothstep(1.,.92,t);}
          vec4 w=modelMatrix*vec4(p,1.);float m=length(w.xz-cameraPosition.xz);w.y-=m*m/12742000.;vec4 q=viewMatrix*w;gl_Position=projectionMatrix*q;
          float b=length(aR.rgb);float s=uPx*(aB.w>0.?2.6:4.2)*(.25+.85*b+.5*fract(aR.w*13.))/max(-q.z,1.);float en=uPx*.00105;vA=min(1.,(s*s)/(en*en));s=clamp(s,en,uPx*.0125);vA*=smoothstep(18.,70.,-q.z);
          float bk=uPx*.034*(.65+.7*aR.w)*smoothstep(60.,900.,m);gl_PointSize=mix(s*2.6,bk,uBokeh);vA=mix(vA,.034*(.4+b)*step(aR.w,.16+.5*smoothstep(1400.,200.,m)),uBokeh);
          float titre=.88+.12*sin(uZaman*(2.+5.*aR.w)+aR.w*90.);vC=aR.rgb*gir*f*titre*exp(-m/9500.)*(1.-smoothstep(5600.,7000.,m));if(gir*f<.004)gl_Position=vec4(2.,2.,2.,1.);}`,
      fragmentShader: `varying vec3 vC;varying float vA;uniform float uBokeh;void main(){float r=length(gl_PointCoord-.5)*2.;float y=exp(-r*r*7.)*1.+smoothstep(.42,.1,r)*1.6;float d=smoothstep(1.,.93,r)*(.62+.5*smoothstep(.55,.95,r));gl_FragColor=vec4(vC*mix(y*2.4,d*9.,uBokeh)*vA,1.);}`
    });
    this.url = getir('https://tiles.openfreemap.org/planet').then(r => r.json()).then(j => j.tiles[0]).catch(() => null);
  }
  guncelle(mx, my, S, etkin) {
    const n = 16384, bx = mx * n, by = my * n, s = S / n, r = Math.ceil(this.yari / s);
    if (etkin) { const l = []; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const x = Math.floor(bx) + i, y = Math.floor(by) + j, m = Math.hypot(x + .5 - bx, y + .5 - by) * s; if (m < this.yari && !this.k.has(x + '/' + y)) l.push([m, x, y]); } l.sort((a, b) => a[0] - b[0]); for (const [, x, y] of l) { if (this.akan >= 4) break; this.yukle(x, y); } }
    for (const [k, d] of this.k) { if (!d.m) continue; const X = (d.x - bx) * s, Z = (d.y - by) * s; d.m.position.set(X, 0, Z); d.m.updateMatrixWorld(); if (Math.hypot(X, Z) > this.yari + 4500) { this.grup.remove(d.m); d.m.geometry.dispose(); this.k.delete(k); } }
  }
  async yukle(x, y) {
    const d = { x, y, m: null }; this.k.set(x + '/' + y, d); this.akan++;
    try {
      const u = await this.url; const b = await fetch(u.replace('{z}', 14).replace('{x}', x).replace('{y}', y)).then(r => r.arrayBuffer());
      const dem = await this.arazi.demAl(12, x >> 2, y >> 2).p, vt = new VectorTile(new PbfReader(new Uint8Array(b)));
      const lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * (y + .5) / 16384))), S = CEVRE * Math.cos(lat) / 16384, P = [], C = [], B = [];
      const yuk = (u, v) => Arazi.ornek(dem, ((x & 3) + u) / 4, ((y & 3) + v) / 4) * EX;
      let tohum = (x * 73856093 ^ y * 19349663) >>> 0; const rs = () => (tohum = (tohum * 1664525 + 1013904223) >>> 0) / 4294967296;
      const koy = (u, v, h, c, g, b2 = null, hiz = 0) => { if (u < 0 || v < 0 || u >= 1 || v >= 1) return; P.push(u * S, yuk(u, v) + h, v * S); C.push(c[0] * g, c[1] * g, c[2] * g, rs()); if (b2) B.push(b2[0] * S, yuk(kis(b2[0]), kis(b2[1])) + h, b2[1] * S, hiz); else B.push(0, 0, 0, 0); };
      const bina = vt.layers.building, yolK = vt.layers.transportation, dolu = new Map(), hk = (u, v) => (u * 9 | 0) + ',' + (v * 9 | 0);
      if (bina) for (let i = 0; i < bina.length; i++) { const f = bina.feature(i), e = f.extent, h = (f.properties.render_height || 8); for (const g of f.loadGeometry()) { const p = g[0], q = g[g.length >> 1]; const u = (p.x + q.x) / 2 / e, v = (p.y + q.y) / 2 / e; dolu.set(hk(u, v), (dolu.get(hk(u, v)) || 0) + 1); const w = rs(); if (w < .62 * this.oran) koy(u, v, h * (.4 + .5 * rs()), w < .4 ? [1, .66, .34] : w < .54 ? [1, .82, .6] : [.78, .88, 1], .22 + .5 * rs() ** 2); } }
      if (yolK) for (let i = 0; i < yolK.length; i++) {
        const f = yolK.feature(i), c = f.properties.class, e = f.extent, ana = c === 'motorway' || c === 'trunk', orta = c === 'primary' || c === 'secondary' || c === 'tertiary'; if (!ana && !orta && c !== 'minor' && c !== 'service') continue; if (f.type !== 2) continue;
        const ara = (ana ? 42 : orta ? 38 : 40) / S / this.oran;
        for (const g of f.loadGeometry()) {
          let kalan = ara * rs();
          for (let j = 1; j < g.length; j++) {
            const ax = g[j - 1].x / e, ay = g[j - 1].y / e, bx = g[j].x / e, by = g[j].y / e, L = Math.hypot(bx - ax, by - ay); let t = kalan;
            for (; t < L; t += ara) { const u = ax + (bx - ax) * t / L, v = ay + (by - ay) * t / L, yog = dolu.get(hk(u, v)) || 0; if (!ana && rs() > yum(orta ? -2 : 1, orta ? 5 : 9, yog)) continue; koy(u, v, 8, ana ? [1, .62, .26] : orta ? [1, .58, .24] : [1, .7, .42], ana ? 1.05 : orta ? .85 : .5); }
            kalan = t - L;
            if ((ana || c === 'primary') && L * S > 60) { const adet = Math.min(6, L * S / (ana ? 55 : 110)); for (let q = 0; q < adet; q++) { const hz = (ana ? 24 : 12) / (L * S) * (.8 + .4 * rs()), yn = rs() < .5; koy(yn ? ax : bx, yn ? ay : by, 1.5, yn ? [1, .95, .85] : [1, .12, .06], yn ? .8 : .6, yn ? [bx, by] : [ax, ay], hz); } }
          }
        }
      }
      if (P.length && this.k.get(x + '/' + y) === d) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aR', new THREE.Float32BufferAttribute(C, 4)); g.setAttribute('aB', new THREE.Float32BufferAttribute(B, 4)); d.m = new THREE.Points(g, this.mat); d.m.frustumCulled = false; d.m.renderOrder = 2; this.grup.add(d.m); }
    } catch { d.hata = 1; setTimeout(() => this.k.get(x + '/' + y) === d && this.k.delete(x + '/' + y), 8000); } finally { this.akan--; }
  }
}

// ---------- Bulutlar ----------
export async function bulutKur(U, enFazla = 190) {
  // <img> yerine bitmap: bazı telefon tarayıcılarının karanlık modu <img> renklerini değiştiriyor
  const al = f => getir(new URL(f, import.meta.url).href).then(r => r.blob()).then(b => createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })).then(im => { const t = new THREE.Texture(im); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; t.needsUpdate = true; return t; });
  const [ta, tb, tc] = await Promise.all(['bulut-a.webp', 'bulut-b.webp', 'bulut-c.webp'].map(al));
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const A = new THREE.InstancedBufferAttribute(new Float32Array(enFazla * 4), 4), Bb = new THREE.InstancedBufferAttribute(new Float32Array(enFazla * 4), 4); A.setUsage(THREE.DynamicDrawUsage); Bb.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', A); g.setAttribute('iB', Bb);
  const m = new THREE.ShaderMaterial({
    uniforms: { ...U, tA: { value: ta }, tB: { value: tb }, tC: { value: tc } }, transparent: true, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec4 iA,iB;varying vec2 vU;varying vec3 vW,vR,vF;varying float vA;
      void main(){vec3 c=iA.xyz;vec3 f=normalize(cameraPosition-c);vec3 r=normalize(cross(vec3(0,1,0),f));vec3 u=normalize(cross(f,r));u=normalize(mix(u,vec3(0,1,0),.55));
        vec3 w=c+(r*position.x*iB.y+u*position.y)*iA.w;float m=length(w.xz-cameraPosition.xz);w.y-=m*m/12742000.;vW=w;vR=r*iB.y;vF=f;float i=iB.x;vU=(vec2(mod(i,3.),1.-floor(i/3.))+position.xy*.5+.5)/vec2(3.,2.);vU.y=1.-vU.y;vA=iB.z;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: GLSL + `varying vec2 vU;varying vec3 vW,vR,vF;varying float vA;uniform sampler2D tA,tB,tC;
      void main(){float al=texture2D(tC,vU).r*vA;if(al<.004)discard;vec3 a=texture2D(tA,vU).rgb,b=texture2D(tB,vU).rgb;a*=a;b*=b;
        vec3 V=vW-cameraPosition;float m=length(V);V/=m;vec3 L=vec3(dot(uIsik,vR),uIsik.y,dot(uIsik,vF));vec3 k=L*L;
        float dog=k.x*(L.x>0.?a.r:b.r)+k.y*(L.y>0.?a.g:b.g)+k.z*(L.z>0.?b.b:a.b);
        float ileri=pow(max(dot(V,uIsik),0.),8.);vec3 c=uIsikC*dog*(.44+.62*ileri*(1.-uGece))*mix(1.,.34,uGece);
        c+=uGok*(.10+.62*a.g)*mix(1.,.62,uGece)+uYer*b.g*mix(.35,.8,uGece)+uPar*.05*(1.-uGece);
        c=sisle(c,V,m,900.);gl_FragColor=vec4(c*al,al);}`
  });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 5;
  const h = (x, y, s) => { let q = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s, 1274126177); q = Math.imul(q ^ (q >>> 13), 1103515245); return ((q ^ (q >>> 16)) >>> 0) / 4294967296; };
  const KAT = [ // hücre, yarıçap, olasılık, alt/üst yükseklik, en küçük/büyük boy, saydamlık
    { c: 9500, r: 6, p: .5, y0: 1500, y1: 2300, s0: 2200, s1: 4600, a: .95 }, { c: 2700, r: 6, p: .3, y0: 760, y1: 1150, s0: 380, s1: 950, a: .97 },
    { c: 2100, r: 3, p: .2, y0: 150, y1: 290, s0: 150, s1: 330, a: .85 }, { c: 520, r: 2, p: .34, y0: 330, y1: 560, s0: 34, s1: 90, a: .5 }];
  o.guncelle = (ex, ey, zemin, kam, seyrek, kat = 1) => {
    const l = [];
    KAT.forEach((K, q) => {
      if (q > 1 && seyrek > .01 && Math.random() < 0) return; const cx = Math.floor(ex / K.c), cy = Math.floor(ey / K.c);
      for (let j = -K.r; j <= K.r; j++) for (let i = -K.r; i <= K.r; i++) {
        const X = cx + i, Y = cy + j; if (h(X, Y, q + 1) > K.p * kat) continue; const w = U.uZaman.value * 1.6;
        const x = (X + h(X, Y, q + 11)) * K.c - ex + w, z = (Y + h(X, Y, q + 21)) * K.c - ey, b = kar(K.s0, K.s1, h(X, Y, q + 31) ** 1.6), y = zemin + kar(K.y0, K.y1, h(X, Y, q + 41));
        const m = Math.hypot(x - kam.position.x, z - kam.position.z, y - kam.position.y); let a = K.a * (1 - yum(K.c * (K.r - 1.6), K.c * (K.r - .4), Math.hypot(x, z))) * yum(b * .25, b * (q === 3 ? 1.6 : 1.1), m); if (q > 1) a *= 1 - seyrek; if (a > .01) l.push([m, x, y, z, b, h(X, Y, q + 51) * 6 | 0, h(X, Y, q + 61) < .5 ? -1 : 1, a]);
      }
    });
    l.sort((a, b) => a[0] - b[0]); if (l.length > enFazla) l.length = enFazla; l.reverse();
    l.forEach((v, i) => { A.setXYZW(i, v[1], v[2], v[3], v[4]); Bb.setXYZW(i, v[5], v[6], v[7], 0); }); g.instanceCount = l.length; A.needsUpdate = Bb.needsUpdate = true;
  };
  return o;
}

// ---------- Film: parlama, renk, gren ----------
export class Film {
  constructor(cizer, U) {
    this.c = cizer; this.U = U; const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    this.ana = new THREE.WebGLRenderTarget(4, 4, { ...o, depthBuffer: true, samples: 4 }); this.z = Array.from({ length: 6 }, () => new THREE.WebGLRenderTarget(4, 4, o)); this.y = Array.from({ length: 5 }, () => new THREE.WebGLRenderTarget(4, 4, o));
    this.kam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.s = new THREE.Scene(); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.s.add(this.q);
    const vs = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', M = (f, un) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: 'varying vec2 u;' + f, uniforms: un, depthTest: false, depthWrite: false });
    this.asagi = M(`uniform sampler2D t;uniform vec2 p;uniform float ilk;vec3 a(vec2 d){vec3 c=min(texture2D(t,u+d*p).rgb,vec3(24.));return ilk>.5?c/(1.+max(c.r,max(c.g,c.b))*.18):c;}void main(){vec3 c=a(vec2(0.))*.25+(a(vec2(-1.))+a(vec2(1.))+a(vec2(1.,-1.))+a(vec2(-1.,1.)))*.125+(a(vec2(2.,0.))+a(vec2(-2.,0.))+a(vec2(0.,2.))+a(vec2(0.,-2.)))*.0625;gl_FragColor=vec4(c,1.);}`, { t: { value: null }, p: { value: new THREE.Vector2() }, ilk: { value: 0 } });
    this.yukari = M(`uniform sampler2D t,b;uniform vec2 p;uniform float k;void main(){vec3 c=vec3(0.);for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)c+=texture2D(t,u+vec2(i,j)*p).rgb*(i==0?2.:1.)*(j==0?2.:1.);gl_FragColor=vec4(texture2D(b,u).rgb+c/16.*k,1.);}`, { t: { value: null }, b: { value: null }, p: { value: new THREE.Vector2() }, k: { value: .9 } });
    this.son = M(`uniform sampler2D t,b;uniform float uPoz,uZaman,uKarart,uIsi,uBlm;uniform vec2 o;
      vec3 aces(vec3 x){x=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*x;}
      float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      void main(){vec2 k=u-.5;float r=dot(k*vec2(min(o.x,1.),min(o.y,1.)),k);vec3 c;vec2 s=k*r*.006;c.r=texture2D(t,u-s).r;c.g=texture2D(t,u).g;c.b=texture2D(t,u+s).b;
        vec3 bl=texture2D(b,u).rgb/4.7;c=mix(c,bl,uBlm);c*=uPoz*(1.-r*.75);c=aces(c*1.5);c=mix(c,c*c*(3.-2.*c),.30);c=clamp(c,0.,1.);
        float l=dot(c,vec3(.3,.6,.1));c=mix(vec3(l),c,1.14);c+=vec3(.006,.006,.014)*(1.-l)*(1.-l);c=mix(c,vec3(1.,.93,.82),uIsi);
        c=pow(max(c,0.),vec3(1./2.2));c+=(h(gl_FragCoord.xy+fract(uZaman)*97.)-.5)*.02;gl_FragColor=vec4(c*(1.-uKarart),1.);}`, { t: { value: null }, b: { value: null }, uPoz: U.uPoz, uZaman: U.uZaman, uKarart: { value: 0 }, uIsi: { value: 0 }, uBlm: { value: .2 }, o: { value: new THREE.Vector2(1, 1) } });
    this.kopya = M('uniform sampler2D t;void main(){gl_FragColor=texture2D(t,u);}', { t: { value: null } });
  }
  boyut(w, h, ornek) { if (this.ana.samples !== ornek) { this.ana.dispose(); this.ana.samples = ornek; } this.ana.setSize(w, h); let a = w, b = h; for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.z[i].setSize(a, b); if (i < 5) this.y[i].setSize(a, b); } this.son.uniforms.o.value.set(w / h, h / w); }
  gec(m, hedef) { this.q.material = m; this.c.setRenderTarget(hedef); this.c.render(this.s, this.kam); }
  bitir() {
    let k = this.ana; const A = this.asagi.uniforms, Y = this.yukari.uniforms;
    for (let i = 0; i < 6; i++) { A.t.value = k.texture; A.p.value.set(1 / k.width, 1 / k.height); A.ilk.value = i ? 0 : 1; this.gec(this.asagi, this.z[i]); k = this.z[i]; }
    for (let i = 4; i >= 0; i--) { Y.t.value = k.texture; Y.b.value = this.z[i].texture; Y.p.value.set(1 / k.width, 1 / k.height); this.gec(this.yukari, this.y[i]); k = this.y[i]; }
    // zincirde biriken katman sayısına böl
    this.son.uniforms.t.value = this.ana.texture; this.son.uniforms.b.value = k.texture; this.gec(this.son, null);
  }
}
export { THREE, gokKur };
