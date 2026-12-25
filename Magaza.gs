/**
 * Magaza.gs — Mağazalar arası personel işlemleri.
 *  1) Bana Ayır: başka şubedeki ürünü müşteri adına ayırtma (talep → onay → teslim / iptal)
 *  2) Şubede olmayan ürün için alternatif öneri   3) Stok miktarına göre transfer önerisi   4) Tahmini mesafe ve süre
 *
 * Ayrılmış stok ayrı bir tablo DEĞİLDİR: her şubenin AYRILMIS türünde bir rafı vardır. Onayda ürün satış rafından bu rafa
 * geçer; böylece satılabilir stoktan düşer, şube toplamında kalır ve "Stok = hareketlerin toplamı" kuralı bozulmaz.
 * Müşteri bilgisi yalnız AyirmaTalepleri sayfasında durur, yalnız iki şubeye gösterilir ve talep kapanınca maskelenir (KVKK).
 */
const TALEP_DURUM = { BEKLIYOR: 'BEKLIYOR', AYRILDI: 'AYRILDI', REDDEDILDI: 'REDDEDILDI', TESLIM_EDILDI: 'TESLIM_EDILDI', IPTAL: 'IPTAL' };

/** Şube konumları [enlem, boylam]. Mesafe ve süre buradan tahmin edilir; yeni şube açılırsa bir satır ekleyin. */
const SUBE_KONUM = {
  'MRK-01': [40.80, 29.43], 'IST-01': [40.99, 29.03], 'IST-02': [41.00, 28.64], 'ANK-01': [39.90, 32.86], 'ANK-02': [39.95, 32.66],
  'IZM-01': [38.46, 27.12], 'IZM-02': [38.46, 27.22], 'BRS-01': [40.21, 28.94], 'ANT-01': [36.89, 30.70], 'KON-01': [37.95, 32.50],
  'ADA-01': [36.99, 35.33], 'SUR-01': [37.16, 38.80], 'GAZ-01': [37.08, 37.37], 'KOC-01': [40.77, 29.93], 'MER-01': [36.81, 34.61],
  'DIY-01': [37.94, 40.17], 'HAT-01': [36.20, 36.16], 'MAN-01': [38.62, 27.40], 'KAY-01': [38.72, 35.49]
};
/** [en çok km, süre] — ilk uyan satır geçerlidir. */
const TESLIM_SURESI = [[60, 'Bugün teslim'], [400, 'Yarın teslim'], [900, '2 iş günü'], [Infinity, '3 iş günü']];
const MERKEZ_DEPO_SURESI = '2 iş günü';

function satilabilirRaf_(raf) { return !!raf && raf.tur !== RAF_TURU.IADE && raf.tur !== RAF_TURU.AYRILMIS; }

/** Yaklaşık karayolu mesafesi: kuş uçuşu x 1,3. Konumu tanımsız şubede null. */
function mesafeKm_(a, b) {
  const p = SUBE_KONUM[a], q = SUBE_KONUM[b];
  if (!p || !q) return null;
  const r = Math.PI / 180, x = Math.sin((q[0] - p[0]) * r / 2), y = Math.sin((q[1] - p[1]) * r / 2);
  return Math.max(1, Math.round(1.3 * 12742 * Math.asin(Math.sqrt(x * x + Math.cos(p[0] * r) * Math.cos(q[0] * r) * y * y))));
}
function teslimSuresi_(km, merkezDepo) {
  if (merkezDepo) return MERKEZ_DEPO_SURESI;
  return km === null ? '' : TESLIM_SURESI.filter(function (s) { return km <= s[0]; })[0][1];
}

/** { lokasyonId: { urunKodu: satılabilir adet } } */
function subeStoklari_() {
  const raflar = indeksle_(tumKayitlar_(SAYFA.RAF), 'rafId'), o = {};
  tumKayitlar_(SAYFA.STOK).forEach(function (s) {
    if (!satilabilirRaf_(raflar[s.rafId])) return;
    const l = o[s.lokasyonId] = o[s.lokasyonId] || {};
    l[s.urunKodu] = (l[s.urunKodu] || 0) + (Number(s.miktar) || 0);
  });
  return o;
}
function aktifLokasyonlar_() { return tumKayitlar_(SAYFA.LOKASYON).filter(function (l) { return l.aktif === true; }); }

