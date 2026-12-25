/**
 * Senaryo.gs — Kötü durum senaryolarının sunucu tarafı.
 * Mevcut kurallar (stok eksiye düşmez, kilit, istek kimliği, yetki) Kod.gs içindedir; bu dosya onları tamamlar:
 *  S1 bulunamayan/yanlış eşleşen ürünü bildirme   S3 aynı işlemin yeni formla tekrar girilmesi
 *  S4 yarım kalan işlemin sonucunu sorma          S5 form doldurulurken değişen stok
 *  S6 yanlış işlemi ters kayıtla geri alma        S8 teslim alınmayan transferi geri çağırma, gecikme taraması
 * Kayıt SİLİNMEZ: geri alma da yeni bir hareket satırıdır, geçmiş hep görünür.
 */
const GERI_ALINABILIR = ['GIRIS', 'IADE_GIRIS', 'SATIS_CIKIS', 'ONLINE_CIKIS', 'FIRE_CIKIS'];
const IPTAL_ONEK = 'IPTAL:';

/** Hareketler sayfasının son n satırı (tamamını okumamak için). Kilit içinde bir kez okunur. */
function sonHareketler_(n) {
  if (BIRIM_) { BIRIM_.son = BIRIM_.son || sonHareketOku_(300); return BIRIM_.son.slice(-n); }
  return sonHareketOku_(n);
}
function sonHareketOku_(n) {
  const s = sayfa_(SAYFA.HAREKET), son = s.getLastRow(), b = BASLIK[SAYFA.HAREKET];
  if (son < 2) return [];
  const ilk = Math.max(2, son - n + 1);
  return s.getRange(ilk, 1, son - ilk + 1, b.length).getValues().map(function (r) {
    const o = {}; b.forEach(function (k, j) { o[k] = r[j]; }); return o;
  });
}

/** S3: aynı kişi aynı ürün, raf, tür ve miktarı kısa süre içinde ikinci kez gönderirse sorar. Kilit içinde çağrılır. */
function benzerIslemKontrol_(kullanici, tur, urunKodu, rafId, miktar, p) {
  if (p.benzerOnay === true) return;
  if (miktar < 0 && rafStogu_(p.lokasyonId || p.kaynakLokasyonId, rafId, urunKodu) < -miktar) return;   // stok zaten yetmiyorsa onu söyle
  const sinir = Date.now() - ayar_('BENZER_ISLEM_DK') * 60000;
  const son = sonHareketler_(40), geriAlinan = {};
  son.forEach(function (h) { if (h.tur === HAREKET.IPTAL) geriAlinan[String(h.referans).slice(IPTAL_ONEK.length)] = true; });
  const ayni = son.filter(function (h) {
    return h.kullaniciId === kullanici.kullaniciId && h.tur === tur && h.urunKodu === urunKodu && h.rafId === rafId &&
      Number(h.miktar) === miktar && new Date(h.tarih).getTime() >= sinir && !geriAlinan[h.hareketId];
  }).pop();
  if (!ayni) return;
  const sn = Math.max(1, Math.round((Date.now() - new Date(ayni.tarih).getTime()) / 1000));
  throw hata('BENZER_ISLEM', 'Bu işlemin aynısını ' + (sn < 60 ? sn + ' saniye' : Math.round(sn / 60) + ' dakika') + ' önce kaydettiniz: ' + urunKodu + ', ' + Math.abs(miktar) +
    ' adet. İkinci kez kaydedilmedi. Bu gerçekten ayrı bir işlem mi?', { hareketId: ayni.hareketId });
}

