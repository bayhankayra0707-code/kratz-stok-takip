/**
 * Fatura.gs — Fatura / İşlem Fişi modülü.
 * Her stok işlemine FAT-YYYYMMDD-XXXX kodu verilir. Kod, hareketle AYNI anda (aynı kilit ve aynı toplu yazma içinde) kaydedilir.
 * Bir işlemin birden çok hareketi (raf transferi gibi) aynı kodu taşır. Sütun: Hareketler → faturaKodu.
 */

/** Kilit içindeki işlemin fiş kodu; ilk çağrıda günün sıradaki numarası verilir. */
function fisKodu_() {
  if (BIRIM_.fis) return BIRIM_.fis;
  const on = 'FAT-' + Utilities.formatDate(new Date(), SAAT_DILIMI, 'yyyyMMdd') + '-';
  const maks = sonHareketler_(300).reduce(function (m, h) { return String(h.faturaKodu).indexOf(on) === 0 ? Math.max(m, Number(String(h.faturaKodu).slice(on.length))) : m; }, 0);
  return (BIRIM_.fis = on + String(maks + 1).padStart(4, '0'));
}

/** İstemciden çağrılır. Fiş kodu yanıtın içinde gelir (data.faturaKodu). */
function faturaApi(islem, token, payload) { return api(islem, token, payload); }

/** İstemciden çağrılır: fişleri listeler. Satırlar hareketGecmisi'nden gelir → rol/lokasyon yetkisi aynen geçerlidir. */
function faturaListesi(token, filtre) {
  const kodAra = buyukHarf_((filtre || {}).kod);
  const genel = api('hareketGecmisi', token, { limit: 200 });
  if (!genel.ok) return genel;
  const kodlar = {}, aranan = [];
  tumKayitlar_(SAYFA.HAREKET).forEach(function (h) {
    kodlar[h.hareketId] = h.faturaKodu;
    if (kodAra && h.faturaKodu === kodAra) aranan.push(h);
  });
  let satirlar = genel.data;
  if (kodAra) {   // son 200 harekette olmayan eski fişler için dar filtreyle yeniden sor
    const gorulen = {};
    satirlar = aranan.reduce(function (d, h) {
      const r = api('hareketGecmisi', token, { urunKodu: h.urunKodu, tur: h.tur, lokasyonId: h.lokasyonId, limit: 200 });
      return d.concat(r.ok ? r.data : []);
    }, []).filter(function (h) { const yeni = !gorulen[h.hareketId]; gorulen[h.hareketId] = true; return yeni && kodlar[h.hareketId] === kodAra; });
  }
  const transferler = indeksle_(tumKayitlar_(SAYFA.TRANSFER), 'transferId'), fisler = {}, sira = [];
  satirlar.forEach(function (h) {
    const kod = kodlar[h.hareketId], t = transferler[h.referans];
    if (!kod) return;
    if (!fisler[kod]) { fisler[kod] = { kod: kod, tarih: h.tarih, satirlar: [] }; sira.push(kod); }
    fisler[kod].satirlar.push({ tur: h.tur, urunKodu: h.urunKodu, miktar: h.miktar, onceki: h.oncekiMiktar, sonraki: h.sonrakiMiktar,
      lokasyonId: h.lokasyonId, rafKodu: h.rafKodu, kullanici: h.kullanici, referans: h.referans,
      transfer: t ? { id: t.transferId, kaynak: t.kaynakLokasyonId, hedef: t.hedefLokasyonId, durum: t.durum } : null });
  });
  return guvenliYanit_({ ok: true, data: sira.map(function (k) { return fisler[k]; }) });
}

/** Editörden bir kez çalıştırın: sütunu ekler, eski işlemlere de kod verir. Tekrar çalıştırmak güvenlidir. */
function faturaKurulum() {
  editorKontrol_();
  const s = sayfa_(SAYFA.HAREKET), sutun = BASLIK.Hareketler.indexOf('faturaKodu') + 1;
  if (!sutun) throw new Error("Kod.gs → BASLIK → Hareketler listesinin sonuna 'faturaKodu' ekleyin.");
  if (s.getMaxColumns() < sutun) s.insertColumnsAfter(s.getMaxColumns(), sutun - s.getMaxColumns());
  const baslik = String(s.getRange(1, sutun).getValue());
  if (baslik && baslik !== 'faturaKodu') throw new Error(sutun + '. sütun dolu: ' + baslik);
  s.getRange(1, sutun).setValue('faturaKodu');
  const n = faturaKodVer_().filter(function (h) { return h.faturaKodu; }).length;
  console.log('Tamam. Fatura kodlu hareket satırı: ' + n);
}

/** Kodu olmayan hareketlere kilit içinde sıradaki kodu verir. Aynı istekId = aynı fiş (raf transferinin iki satırı gibi). */
function faturaKodVer_() {
  return kilitle_(function () {
    const liste = tumKayitlar_(SAYFA.HAREKET), sayac = {}, grup = {}, yazilacak = [];
    liste.forEach(function (h) {
      const m = /^FAT-(\d{8})-(\d+)$/.exec(h.faturaKodu);
      if (m) sayac[m[1]] = Math.max(sayac[m[1]] || 0, Number(m[2]));
      if (h.faturaKodu && h.istekId) grup[h.istekId] = h.faturaKodu;
    });
    liste.forEach(function (h) {
      if (h.faturaKodu || !h.hareketId || h.tur === HAREKET.ACILIS) return;   // açılış stoku işlem sayılmaz
      const anahtar = h.istekId || h.hareketId;
      if (!grup[anahtar]) {
        const gun = Utilities.formatDate(new Date(h.tarih), SAAT_DILIMI, 'yyyyMMdd');
        sayac[gun] = (sayac[gun] || 0) + 1;
        grup[anahtar] = 'FAT-' + gun + '-' + String(sayac[gun]).padStart(4, '0');
      }
      h.faturaKodu = grup[anahtar];
      yazilacak.push(h);
    });
    const s = sayfa_(SAYFA.HAREKET), sutun = BASLIK.Hareketler.indexOf('faturaKodu') + 1;
    if (yazilacak.length > 20) s.getRange(2, sutun, liste.length, 1).setValues(liste.map(function (h) { return [h.faturaKodu]; }));
    else yazilacak.forEach(function (h) { s.getRange(h._satir, sutun).setValue(h.faturaKodu); });
    return liste;
  });
}