// ---------- 2 + 4) Şubemde var mı, yoksa ne önerilir, nerede var ----------
/** p = { urunKodu, lokasyonId } — lokasyonId verilmezse kullanıcının ilk mağazası. */
function urunDurumu_(kullanici, p) {
  const urun = urunGetir_(p.urunKodu), loklar = aktifLokasyonlar_(), stok = subeStoklari_();
  const benimkiler = loklar.filter(function (l) { return lokasyonYetkisiVarMi_(kullanici, l.lokasyonId); });
  const ben = benimkiler.filter(function (l) { return l.lokasyonId === p.lokasyonId; })[0] ||
    benimkiler.filter(function (l) { return l.tur === LOKASYON_TURU.MAGAZA; })[0] || benimkiler[0];
  if (!ben) throw hata('LOKASYON_YOK', 'Hesabınıza bağlı aktif bir şube yok.');
  const adet = function (lok, kod) { return (stok[lok] || {})[kod] || 0; };
  const burada = adet(ben.lokasyonId, urun.urunKodu);

  const digerleri = loklar.filter(function (l) { return l.lokasyonId !== ben.lokasyonId && adet(l.lokasyonId, urun.urunKodu) > 0; }).map(function (l) {
    const merkez = l.tur === LOKASYON_TURU.MERKEZ_DEPO, km = mesafeKm_(ben.lokasyonId, l.lokasyonId);
    return { lokasyonId: l.lokasyonId, ad: l.ad, merkezDepo: merkez, miktar: adet(l.lokasyonId, urun.urunKodu), km: km, sure: teslimSuresi_(km, merkez) };
  }).sort(function (a, b) { return (a.km === null ? 1e9 : a.km) - (b.km === null ? 1e9 : b.km); });

  let benzerler = [];
  if (burada <= 0) {
    const puan = function (u) { return (u.modelKodu === urun.modelKodu ? 4 : 0) + (u.altKategori === urun.altKategori ? 2 : 0) + (u.renk === urun.renk ? 1 : 0); };
    benzerler = tumKayitlar_(SAYFA.URUN).filter(function (u) {
      return u.aktif === true && u.urunKodu !== urun.urunKodu && u.kategori === urun.kategori && String(u.beden) === String(urun.beden) && adet(ben.lokasyonId, u.urunKodu) > 0;
    }).sort(function (a, b) { return puan(b) - puan(a) || adet(ben.lokasyonId, b.urunKodu) - adet(ben.lokasyonId, a.urunKodu); })
      .slice(0, 3).map(function (u) { return Object.assign(urunOzet_(u), { subemde: adet(ben.lokasyonId, u.urunKodu) }); });
  }
  return { urunKodu: urun.urunKodu, aktif: urun.aktif === true, lokasyonId: ben.lokasyonId, lokasyonAdi: ben.ad, magaza: ben.tur === LOKASYON_TURU.MAGAZA, miktar: burada, digerleri: digerleri, benzerler: benzerler };
}

// ---------- 3) Transfer önerileri ----------
/**
 * Yalnız anlık stok miktarına bakar. Kritik seviyedeki (ya da tükenmiş) mağaza, kritik seviyenin 2 katına tamamlanır.
 * Verecek şube de kendi kritik seviyesinin 2 katının altına düşmez. Yoldaki transferi olan ürün yeniden önerilmez.
 */