/** S5: kullanıcının ekranda gördüğü miktar, o formu doldururken başkası tarafından azaltıldıysa nedenini söyler. Kilit içinde çağrılır. */
function degisenStokKontrol_(kullanici, p, lokasyonId, rafId, urunKodu, adet) {
  const gorulen = Number(p.gorulenMiktar);
  if (p.gorulenMiktar === undefined || p.gorulenMiktar === null || p.gorulenMiktar === '' || !isFinite(gorulen)) return;
  const simdi = rafStogu_(lokasyonId, rafId, urunKodu);
  if (simdi >= adet || simdi >= gorulen) return;
  const son = sonHareketler_(60).filter(function (h) { return h.rafId === rafId && h.urunKodu === urunKodu && Number(h.miktar) < 0; }).pop();
  const kisi = son && kayitBul_(SAYFA.KULLANICI, 'kullaniciId', son.kullaniciId);
  throw hata('STOK_DEGISTI', 'Siz formu doldururken bu raftan ürün çıktı' + (kisi ? ' (' + (kisi.kullaniciId === kullanici.kullaniciId ? 'sizin önceki işleminiz' : kisi.adSoyad) + ', ' +
    Utilities.formatDate(new Date(son.tarih), SAAT_DILIMI, 'HH:mm') + ')' : '') + '. Ekranda ' + gorulen + ' adet görüyordunuz, şimdi ' + simdi + ' adet var; ' + adet + ' adet istendi.',
    { mevcut: simdi, istenen: adet, alternatifler: alternatifStoklar_(urunKodu, lokasyonId, rafId) });
}

/** S1: p = { q, urunKodu } → kod bulunamadı (urunKodu boş) ya da barkod yanlış ürünü açtı. Müdürün uyarı ekranına düşer. */
function sorunBildir_(kullanici, p) {
  const q = String(p.q || '').trim().slice(0, 60);
  if (!q) throw hata('EKSIK_BILGI', 'Aranan kod boş olamaz.');
  const urun = p.urunKodu ? urunGetir_(p.urunKodu) : null;
  const lok = kullanici.lokasyonlar[0] || '';
  return kilitle_(function () {
    const yeni = uyariOlustur_(urun ? UYARI_TURU.YANLIS_ESLESME : UYARI_TURU.URUN_BULUNAMADI, 'ORTA', lok, urun ? urun.urunKodu : '', 'KOD:' + q,
      urun ? '"' + q + '" okutulunca ' + urunEtiketi_(urun) + ' açılıyor, ama ' + kullanici.adSoyad + ' eldeki ürünün farklı olduğunu bildirdi. Barkod kaydını kontrol edin.'
        : '"' + q + '" kodu sistemde yok. Bildiren: ' + kullanici.adSoyad + '. Ürün kaydı ya da etiketi kontrol edilmeli.');
    return { mesaj: yeni ? 'Müdürünüze bildirildi. Ürünü kayıt düzelene kadar kenara ayırın.' : 'Bu kod zaten bildirilmiş, müdürünüz inceliyor.' };
  });
}

/** S4: yanıtı gelmeyen işlem kaydedildi mi? Kilit beklenir; böylece o sırada süren işlem bitmiş olur. */
function islemDurumu_(kullanici, p) {
  return kilitle_(function () {
    const k = kayitBul_(SAYFA.ISTEK, 'istekId', p.istekId);
    if (!k || k.kullaniciId !== kullanici.kullaniciId) return { kaydedildi: false, mesaj: 'İşlem kaydedilmemiş, stok değişmedi. Güvenle tekrar gönderebilirsiniz.' };
    return { kaydedildi: true, mesaj: 'İşlem kaydedilmiş: ' + (JSON.parse(k.sonuc).mesaj || k.islem) };
  });
}

/** İşlemi yapan kısa süre içinde, müdür her zaman geri alabilir. */
function geriAlmaYetkisi_(kullanici, yapan, zaman) {
  if (yoneticiMi_(kullanici)) return true;
  return yapan === kullanici.kullaniciId && Date.now() - new Date(zaman).getTime() <= ayar_('GERI_ALMA_DK') * 60000;
}

