// Beyaz güvercin. Kanat tek bir esnek yüzey gibi bükülür (gölgelendiricide),
// ince tüyler arkadan gelen ışığı geçirir. Kuş -Z yönüne bakar.
import { THREE, GLSL } from './dunya.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), yum = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

class Ag { // tek çizimlik ağ
  constructor() { this.p = []; this.n = []; this.u = []; this.b = []; this.i = []; }
  // b: [açıklık (kanat değilse -1), incelik, tüy dokusu türü, gölge]
  ekle(pos, uv, ek, ix, nor) { const o = this.p.length / 3; this.p.push(...pos); this.u.push(...uv); this.b.push(...ek); this.n.push(...nor); for (const k of ix) this.i.push(k + o); }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('aB', new THREE.Float32BufferAttribute(this.b, 4)); g.setIndex(this.i); return g; }
}
function normaller(pos, ix) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); return [...g.attributes.normal.array]; }

function govdeEkle(ag, kes, { tur = 2, golge = () => 1, N = 64, M = 36 } = {}) {
  const yol = new THREE.CatmullRomCurve3(kes.map(p => V(0, p[1], p[0])), false, 'centripetal'), pos = [], uv = [], ek = [], ix = [];
  const al = (t, k) => { const f = t * (kes.length - 1), i = Math.min(kes.length - 2, f | 0), u = f - i, P = j => kes[Math.max(0, Math.min(kes.length - 1, j))][k], a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2); return Math.max(.002, .5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u)); };
  const ileri = kes[0][0] < kes[kes.length - 1][0];
  for (let i = 0; i <= N; i++) {
    const t = i / N, c = yol.getPoint(t), T = yol.getTangent(t), up = V(0, 1, 0).addScaledVector(T, -T.y).normalize(), rx = al(t, 2), ry = al(t, 3);
    for (let j = 0; j <= M; j++) { const a = j / M * Math.PI * 2, p = c.clone().addScaledVector(up, Math.cos(a) * ry * (Math.cos(a) < 0 ? 1.06 : .97)); p.x += Math.sin(a) * rx; pos.push(p.x, p.y, p.z); uv.push(j / M, t); ek.push(-1, 0, tur, golge(t, a)); if (i < N && j < M) { const q = i * (M + 1) + j; ileri ? ix.push(q, q + M + 1, q + 1, q + 1, q + M + 1, q + M + 2) : ix.push(q, q + 1, q + M + 1, q + 1, q + M + 2, q + M + 1); } }
  }
  const n = normaller(pos, ix); for (let i = 0; i <= N; i++) { const a = i * (M + 1) * 3, b = a + M * 3, v = V(n[a] + n[b], n[a + 1] + n[b + 1], n[a + 2] + n[b + 2]).normalize(); n[a] = n[b] = v.x; n[a + 1] = n[b + 1] = v.y; n[a + 2] = n[b + 2] = v.z; }
  ag.ekle(pos, uv, ek, ix, n);
}

// Tek tüy. Kök `k`, açı `a` (0 geriye, artı dışarıya), kanatta x = açıklık
function tuyEkle(ag, o) {
  const { k, a, boy, en, y0 = 0, kavis = .05, asim = 0, yan = 1, ince = 1, gol = 1, uc = .82, esnek = true, egim = 0, donus = 0, m = null } = o, B = 9, E = 4, pos = [], uv = [], ek = [], ix = [];
  const s = Math.sin(a), c = Math.cos(a);
  for (let i = 0; i <= B; i++) for (let j = 0; j <= E; j++) {
    const t = i / B, u = j / E * 2 - 1, g = en * .5 * Math.min(1, .34 + 2.6 * t) * (t > uc ? Math.sqrt(Math.max(0, 1 - ((t - uc) / (1 - uc)) ** 2)) : 1), x = u * g * (1 + asim * u), l = t * boy, w = asim * .16 * boy * t * t;
    let q = V(k.x + (s * l + c * (x + w)), k.y + y0 - kavis * boy * t * t + egim * l - .16 * g * u * u + donus * x, k.z + (c * l - s * (x + w)));
    if (m) q = V(x + w, -kavis * boy * t * t - .16 * g * u * u, l).applyMatrix4(m);
    pos.push(q.x * yan, q.y, q.z); uv.push(u, t); ek.push(esnek ? Math.max(0, q.x) : -1, ince * (.35 + .65 * t), 1, gol * (.62 + .38 * yum(0, .35, t)));
    if (i < B && j < E) { const e = i * (E + 1) + j; yan > 0 ? ix.push(e, e + E + 1, e + 1, e + 1, e + E + 1, e + E + 2) : ix.push(e, e + 1, e + E + 1, e + 1, e + E + 2, e + E + 1); }
  }
  ag.ekle(pos, uv, ek, ix, normaller(pos, ix));
}