function transferOnerileri_(kullanici) {
  const loklar = aktifLokasyonlar_(), stok = subeStoklari_(), adlar = indeksle_(loklar, 'lokasyonId'), carpan = ayar_('MERKEZ_KRITIK_CARPAN');
  const yolda = {}, liste = [];
  tumKayitlar_(SAYFA.TRANSFER).forEach(function (t) { if (t.durum === TRANSFER_DURUM.YOLDA) yolda[t.hedefLokasyonId + '|' + t.urunKodu] = true; });
  tumKayitlar_(SAYFA.URUN).forEach(function (u) {
    const kritik = Number(u.kritikSeviye);
    if (u.aktif !== true || !(kritik > 0)) return;
    const satan = loklar.filter(function (l) { return (stok[l.lokasyonId] || {})[u.urunKodu] !== undefined; });
    const fazla = {};
    satan.forEach(function (l) { fazla[l.lokasyonId] = stok[l.lokasyonId][u.urunKodu] - 2 * kritik * (l.tur === LOKASYON_TURU.MERKEZ_DEPO ? carpan : 1); });
    satan.filter(function (l) { return l.tur === LOKASYON_TURU.MAGAZA && stok[l.lokasyonId][u.urunKodu] <= kritik && !yolda[l.lokasyonId + '|' + u.urunKodu]; })
      .sort(function (a, b) { return stok[a.lokasyonId][u.urunKodu] - stok[b.lokasyonId][u.urunKodu]; })
      .forEach(function (h) {
        const gereken = 2 * kritik - stok[h.lokasyonId][u.urunKodu];
        const aday = satan.filter(function (l) { return l.lokasyonId !== h.lokasyonId && fazla[l.lokasyonId] > 0; })
          .map(function (l) { return { id: l.lokasyonId, km: mesafeKm_(l.lokasyonId, h.lokasyonId), yeter: fazla[l.lokasyonId] >= gereken }; })
          .sort(function (a, b) { return (b.yeter - a.yeter) || (a.yeter ? 0 : fazla[b.id] - fazla[a.id]) || ((a.km === null ? 1e9 : a.km) - (b.km === null ? 1e9 : b.km)); })[0];
        if (!aday) return;
        const miktar = Math.min(gereken, fazla[aday.id]), merkez = adlar[aday.id].tur === LOKASYON_TURU.MERKEZ_DEPO;
        const kaynakStok = stok[aday.id][u.urunKodu];
        fazla[aday.id] -= miktar;
        liste.push({ urun: u, kaynak: aday.id, kaynakAdi: adlar[aday.id].ad, kaynakStok: kaynakStok, hedef: h.lokasyonId, hedefAdi: h.ad, hedefStok: stok[h.lokasyonId][u.urunKodu],
          kritik: kritik, miktar: miktar, km: aday.km, sure: teslimSuresi_(aday.km, merkez), merkezDepo: merkez, baslatabilir: lokasyonYetkisiVarMi_(kullanici, aday.id) });
      });
  });
  const benim = liste.filter(function (o) { return o.baslatabilir || lokasyonYetkisiVarMi_(kullanici, o.hedef); })
    .sort(function (a, b) { return (a.hedefStok - b.hedefStok) || (b.baslatabilir - a.baslatabilir) || (a.km - b.km); });
  const ilk = benim.slice(0, 40), urunler = {};
  ilk.forEach(function (o) { urunler[o.urun.urunKodu] = urunOzet_(o.urun); });
  return { toplam: benim.length, urunler: Object.keys(urunler).map(function (k) { return urunler[k]; }), oneriler: ilk.map(function (o) { return Object.assign({}, o, { urun: undefined, urunKodu: o.urun.urunKodu }); }) };
}

// ---------- 1) Bana Ayır ----------
function telefonDuzelt_(t) {
  const r = String(t || '').replace(/\D/g, '').replace(/^(0090|90|0)(?=\d{10}$)/, '');
  if (!/^[2-5]\d{9}$/.test(r)) throw hata('GECERSIZ_TELEFON', 'Telefon numarasını 05XX XXX XX XX biçiminde girin.');
  return '0' + r.slice(0, 3) + ' ' + r.slice(3, 6) + ' ' + r.slice(6, 8) + ' ' + r.slice(8);
}