/** S6: p = { istekId, hareketId, neden } → ters kayıt. Asıl satır durur, yanına IPTAL satırı eklenir. */
function islemGeriAl_(kullanici, p) {
  const neden = String(p.neden || '').trim();
  if (!neden) throw hata('EKSIK_BILGI', 'Geri alma nedeni zorunludur.');
  return idempotentIslem_(kullanici, 'islemGeriAl', p.istekId, function () {
    const h = kayitBul_(SAYFA.HAREKET, 'hareketId', p.hareketId);
    if (!h) throw hata('HAREKET_YOK', 'İşlem kaydı bulunamadı.');
    lokasyonYetkisiKontrol_(kullanici, h.lokasyonId);
    if (GERI_ALINABILIR.indexOf(h.tur) < 0) throw hata('GERI_ALINAMAZ', 'Bu tür işlem buradan geri alınamaz. Transfer için Transfer ekranını, sayım için yeni sayımı kullanın.');
    if (kayitBul_(SAYFA.HAREKET, 'referans', IPTAL_ONEK + h.hareketId)) throw hata('GERI_ALINMIS', 'Bu işlem zaten geri alınmış.');
    if (!geriAlmaYetkisi_(kullanici, h.kullaniciId, h.tarih)) {
      throw hata('YETKISIZ', 'Kendi işleminizi ilk ' + ayar_('GERI_ALMA_DK') + ' dakika içinde geri alabilirsiniz. Bu kayıt için müdürünüzden isteyin.');
    }
    const urun = urunGetir_(h.urunKodu), r = stokHareketi_(kullanici, { istekId: p.istekId, tur: HAREKET.IPTAL, urunKodu: h.urunKodu, lokasyonId: h.lokasyonId, rafId: h.rafId,
      miktar: -Number(h.miktar), referans: IPTAL_ONEK + h.hareketId, aciklama: 'Geri alındı: ' + neden });
    kritikStokKontrol_(h.lokasyonId, urun);
    if (!yoneticiMi_(kullanici)) uyariOlustur_(UYARI_TURU.ISLEM_GERI_ALINDI, 'ORTA', h.lokasyonId, h.urunKodu, h.hareketId,
      kullanici.adSoyad + ' kendi işlemini geri aldı: ' + urunEtiketi_(urun) + ', ' + Math.abs(h.miktar) + ' adet. Neden: ' + neden);
    return { mesaj: 'İşlem geri alındı. ' + urunEtiketi_(urun) + ' rafta şimdi ' + r.sonra + ' adet.', yeniMiktar: r.sonra };
  });
}

/** S8: p = { istekId, transferId, neden } → gönderen, yoldaki transferi geri çağırır; ürün çıktığı rafa döner. */
function transferIptal_(kullanici, p) {
  const neden = String(p.neden || '').trim();
  if (!neden) throw hata('EKSIK_BILGI', 'Geri çağırma nedeni zorunludur.');
  return idempotentIslem_(kullanici, 'transferIptal', p.istekId, function () {
    const t = kayitBul_(SAYFA.TRANSFER, 'transferId', p.transferId);
    if (!t) throw hata('TRANSFER_YOK', 'Transfer bulunamadı.');
    if (t.durum !== TRANSFER_DURUM.YOLDA) throw hata('TRANSFER_DURUMU', 'Yalnızca yoldaki transfer geri çağrılabilir (şu an: ' + t.durum + ').');
    lokasyonYetkisiKontrol_(kullanici, t.kaynakLokasyonId);
    if (!geriAlmaYetkisi_(kullanici, t.baslatan, t.baslamaTarihi)) throw hata('YETKISIZ', 'Bu transferi yalnızca müdür geri çağırabilir.');
    stokHareketi_(kullanici, { istekId: p.istekId, tur: HAREKET.TRANSFER_IADE, urunKodu: t.urunKodu, lokasyonId: t.kaynakLokasyonId, rafId: t.kaynakRafId,
      miktar: Number(t.miktar), referans: t.transferId, aciklama: 'Gönderen geri çağırdı: ' + neden });
    kayitGuncelle_(SAYFA.TRANSFER, t._satir, { durum: TRANSFER_DURUM.IPTAL, teslimTarihi: new Date(), teslimMiktar: 0, not: t.not + ' | GERİ ÇAĞRILDI: ' + neden });
    uyariKapatReferans_(UYARI_TURU.TRANSFER_GECIKME, t.transferId, kullanici);
    kritikStokKontrol_(t.kaynakLokasyonId, urunGetir_(t.urunKodu));
    return { mesaj: 'Transfer geri çağrıldı; ' + t.miktar + ' adet çıktığı rafa döndü.' };
  });
}

