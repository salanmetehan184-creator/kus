// Mektubu, cevabı bilen açabilsin diye şifreler. Şifreli paket linkin # kısmında durur;
// tarayıcı bu kısmı hiçbir sunucuya göndermez.
window.Gizli = (() => {
  const enc = new TextEncoder(), dec = new TextDecoder();
  const b64 = u => { let s = ''; for (const b of u) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  // "Moda Sahili!" ile "moda sahili" aynı sayılsın
  const sade = s => s.toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFD').replace(/[^a-z0-9]/g, '');
  const pipe = async (u, S, f) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new S(f))).arrayBuffer());
  async function anahtar(cevap, tuz) {
    const k = await crypto.subtle.importKey('raw', enc.encode(sade(cevap)), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: tuz, iterations: 250000, hash: 'SHA-256' }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  // Mektup rastgele bir anahtarla kapanır; o anahtar her doğru cevapla ayrı ayrı kilitlenir (virgülle ayrılmış cevaplar)
  async function kapat(veri, soru, cevap) {
    const cevaplar = [...new Map(cevap.split(',').filter(sade).map(c => [sade(c), c])).values()], ham = crypto.getRandomValues(new Uint8Array(32)), oz = await crypto.subtle.importKey('raw', ham, 'AES-GCM', false, ['encrypt']); if (!cevaplar.length) throw Error('cevap');
    const tuz = crypto.getRandomValues(new Uint8Array(12)), iv = crypto.getRandomValues(new Uint8Array(12));
    const duz = await pipe(enc.encode(JSON.stringify(veri)), CompressionStream, 'deflate-raw');
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, oz, duz));
    const kilit = await Promise.all(cevaplar.map(async c => b64(new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await anahtar(c, tuz), ham)))));
    return [b64(enc.encode(soru)), b64(tuz), b64(iv), b64(ct), ...kilit, '1'].join('.');
  }
  // Paket hep ".1" ile biter: link yarım kopyalandıysa anlaşılır, mesaj uygulamaları da sondaki işareti linkten koparmaz
  const tam = paket => /^[\w-]+(\.[\w-]+){4,}\.1$/.test(paket);
  const soru = paket => dec.decode(unb64(paket.split('.')[0]));
  async function ac(paket, cevap) {
    const [, t, i, c, ...k] = paket.split('.'), iv = unb64(i), a = await anahtar(cevap, unb64(t));
    const ham = await Promise.any(k.slice(0, -1).map(x => crypto.subtle.decrypt({ name: 'AES-GCM', iv }, a, unb64(x))));
    const duz = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, await crypto.subtle.importKey('raw', ham, 'AES-GCM', false, ['decrypt']), unb64(c));
    return JSON.parse(dec.decode(await pipe(new Uint8Array(duz), DecompressionStream, 'deflate-raw')));
  }
  return { kapat, ac, soru, sade, tam };
})();