/** p = { istekId, urunKodu, kaynakLokasyonId, isteyenLokasyonId, musteriAd, musteriTel } — stok henüz değişmez. */
function talepOlustur_(kullanici, p) {
  const urun = aktifUrun_(p.urunKodu), kaynak = lokasyonGetir_(p.kaynakLokasyonId), isteyen = lokasyonGetir_(p.isteyenLokasyonId);
  lokasyonYetkisiKontrol_(kullanici, isteyen.lokasyonId);
  if (kaynak.lokasyonId === isteyen.lokasyonId) throw hata('AYNI_SUBE', 'Kendi şubenizdeki ürün için talep açılmaz.');
  if (kaynak.tur !== LOKASYON_TURU.MAGAZA) throw hata('YANLIS_LOKASYON', 'Müşteri merkez depodan teslim alamaz. Merkez depodaki ürün için transfer isteyin.');
  const ad = String(p.musteriAd || '').trim().replace(/\s+/g, ' ');
  if (ad.length < 3 || ad.length > 60 || ad.indexOf(' ') < 0) throw hata('EKSIK_BILGI', 'Müşterinin adını ve soyadını girin.');
  const tel = telefonDuzelt_(p.musteriTel);
  return idempotentIslem_(kullanici, 'talepOlustur', p.istekId, function () {
    const ayni = tumKayitlar_(SAYFA.AYIRMA).some(function (t) {
      return t.durum === TALEP_DURUM.BEKLIYOR && t.urunKodu === urun.urunKodu && t.kaynakLokasyonId === kaynak.lokasyonId && t.isteyenLokasyonId === isteyen.lokasyonId && t.musteriTel === tel;
    });
    if (ayni) throw hata('TALEP_VAR', 'Bu müşteri için aynı ürünün talebi zaten bekliyor.');
    if (!((subeStoklari_()[kaynak.lokasyonId] || {})[urun.urunKodu] > 0)) throw hata('STOK_YETERSIZ', kaynak.ad + ' şubesinde bu üründen kalmadı.', { mevcut: 0, istenen: 1 });
    const id = kimlik_('AY');
    kayitEkle_(SAYFA.AYIRMA, { talepId: id, tarih: new Date(), durum: TALEP_DURUM.BEKLIYOR, urunKodu: urun.urunKodu, miktar: 1, isteyenLokasyonId: isteyen.lokasyonId,
      kaynakLokasyonId: kaynak.lokasyonId, musteriAd: ad, musteriTel: tel, isteyen: kullanici.kullaniciId });
    return { talepId: id, mesaj: 'Talep ' + kaynak.ad + ' şubesine gönderildi. Onaylanınca ürün müşteri adına ayrılır.' };
  });
}

function talepGetir_(kullanici, id, durum, yalnizKaynak) {
  const t = kayitBul_(SAYFA.AYIRMA, 'talepId', id);
  if (!t) throw hata('TALEP_YOK', 'Talep bulunamadı.');
  if (yalnizKaynak || !lokasyonYetkisiVarMi_(kullanici, t.isteyenLokasyonId)) lokasyonYetkisiKontrol_(kullanici, t.kaynakLokasyonId);
  if (durum.indexOf(t.durum) < 0) throw hata('TALEP_DURUMU', 'Bu talep zaten sonuçlanmış ya da başka biri işlem yapmış. Liste yenilendi.', { durum: t.durum });
  return t;
}
/** Talebin durumunu ilerletir. Talep sonuçlandıysa müşteri adı ve telefonu maskelenir: "Ayşe Yılmaz" → "A*** Y***". */
function talepKapat_(kullanici, t, o) {
  const gizle = o.durum === TALEP_DURUM.AYRILDI ? {} : { musteriAd: adGizle_(t.musteriAd), musteriTel: telGizle_(t.musteriTel) };
  uyariKapatReferans_(UYARI_TURU.AYIRMA_GECIKME, t.talepId, kullanici);
  kayitGuncelle_(SAYFA.AYIRMA, t._satir, Object.assign({ isleyen: kullanici.kullaniciId, islemTarihi: new Date() }, gizle, o));
}
function adGizle_(ad) { return String(ad).split(' ').filter(String).map(function (x) { return x.charAt(0) + '***'; }).join(' '); }
function telGizle_(tel) { return '05** *** ** ' + String(tel).slice(-2); }
/** Yanıt bekleyen ya da ayrılıp teslim alınmayan talep süreyi aştı mı? */
function ayirmaGecikti_(t) {
  const zaman = t.durum === TALEP_DURUM.BEKLIYOR ? t.tarih : t.durum === TALEP_DURUM.AYRILDI ? t.islemTarihi : null;
  return !!zaman && Date.now() - new Date(zaman).getTime() > ayar_('AYIRMA_SURE_SAAT') * 3600000;
}

/** Şubenin AYRILMIS rafı; yoksa açılır. Kilit içinde çağrılır. */
function ayrilmisRaf_(lokasyonId) {
  const id = lokasyonId + '-AYRILMIS';
  if (!kayitBul_(SAYFA.RAF, 'rafId', id)) onbellekSil_(SAYFA.RAF);   // önbellek eskiyse aynı raf ikinci kez açılmasın
  if (!kayitBul_(SAYFA.RAF, 'rafId', id)) kayitEkle_(SAYFA.RAF, { rafId: id, lokasyonId: lokasyonId, rafKodu: 'AYRILMIS', tur: RAF_TURU.AYRILMIS, aktif: true });
  return id;
}