/** S8: zamanlayıcı kurulu olmasa da gecikme uyarısı çalışsın: uyarı/transfer ekranı açılınca en çok 30 dakikada bir taranır. */
function gecikmeTara_() {
  const c = CacheService.getScriptCache();
  if (c.get('gecikme_tarandi')) return;
  c.put('gecikme_tarandi', '1', 1800);
  try { kilitle_(transferGecikmeKontrol_); } catch (e) { console.error('Gecikme taraması yapılamadı', e); }
}

// ---------- S1: ürün adında yazım hatası ----------
/** Türkçe harf farkını yok sayar: "Gömlek" ve "gomlek" aynı olur. */
function sadeHarf_(s) {
  return String(s || '').toLocaleLowerCase('tr-TR').replace(/[çğıöşüâî]/g, function (h) { return 'cgiosuai'['çğıöşüâî'.indexOf(h)]; });
}
/** Harf ekleme, silme, değiştirme ve yan yana iki harfin yer değiştirmesi (eblise → elbise) birer hata sayılır. */
function yazimFarki_(a, b) {
  const d = [];
  for (let i = 0; i <= a.length; i++) {
    d[i] = [i];
    for (let j = 1; j <= b.length; j++) {
      if (i === 0) { d[0][j] = j; continue; }
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}
/**
 * Yazılan her kelimeyi katalogdaki en yakın kelimeye çevirir ve hepsini içeren ürünleri döndürür; bulamazsa null.
 * kesin: yazım hatası yok, yalnız Türkçe harf ya da kelime sırası farklı. Kısa kelimede hata payı azdır (kot, "bot" sayılmaz).
 */
function adDuzelt_(yazilan, urunler) {
  const parcala = function (s) { return String(s || '').split(/[^0-9A-Za-zÇĞİÖŞÜçğıöşüÂâÎî]+/).filter(String); };
  const aranan = parcala(yazilan), sayi = {};
  if (!aranan.length || aranan.length > 6) return null;
  const satirlar = urunler.map(function (u) {
    const k = parcala([u.urunAdi, u.altKategori, u.kategori, u.renk, u.beden].join(' '));
    k.forEach(function (x) { sayi[x] = (sayi[x] || 0) + 1; });
    return { u: u, k: k.map(sadeHarf_) };
  });
  const sozluk = Object.keys(sayi).map(function (x) { return { yazi: x, sade: sadeHarf_(x) }; });
  const icerir = function (k, t) { return t.length < 3 ? k === t : k.indexOf(t) >= 0; };
  let kesin = true;
  const bulunan = aranan.map(function (t) {
    const s = sadeHarf_(t), ayni = sozluk.filter(function (w) { return icerir(w.sade, s); });
    if (ayni.length) {
      const kucuk = t.toLocaleLowerCase('tr-TR');
      const oldugu = ayni.some(function (w) { return w.yazi.toLocaleLowerCase('tr-TR').indexOf(kucuk) >= 0; });
      return { sade: s, yazi: oldugu ? t : (ayni.filter(function (w) { return w.sade === s; })[0] || ayni[0]).yazi };
    }
    kesin = false;
    if (/\d/.test(s) || s.length < 3) return null;
    const pay = s.length < 6 ? 1 : 2;
    const aday = sozluk.map(function (w) { return { w: w, d: yazimFarki_(s, w.sade) }; }).filter(function (x) {
      return x.d <= pay && x.w.sade.length > 2 && (s.length > 3 || s.split('').sort().join('') === x.w.sade.split('').sort().join(''));
    }).sort(function (a, b) { return a.d - b.d || (b.w.sade[0] === s[0]) - (a.w.sade[0] === s[0]) || sayi[b.w.yazi] - sayi[a.w.yazi]; })[0];
    return aday ? { sade: aday.w.sade, yazi: aday.w.yazi } : null;
  });
  if (bulunan.some(function (b) { return !b; })) return null;
  const uygun = satirlar.filter(function (r) { return bulunan.every(function (b) { return r.k.some(function (k) { return icerir(k, b.sade); }); }); }).map(function (r) { return r.u; });
  if (!uygun.length) return null;
  uygun.sort(function (a, b) { return (b.aktif === true) - (a.aktif === true); });
  return { urunler: uygun, kesin: kesin, metin: bulunan.map(function (b) { return b.yazi; }).join(' ').toLocaleLowerCase('tr-TR') };
}