const MALZEME = (U, ek) => new THREE.ShaderMaterial({
  uniforms: { ...U, ...ek }, side: THREE.DoubleSide,
  vertexShader: `attribute vec4 aB;varying vec3 vN,vP;varying vec2 vU;varying vec3 vE;uniform float uFaz,uGuc,uFren,uZaman;
    float aci(float s){float k=clamp(s/1.25,0.,1.);float suz=.34-.62*k*k+.10*k+.02*sin(uZaman*1.3-k*2.);float g=uGuc*((.10+(.50+.62*k)*sin(uFaz-1.5*k)))+uFren*.25;return suz*(1.-.6*uGuc)+g;}
    void main(){vec3 p=position,n=normal;vU=uv;vE=aB.yzw;
      if(aB.x>=0.){float sg=p.x<0.?-1.:1.,s=abs(p.x),X=0.,Y=0.,d=s/9.;float yk=max(0.,cos(uFaz))*uGuc;
        for(int i=0;i<9;i++){float m=(float(i)+.5)*d;float t=aci(m);float kis=1.-.24*yk*smoothstep(.35,.7,m);X+=cos(t)*d*kis;Y+=sin(t)*d*kis;}
        float t=aci(s),k=clamp(s/1.25,0.,1.);float bur=uGuc*.42*cos(uFaz-1.4*k)*k-uFren*.3;float z=p.z-.02;float y=p.y-z*sin(bur)*.8;z=z*mix(1.,cos(bur),.8)+.02+yk*.26*smoothstep(.4,1.2,s)-.03*uGuc*k*(1.-yk);
        p=vec3(sg*(X-sin(t)*y),Y+cos(t)*y,z);n=normalize(vec3(sg*(cos(t)*n.x*sg-sin(t)*n.y),sin(t)*n.x*sg+cos(t)*n.y,n.z+n.y*sin(bur)*.8));
        p.x+=sg*.075;p.y+=.055;p.z-=.15;}
      vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;vN=mat3(modelMatrix)*n;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: GLSL + `varying vec3 vN,vP;varying vec2 vU;varying vec3 vE;uniform float uGolge,uKenar;uniform vec3 uSicak;
    void main(){vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;vec3 W=normalize(cameraPosition-vP);vec3 al=vec3(.93,.925,.915);float ao=vE.z;
      if(vE.y<1.5){ // tüy: sap, kılcıklar, kenar
        float u=abs(vU.x),t=vU.y,fw=fwidth(vU.x);float sap=smoothstep(.075+fw,.02,u)*(1.-t*.8);float kl=sin((t*62.+u*13.))*.5+.5;float yk=1.-smoothstep(.004,.03,fwidth(t));al*=1.-.075*kl*yk*smoothstep(.04,.2,u);al*=1.-.10*sap;al*=1.-.17*smoothstep(.55,1.,u)*(1.-.5*t);N=normalize(N+W*0.+vec3(vU.x*.16,0.,0.));
      }else if(vE.y<2.5){ // gövde: üst üste binen küçük tüyler
        vec2 q=vec2(vU.x*64.,vU.y*62.);q+=(vec2(gn(vU*vec2(40.,40.)),gn(vU*vec2(40.,40.)+7.))-.5)*1.1;float s=floor(q.y);q.x+=mod(s,2.)*.5;vec2 f=vec2(fract(q.x)-.5,fract(q.y));float r=length(vec2(f.x*1.05,f.y-.18));float o=smoothstep(.36,.80,r);float yk=1.-smoothstep(.15,.6,fwidth(q.y));al*=1.-.04*o*yk;float k=gn(vU*vec2(180.,90.))*.6+gn(vU*vec2(60.,30.))*.4;al*=.96+.07*k*yk;N=normalize(N+vec3((gn(vU*vec2(70.,60.))-.5)*.22,(gn(vU*vec2(60.,75.)+5.)-.5)*.16,(f.y-.5)*.045)*yk);
      }
      float nl=dot(N,uIsik);float sar=max(0.,(nl+.32)/1.32);sar*=sar;float ince=vE.x*step(vE.y,1.5);
      float gec=max(0.,-nl)*.62+.20;float karsi=pow(max(dot(-W,uIsik),0.),3.);
      vec3 c=al*uIsikC*sar*ao*.40*uGolge;
      c+=al*uIsikC*vec3(1.,.80,.60)*ince*gec*(.17+.42*karsi)*uGolge;
      vec3 or=mix(uYer*.8,mix(uUfuk,uGok,.62),N.y*.5+.5);c+=al*or*(.50+.5*ao)*.74*ao;
      float fr=pow(1.-max(dot(N,W),0.),3.2);c+=(uIsikC*(.10+.50*karsi)+uUfuk*.16)*fr*uKenar*(.4+.6*ao);
      c+=uSicak*(.35+.65*max(0.,-N.y))*al*ao;
      gl_FragColor=vec4(c,1.);}`
});

const DUZ = (U, renk, par = 0) => new THREE.ShaderMaterial({ uniforms: { ...U, r: { value: new THREE.Color(renk) }, g: { value: par } }, vertexShader: 'varying vec3 n,p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;n=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: GLSL + 'varying vec3 n,p;uniform vec3 r;uniform float g;void main(){vec3 N=normalize(n),W=normalize(cameraPosition-p);float d=max(0.,dot(N,uIsik)*.7+.3);vec3 c=r*(uIsikC*d*.4+mix(uYer,uGok,N.y*.5+.5)*.8);vec3 H=normalize(uIsik+W);c+=g*(uIsikC*pow(max(dot(N,H),0.),90.)*1.6+gokRengi(reflect(-W,N))*(.05+.5*pow(1.-max(dot(N,W),0.),4.)));gl_FragColor=vec4(c,1.);}' });

function kafa(U, grup, y, z, egim) {
  const k = new THREE.Group(); k.position.set(0, y, z); k.rotation.x = egim; const siyah = DUZ(U, 0x070505, 1), pembe = DUZ(U, 0xb5605a), gaga = DUZ(U, 0xa9796c, .25), mum = DUZ(U, 0xe9dcd8);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.0105, 18, 14), siyah); e.scale.x = .55; e.position.set(s * .0545, .013, -.022); k.add(e); const h = new THREE.Mesh(new THREE.TorusGeometry(.0108, .0014, 8, 24), pembe); h.position.set(s * .0565, .013, -.022); h.rotation.set(0, Math.PI / 2 + s * .16, 0); k.add(h); }
  const gs = [[0, .0165, .0145], [.018, .0125, .0125], [.040, .0092, .0098], [.056, .006, .0075], [.066, .0018, .0026]], P = [], I = [], M = 14;
  gs.forEach(([l, a, b], i) => { for (let j = 0; j <= M; j++) { const q = j / M * Math.PI * 2; P.push(Math.sin(q) * a, Math.cos(q) * b - .012 - l * l * 2.6, -.066 - l); if (i < gs.length - 1 && j < M) { const e = i * (M + 1) + j; I.push(e, e + 1, e + M + 1, e + 1, e + M + 2, e + M + 1); } } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const gm = new THREE.Mesh(g, gaga); gm.material.side = THREE.DoubleSide; k.add(gm);
  const c = new THREE.Mesh(new THREE.SphereGeometry(.0085, 12, 10), mum); c.scale.set(1.25, .62, 1.3); c.position.set(0, .002, -.076); k.add(c); grup.add(k); return k;
}

function zarf(U, sicak = { value: new THREE.Color(0) }) { // küçük, krem rengi, kırmızı mum mühürlü
  const g = new THREE.Group(), sekil = new THREE.Mesh(new THREE.BoxGeometry(.165, .112, .007), DUZ(U, 0xe8d9ba)), c = document.createElement('canvas'); c.width = 384; c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#efe2c6'; x.fillRect(0, 0, 384, 256); for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${Math.random() < .5 ? '120,90,50' : '255,250,235'},.05)`; x.fillRect(Math.random() * 384, Math.random() * 256, 2 + Math.random() * 5, 1); }
  const golge = (p, r) => { x.save(); x.shadowColor = 'rgba(70,45,20,.5)'; x.shadowBlur = 9; x.shadowOffsetY = 3; x.fillStyle = r; x.beginPath(); p.forEach((q, i) => i ? x.lineTo(...q) : x.moveTo(...q)); x.fill(); x.restore(); };
  golge([[0, 256], [192, 118], [384, 256]], '#ecdfc2'); golge([[0, 0], [192, 156], [384, 0]], '#f3e8cf');
  x.save(); x.shadowColor = 'rgba(50,10,10,.55)'; x.shadowBlur = 8; x.shadowOffsetY = 3; const gr = x.createRadialGradient(182, 136, 4, 192, 148, 34); gr.addColorStop(0, '#d8303a'); gr.addColorStop(1, '#8a0d18'); x.fillStyle = gr; x.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * 6.283, r = 31 + 2.4 * Math.sin(a * 5) + 1.6 * Math.sin(a * 9 + 1); x.lineTo(192 + Math.cos(a) * r, 148 + Math.sin(a) * r); } x.fill(); x.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.ShaderMaterial({ uniforms: { ...U, t: { value: t }, uSicak: sicak }, vertexShader: 'varying vec3 n;varying vec2 u;void main(){u=uv;n=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: GLSL + 'varying vec3 n;varying vec2 u;uniform sampler2D t;uniform vec3 uSicak;void main(){vec3 N=normalize(n),a=texture2D(t,u).rgb;float d=dot(N,uIsik);gl_FragColor=vec4(a*(uIsikC*(max(0.,d*.75+.25)*.4+max(0.,-d)*.12*vec3(1.,.8,.55))+mix(uYer,uGok,N.y*.5+.5)*.95+uSicak*1.5),1.);}' });
  g.add(sekil); for (const s of [1, -1]) { const y = new THREE.Mesh(new THREE.PlaneGeometry(.165, .112), m); y.position.z = s * .0037; if (s < 0) y.rotation.y = Math.PI; g.add(y); } return g;
}

// İpek kurdele: boyundan arkaya uzanan, rüzgârda dalgalanan iki uç
function kurdele(U, ek, { boy = 1.15, en = .034, faz = 0 }) {
  const N = 60, P = [], uv = [], I = []; for (let i = 0; i <= N; i++) for (const s of [-1, 0, 1]) { P.push(s * en * .5, 0, i / N * boy); uv.push(s, i / N); } for (let i = 0; i < N; i++) for (const k of [0, 1]) { const q = i * 3 + k; I.push(q, q + 3, q + 1, q + 1, q + 3, q + 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(I);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...U, ...ek, f: { value: faz } }, side: THREE.DoubleSide,
    vertexShader: `varying vec3 vP;varying vec2 vU;uniform float uZaman,f,uRuz;vec3 yer(float t,float s){float z=t*${boy.toFixed(2)},k=smoothstep(0.,.35,t);float w=uZaman*4.6+f;vec3 p=vec3((sin(z*5.2-w)*.075+sin(z*9.+f*3.-w*1.45)*.03)*k+f*.05*t,(sin(z*4.1-w*.83+1.)*.095+sin(z*8.3-w*1.3)*.03)*k+.13*k*(1.-.5*t)-.30*t*t*(1.-uRuz),z*mix(.55,1.,uRuz));float b=sin(z*3.4-w*.7+f)*1.15*k+f*.3;p+=vec3(cos(b),sin(b),0.)*s*${(en / 2).toFixed(4)}*(1.-.0*t);return p;}
      void main(){vU=uv;vec4 w=modelMatrix*vec4(yer(uv.y,uv.x),1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: GLSL + `varying vec3 vP;varying vec2 vU;void main(){vec3 N=normalize(cross(dFdx(vP),dFdy(vP))),W=normalize(cameraPosition-vP);if(dot(N,W)<0.)N=-N;float d=dot(N,uIsik);vec3 a=vec3(.36,.008,.016);if(vU.y>.955+.04*abs(vU.x))discard;vec3 H=normalize(uIsik+W);vec3 c=a*(uIsikC*(max(0.,d)*.5+max(0.,-d)*.42+.03)+mix(uYer,uGok,N.y*.5+.5)*.85);c+=uIsikC*vec3(1.,.45,.4)*pow(max(dot(N,H),0.),22.)*.16;c*=1.-.25*smoothstep(.75,1.,abs(vU.x));gl_FragColor=vec4(c,1.);}` }));
  m.frustumCulled = false; return m;
}

export function ucanGuvercin(U) {
  const ek = { uFaz: { value: 0 }, uGuc: { value: 0 }, uFren: { value: 0 }, uGolge: { value: 1 }, uKenar: { value: 1 }, uRuz: { value: 1 }, uSicak: { value: new THREE.Color(0) } }, ag = new Ag();
  govdeEkle(ag, [[-.612, .088, .006, .006], [-.598, .09, .034, .036], [-.56, .096, .057, .059], [-.51, .096, .063, .065], [-.455, .082, .062, .067], [-.385, .062, .072, .078], [-.29, .036, .100, .104], [-.17, .018, .120, .122], [-.03, .012, .121, .114], [.12, .014, .100, .086], [.27, .020, .070, .052], [.42, .024, .038, .024], [.54, .026, .014, .008]], { golge: (t, a) => 1 - .22 * yum(.35, .55, t) * yum(.2, .9, Math.abs(Math.sin(a))) * (Math.cos(a) > -.2 ? 1 : .4) });
  // Kanat hattı: omuz → bilek öne, sonra uca doğru geri
  const hat = s => V(s, .012 * Math.sin(Math.min(1, s / .6) * Math.PI), -.02 - .20 * Math.sin(Math.min(1, s / .46) * 1.35) * Math.min(1, s / .1 + .3) + .52 * Math.pow(Math.max(0, s - .38), 1.55));
  for (const yan of [-1, 1]) {
    const N = 25; for (let i = 0; i < N; i++) { // uçuş tüyleri
      const u = i / (N - 1), el = yum(.42, 1, u), s = .02 + .66 * Math.pow(u, .93), k = hat(s); k.z += .052 * (1 - .6 * el);
      const a = -.05 + .16 * u + 1.18 * Math.pow(Math.max(0, (u - .40) / .60), 1.35), boy = u < .42 ? .37 + .03 * Math.sin(u * 6) : .39 + .25 * Math.sin(Math.min(1, (u - .42) / .50) * 1.62) - .05 * yum(.9, 1, u);
      tuyEkle(ag, { k, a, boy, en: u < .45 ? .105 : .102 - .03 * el, y0: -.004 - i * .0006, kavis: .075 - .035 * el, asim: .16 * el, yan, uc: u < .5 ? .84 : .74, gol: .95, donus: -.03 }); }
    const sira = [[.27, .09, .001, 24, .86, .05], [.205, .082, .007, 24, .9, .04], [.150, .072, .0125, 25, .94, .028], [.105, .062, .0175, 26, .98, .014], [.072, .05, .0215, 28, 1, .0]];
    for (const [boy, en, y, n, gol, geri] of sira) for (let i = 0; i < n; i++) { const u = i / (n - 1), s = .0 + .70 * u, k = hat(s); k.z += geri; const a = -.03 + .14 * u + 1.05 * Math.pow(Math.max(0, (u - .40) / .60), 1.45); tuyEkle(ag, { k, a, boy: boy * (1 - .25 * yum(.7, 1, u)), en: en * (1 - .25 * u), y0: y * (1 - .45 * u) - i * .0002, kavis: .13, yan, ince: .55, gol, uc: .7 }); }
    { // hücum kenarı: tüylerin önünü yuvarlatan ince dolgu
      const n = 30, M = 10, P = [], uv = [], e = [], I = []; for (let i = 0; i <= n; i++) { const s = i / n * .80, k = hat(Math.min(s, .74)); const r = (.040 * (1 - s / .95) + .006) * Math.min(1, .6 + s * 4); for (let j = 0; j <= M; j++) { const a = j / M * Math.PI * 2; P.push(yan * s, k.y + .006 + Math.sin(a) * r * .55, k.z + .014 + Math.cos(a) * r * 1.0 + (s > .74 ? (s - .74) * .9 : 0)); uv.push(j / M * .4, s * 1.2); e.push(s, .1, 2, 1); if (i < n && j < M) { const q = i * (M + 1) + j; yan > 0 ? I.push(q, q + 1, q + M + 1, q + 1, q + M + 2, q + M + 1) : I.push(q, q + M + 1, q + 1, q + 1, q + M + 1, q + M + 2); } } } ag.ekle(P, uv, e, I, normaller(P, I)); }
    for (let i = 0; i < 16; i++) { const t = i / 15, m = new THREE.Matrix4().compose(V(yan * (.06 + .03 * Math.sin(t * 3.1)), .125 - .03 * t - .018 * (i % 2), -.24 + .34 * t), new THREE.Quaternion().setFromEuler(new THREE.Euler(.02 + .06 * t, yan * .32, yan * -.42, 'YXZ')), V(1, 1, 1)); tuyEkle(ag, { k: V(0, 0, 0), a: 0, boy: .2, en: .1, kavis: .1, yan: 1, ince: .3, esnek: false, gol: 1, uc: .6, m }); }
  }
  for (let i = 0; i < 12; i++) { const u = (i - 5.5) / 5.5; tuyEkle(ag, { k: V(u * .028, .03 - Math.abs(u) * .012, .33), a: u * .36, boy: .47 - .03 * Math.abs(u), en: .092, kavis: .02, yan: 1, esnek: false, gol: .95, uc: .84 }); }
  for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) { const u = (i - 4) / 4; tuyEkle(ag, { k: V(u * .034, .043 + r * .008 - Math.abs(u) * .014, .27 - r * .07), a: u * .3, boy: .24, en: .085, kavis: .05, yan: 1, esnek: false, ince: .5, uc: .7 }); }
  const kok = new THREE.Group(), ic = new THREE.Group(); kok.add(ic); const g = new THREE.Mesh(ag.geo(), MALZEME(U, ek)); g.frustumCulled = false; ic.add(g); kafa(U, ic, .092, -.545, .02);
  const halka = new THREE.Mesh(new THREE.TorusGeometry(.0705, .0075, 8, 40), DUZ(U, 0x8f0a14, .15)); halka.scale.set(1, 1.04, 2.2); halka.position.set(0, .066, -.41); halka.rotation.x = -.3; ic.add(halka);
  const k1 = kurdele(U, ek, { boy: 1.25, faz: .6 }), k2 = kurdele(U, ek, { boy: .98, faz: -1.1 }); for (const k of [k1, k2]) { k.position.set(0, .152, -.395); ic.add(k); }
  const z = zarf(U); const as = new THREE.Group(); as.position.set(0, -.012, -.392); z.position.y = -.088; as.add(z); const ip = DUZ(U, 0x8f0a14); for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.0022, .0022, .062, 6), ip); c.position.set(s * .022, -.016, 0); c.rotation.z = s * .72; as.add(c); } ic.add(as);
  for (const s of [-1, 1]) { const a = new THREE.Mesh(new THREE.CapsuleGeometry(.0075, .075, 4, 8), DUZ(U, 0xa9524e)); a.rotation.x = Math.PI / 2 - .16; a.position.set(s * .032, -.066, .19); a.scale.setScalar(.8); ic.add(a); }
  let faz = 0;
  return { kok, ek, canlan(dt, t, guc, fren = 0) { faz += dt * (7.2 + 2.6 * guc + 7 * fren); ek.uFaz.value = faz; ek.uGuc.value = Math.max(guc, fren); ek.uFren.value = fren; ic.position.y = -.055 * ek.uGuc.value * Math.sin(faz - .5); ic.rotation.x = .02 * Math.sin(t * .8) + .03 * ek.uGuc.value * Math.cos(faz); as.rotation.x = .62 + .1 * Math.sin(t * 3.3) + .06 * Math.cos(faz) * guc; as.rotation.z = .12 * Math.sin(t * 2.1); } };
}

// ---------- Konmuş güvercin ----------
export function konmusGuvercin(U) {
  const ek = { uFaz: { value: 0 }, uGuc: { value: 0 }, uFren: { value: 0 }, uGolge: { value: 1 }, uKenar: { value: 1.5 }, uRuz: { value: .12 }, uSicak: { value: new THREE.Color(0) } }, ag = new Ag();
  govdeEkle(ag, [[.47, .118, .014, .010], [.37, .142, .046, .034], [.25, .178, .086, .070], [.12, .226, .114, .108], [.00, .286, .122, .126], [-.09, .356, .110, .118], [-.145, .428, .084, .094], [-.170, .490, .064, .074], [-.178, .535, .0555, .064], [-.184, .572, .046, .050], [-.186, .598, .006, .006]], { golge: (t, a) => 1 - .15 * yum(.1, .4, t) * (Math.cos(a) < 0 ? 1 : 0) });
  // Kapalı kanat: gövdeyi saran, kiremit gibi dizilmiş tüyler
  const G = (z, a) => { const t = Math.min(1, Math.max(0, (z + .16) / .58)), cy = .345 - .222 * t, rx = .122 * Math.sin(Math.min(1, .52 + t * .5) * Math.PI) ** .55 * (1 - .55 * t) + .014, ry = .118 * (1 - .55 * t) + .012; return V(Math.sin(a) * rx * 1.08, cy + Math.cos(a) * ry * 1.05, z); };
  for (const yan of [-1, 1]) {
    const koy = (z, a, boy, en, kat, ince, don = 0, uc = .78) => { const p = G(z, a), q = G(z + .06, a), n = V(Math.sin(a) * .9, Math.cos(a) * .9, -.05).normalize(), T = q.sub(p).normalize(); n.addScaledVector(T, -n.dot(T)).normalize(); const B = new THREE.Vector3().crossVectors(n, T).normalize(); p.addScaledVector(n, .006 + kat); const m = new THREE.Matrix4().makeBasis(B, n, T).setPosition(p); m.multiply(new THREE.Matrix4().makeRotationY(don)); const M2 = yan > 0 ? m : new THREE.Matrix4().makeScale(-1, 1, 1).multiply(m); tuyEkle(ag, { k: V(0, 0, 0), a: 0, boy, en, kavis: .03, ince, esnek: false, gol: 1, uc, m: M2, yan: 1 }); };
    for (let i = 0; i < 8; i++) koy(.12 + i * .012, .42 + i * .11, .40 - i * .02, .07, .001 + i * .0008, .5, -.04, .84);
    for (let r = 0; r < 7; r++) { const n = 8; for (let i = 0; i < n; i++) koy(.14 - r * .047 + (i % 2) * .008, .30 + i * .185 + (r % 2) * .09, .16 - r * .011, .088 - r * .005, .006 + r * .0016, .2, -.02, .62); }
  }
  for (let i = 0; i < 7; i++) { const u = (i - 3) / 3, m = new THREE.Matrix4().compose(V(u * .02, .126 - Math.abs(u) * .008, .33), new THREE.Quaternion().setFromEuler(new THREE.Euler(.2, u * .1, 0, 'YXZ')), V(1, 1, 1)); tuyEkle(ag, { k: V(0, 0, 0), a: 0, boy: .4, en: .085, kavis: 0, esnek: false, m, uc: .86 }); }
  const kok = new THREE.Group(), g = new THREE.Mesh(ag.geo(), MALZEME(U, ek)); g.frustumCulled = false; kok.add(g);
  const bas = new THREE.Group(); bas.position.set(0, .553, -.182); bas.scale.setScalar(.93); kok.add(bas); const ab = new Ag(); govdeEkle(ab, [[-.070, -.006, .006, .006], [-.058, -.002, .030, .031], [-.024, .004, .054, .056], [.012, .001, .060, .063], [.042, -.018, .052, .060], [.066, -.046, .036, .044], [.082, -.070, .006, .008]], { N: 34, M: 30 }); bas.add(new THREE.Mesh(ab.geo(), MALZEME(U, ek))); kafa(U, bas, 0, .0, .06);
  const pembe = DUZ(U, 0xa9524e); for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(.0062, .0068, .13, 10), pembe); b.position.set(s * .05, .065, .0); kok.add(b); for (const a of [-.5, 0, .5, Math.PI]) { const q = new THREE.Mesh(new THREE.CapsuleGeometry(.0048, a > 1 ? .025 : .05, 4, 8), pembe); q.rotation.order = 'YXZ'; q.rotation.set(Math.PI / 2, a, 0); q.position.set(s * .05 - Math.sin(a) * .03, .007, -Math.cos(a) * .03); kok.add(q); } }
  const halka = new THREE.Mesh(new THREE.TorusGeometry(.0835, .0075, 8, 40), DUZ(U, 0x8f0a14, .15)); halka.scale.set(.90, .98, 1.8); halka.position.set(0, .462, -.157); halka.rotation.x = Math.PI / 2 - .32; kok.add(halka);
  const z = zarf(U, ek.uSicak); z.scale.setScalar(1.6); // zarfı kuş bırakmış, pervazda duruyor
  let bak = 0, hedef = .3, son = 2;
  return { kok, ek, zarf: z, canlan(dt, t) { if (t > son) { hedef = (Math.random() - .5) * .9; son = t + 1.3 + Math.random() * 3; } bak += (hedef - bak) * Math.min(1, dt * 8); bas.rotation.set(.03 * Math.sin(t * 1.3), bak, bak * .14); const n = 1 + .007 * Math.sin(t * 2.6); g.scale.set(n, 1, n); } };
}