/** Tek tıkla onay: satılabilir stok -1, ayrılmış stok +1. Miktar kilit içinde okunur; son ürüne iki onay gelirse ikincisi durur. */
function talepOnayla_(kullanici, p) {
  return idempotentIslem_(kullanici, 'talepOnayla', p.istekId, function () {
    const t = talepGetir_(kullanici, p.talepId, [TALEP_DURUM.BEKLIYOR], true), urun = aktifUrun_(t.urunKodu);
    const raflar = indeksle_(tumKayitlar_(SAYFA.RAF), 'rafId');
    const s = tumKayitlar_(SAYFA.STOK).filter(function (x) { return x.lokasyonId === t.kaynakLokasyonId && x.urunKodu === t.urunKodu && Number(x.miktar) > 0 && satilabilirRaf_(raflar[x.rafId]); })
      .sort(function (a, b) { return Number(b.miktar) - Number(a.miktar); })[0];
    if (!s) throw hata('AYIRMA_STOK_YOK', 'Ürün onaylanamadı: şubenizde satılabilir stok kalmadı. Son ürün az önce satılmış ya da başka bir müşteriye ayrılmış olabilir.', { mevcut: 0, istenen: 1 });
    const hedef = ayrilmisRaf_(t.kaynakLokasyonId), ortak = { istekId: p.istekId, tur: HAREKET.AYIRMA, urunKodu: t.urunKodu, lokasyonId: t.kaynakLokasyonId, referans: t.talepId, aciklama: t.isteyenLokasyonId + ' talebi' };
    stokHareketi_(kullanici, Object.assign({}, ortak, { rafId: s.rafId, miktar: -1 }));
    stokHareketi_(kullanici, Object.assign({}, ortak, { rafId: hedef, miktar: 1 }));
    talepKapat_(kullanici, t, { durum: TALEP_DURUM.AYRILDI, kaynakRafId: s.rafId });
    return { mesaj: urunEtiketi_(urun) + ' müşteri adına ayrıldı. ' + raflar[s.rafId].rafKodu + ' rafından alıp kenara koyun.', kritikUyari: kritikStokKontrol_(t.kaynakLokasyonId, urun) };
  });
}

/** p = { istekId, talepId, neden } */
function talepReddet_(kullanici, p) {
  const neden = String(p.neden || '').trim();
  if (!neden) throw hata('EKSIK_BILGI', 'Red nedeni zorunludur.');
  return idempotentIslem_(kullanici, 'talepReddet', p.istekId, function () {
    const t = talepGetir_(kullanici, p.talepId, [TALEP_DURUM.BEKLIYOR], true);
    talepKapat_(kullanici, t, { durum: TALEP_DURUM.REDDEDILDI, not: neden });
    return { mesaj: 'Talep reddedildi. Stok değişmedi.' };
  });
}

/** Müşteri ürünü aldı: ayrılmış stoktan düşer. */
function talepTeslim_(kullanici, p) {
  return idempotentIslem_(kullanici, 'talepTeslim', p.istekId, function () {
    const t = talepGetir_(kullanici, p.talepId, [TALEP_DURUM.AYRILDI], true);
    stokHareketi_(kullanici, { istekId: p.istekId, tur: HAREKET.AYIRMA_TESLIM, urunKodu: t.urunKodu, lokasyonId: t.kaynakLokasyonId, rafId: ayrilmisRaf_(t.kaynakLokasyonId), miktar: -1, referans: t.talepId });
    talepKapat_(kullanici, t, { durum: TALEP_DURUM.TESLIM_EDILDI });
    return { mesaj: 'Ürün müşteriye teslim edildi, talep kapandı.' };
  });
}

/** Bekleyen talep iptalinde stok değişmez; ayrılmış ürün çıktığı rafa döner. İki şube de iptal edebilir. */
function talepIptal_(kullanici, p) {
  return idempotentIslem_(kullanici, 'talepIptal', p.istekId, function () {
    const t = talepGetir_(kullanici, p.talepId, [TALEP_DURUM.BEKLIYOR, TALEP_DURUM.AYRILDI], false), ayrildi = t.durum === TALEP_DURUM.AYRILDI;
    if (ayrildi) {
      const raf = rafDogrula_(t.kaynakRafId, t.kaynakLokasyonId);
      const ortak = { istekId: p.istekId, tur: HAREKET.AYIRMA_IPTAL, urunKodu: t.urunKodu, lokasyonId: t.kaynakLokasyonId, referans: t.talepId };
      stokHareketi_(kullanici, Object.assign({}, ortak, { rafId: ayrilmisRaf_(t.kaynakLokasyonId), miktar: -1 }));
      stokHareketi_(kullanici, Object.assign({}, ortak, { rafId: raf.rafId, miktar: 1 }));
      kritikStokKontrol_(t.kaynakLokasyonId, urunGetir_(t.urunKodu));
    }
    talepKapat_(kullanici, t, { durum: TALEP_DURUM.IPTAL });
    return { mesaj: ayrildi ? 'Ayırma iptal edildi; ürün satılabilir stoğa geri alındı.' : 'Talep iptal edildi.' };
  });
}

/** Açık taleplerin tamamı + son 20 sonuçlanan. p.yalnizSayi: rozet için hafif sorgu. */
function talepListesi_(kullanici, p) {
  gecikmeTara_();
  const var_ = function (id) { return lokasyonYetkisiVarMi_(kullanici, id); };
  const hepsi = tumKayitlar_(SAYFA.AYIRMA).filter(function (t) { return var_(t.kaynakLokasyonId) || var_(t.isteyenLokasyonId); });
  const bekleyen = hepsi.filter(function (t) { return t.durum === TALEP_DURUM.BEKLIYOR && var_(t.kaynakLokasyonId); }).length;
  if (p.yalnizSayi === true) return { bekleyen: bekleyen };
  const acik = function (t) { return t.durum === TALEP_DURUM.BEKLIYOR || t.durum === TALEP_DURUM.AYRILDI; };
  const secilen = hepsi.filter(acik).concat(hepsi.filter(function (t) { return !acik(t); }).slice(-20).reverse());
  const kisiler = indeksle_(tumKayitlar_(SAYFA.KULLANICI), 'kullaniciId'), gerekli = {};
  secilen.forEach(function (t) { gerekli[t.urunKodu] = true; });
  return { bekleyen: bekleyen, urunler: tumKayitlar_(SAYFA.URUN).filter(function (u) { return gerekli[u.urunKodu]; }).map(urunOzet_), talepler: secilen.map(function (t) {
    return { talepId: t.talepId, tarih: t.tarih, durum: t.durum, urunKodu: t.urunKodu, kaynak: t.kaynakLokasyonId, isteyen: t.isteyenLokasyonId, musteriAd: t.musteriAd, musteriTel: t.musteriTel,
      isteyenKisi: (kisiler[t.isteyen] || {}).adSoyad || '', isleyenKisi: (kisiler[t.isleyen] || {}).adSoyad || '', islemTarihi: t.islemTarihi, not: t.not, gecikti: ayirmaGecikti_(t), gelen: var_(t.kaynakLokasyonId) };
  }) };
}

/** Editörden bir kez çalıştırın: AyirmaTalepleri sayfasını açar. Tekrar çalıştırmak güvenlidir, mevcut veriye dokunmaz. */
function magazaKurulum() {
  editorKontrol_();
  const ad = SAYFA.AYIRMA, ss = tablo_();
  let s = ss.getSheetByName(ad);
  if (!s) {
    s = ss.insertSheet(ad);
    s.getRange(1, 1, 1, BASLIK[ad].length).setValues([BASLIK[ad]]).setFontWeight('bold').setBackground('#e8eaf6');
    s.setFrozenRows(1);
    s.protect().setDescription('Uygulama verisi — elle düzenlemeyin').setWarningOnly(true);
  }
  console.log('Hazır: ' + ad + ', ' + Math.max(0, s.getLastRow() - 1) + ' talep. Konumu tanımsız şube: ' +
    (aktifLokasyonlar_().filter(function (l) { return !SUBE_KONUM[l.lokasyonId]; }).map(function (l) { return l.lokasyonId; }).join(', ') || 'yok'));
}

/**
 * Editörden çalıştırın (tekrarı güvenlidir). Sistemi güvenli duruma getirir:
 *  - Veri sayfalarını tablo sahibi dışındakilerin elle değiştirmesine kapatır (uygulama sahibin hesabıyla çalıştığı için etkilenmez)
 *  - Eksik ayarları Ayarlar sayfasına ekler, işlem geçmişinde kalmış müşteri adlarını temizler
 *  - İADE rafından gönderilip yanlışlıkla satış/depo rafına alınmış ürünleri İADE rafına taşır (hareket kaydıyla)
 *  - 6 saatte bir çalışan otomatik kontrolü kurar
 */
function bakimKur() {
  editorKontrol_();
  const ss = tablo_(), ozet = [];
  ss.getSheets().forEach(function (s) {
    const p = s.getProtections(SpreadsheetApp.ProtectionType.SHEET)[0] || s.protect();
    p.setDescription('Uygulama verisi — yalnızca sistem yazar').setWarningOnly(false);
    p.removeEditors(p.getEditors());
    if (p.canDomainEdit()) p.setDomainEdit(false);
  });
  ozet.push(ss.getSheets().length + ' sayfa korundu');

  const varOlan = indeksle_(tumKayitlar_(SAYFA.AYAR), 'anahtar');
  const yeni = Object.keys(VARSAYILAN_AYAR).filter(function (k) { return !varOlan[k]; });
  topluYaz_(SAYFA.AYAR, yeni.map(function (k) { return { anahtar: k, deger: VARSAYILAN_AYAR[k][0], aciklama: VARSAYILAN_AYAR[k][1] }; }));
  ozet.push(yeni.length + ' ayar eklendi');

  const sistem = { kullaniciId: 'SISTEM', rol: ROL.ADMIN, lokasyonlar: [] };
  kilitle_(function () {
    let n = 0;
    tumKayitlar_(SAYFA.ISTEK).forEach(function (i) {
      if (String(i.islem).indexOf('talep') !== 0) return;
      const s = JSON.parse(i.sonuc);
      if (/adına|adlı/.test(s.mesaj) && !/müşteri adına/.test(s.mesaj)) { s.mesaj = 'Talep işlemi kaydedildi.'; kayitGuncelle_(SAYFA.ISTEK, i._satir, { sonuc: JSON.stringify(s) }); n++; }
    });
    ozet.push(n + ' müşteri adı temizlendi');
    const raflar = indeksle_(tumKayitlar_(SAYFA.RAF), 'rafId'); let tasinan = 0;
    tumKayitlar_(SAYFA.TRANSFER).forEach(function (t) {
      const kaynak = raflar[t.kaynakRafId], hedef = raflar[t.hedefRafId], ref = 'DUZELTME:' + t.transferId;
      if (!kaynak || !hedef || kaynak.tur !== RAF_TURU.IADE || hedef.tur === RAF_TURU.IADE || !(Number(t.teslimMiktar) > 0) || kayitBul_(SAYFA.HAREKET, 'referans', ref)) return;
      const iade = tumKayitlar_(SAYFA.RAF).filter(function (r) { return r.lokasyonId === t.hedefLokasyonId && r.tur === RAF_TURU.IADE; })[0];
      const adet = Math.min(Number(t.teslimMiktar), rafStogu_(t.hedefLokasyonId, hedef.rafId, t.urunKodu));
      if (!iade || adet <= 0) return;
      const o = { istekId: ref, urunKodu: t.urunKodu, lokasyonId: t.hedefLokasyonId, referans: ref, aciklama: 'Hasarlı ürün İADE rafına alındı' };
      stokHareketi_(sistem, Object.assign({}, o, { tur: HAREKET.RAF_TRANSFER_CIKIS, rafId: hedef.rafId, miktar: -adet }));
      stokHareketi_(sistem, Object.assign({}, o, { tur: HAREKET.RAF_TRANSFER_GIRIS, rafId: iade.rafId, miktar: adet }));
      tasinan += adet;
    });
    ozet.push(tasinan + ' hasarlı ürün İADE rafına alındı');
  });
  tetikleyiciKur();
  ozet.push('otomatik kontrol kuruldu');
  const fark = kilitle_(function () { return tutarlilikKontrol_(sistem); }).farkSayisi;
  console.log(ozet.join(', ') + '. Stok ile hareketler arasındaki fark: ' + fark);
}
