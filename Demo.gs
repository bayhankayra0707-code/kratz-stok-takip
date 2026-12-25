/**
 * Demo.gs — Sınıf içi canlı demo için 12 grup hesabı (EndMuhGrup1 ... EndMuhGrup12).
 * Şifre koda yazılmaz: Proje Ayarları > Komut Dosyası Özellikleri > GRUP_SIFRE (en az 8 karakter, harf + rakam).
 * GRUP_SIFRE yokken hesaplar şifresiz açılır, kimse giriş yapamaz. Özellik eklenince fonksiyon yeniden çalıştırılır.
 * Art arda gelen gruplar eştir (1-2, 3-4 ...): farklı şubelerde olup birbirine transfer yapabilirler.
 */
const GRUP_SUBELERI = ['IST-01', 'ANK-01', 'IZM-01', 'BRS-01', 'ANT-01', 'KON-01', 'ADA-01', 'GAZ-01', 'MER-01', 'KAY-01', 'IST-02', 'KOC-01'];

/** Editörden çalıştırın. Eksik hesapları ekler, hepsinin şifresini GRUP_SIFRE yapar. Tekrar çalıştırmak güvenlidir. */
function grupHesaplariKur() {
  editorKontrol_();
  const sifre = PropertiesService.getScriptProperties().getProperty('GRUP_SIFRE');
  if (sifre) sifreKuraliKontrol_(sifre);
  const eklenen = kilitle_(function () {
    const hepsi = tumKayitlar_(SAYFA.KULLANICI), yeniler = [];
    GRUP_SUBELERI.forEach(function (lok, i) {
      const ad = 'EndMuhGrup' + (i + 1);
      if (hepsi.some(function (k) { return k.kullaniciAdi === ad.toLowerCase(); })) return;
      lokasyonGetir_(lok);
      const yeni = { kullaniciId: yeniKullaniciId_(hepsi), kullaniciAdi: ad.toLowerCase(), adSoyad: ad, rol: ROL.PERSONEL, lokasyonlar: lok,
        sifreHash: '', tuz: '', aktif: true, hataliGiris: 0, kilitli: false, oturumSurumu: 0, olusturan: 'DEMO', olusturmaTarihi: new Date() };
      hepsi.push(yeni); yeniler.push(yeni);
    });
    topluYaz_(SAYFA.KULLANICI, yeniler);
    return yeniler.length;
  });
  if (sifre) grupAdlari_().forEach(function (ad) { sifreBelirle_(ad, sifre); });
  console.log('Eklenen: ' + eklenen + '. Toplam kullanıcı: ' + tumKayitlar_(SAYFA.KULLANICI).length + '. ' +
    (sifre ? 'Şifre ayarlandı, gruplar giriş yapabilir.' : 'GRUP_SIFRE yok: hesaplar şifresiz, henüz giriş yapılamaz.'));
}

/** Demo bitince editörden çalıştırın: grup hesaplarını pasif yapar, açık oturumlarını kapatır. Hareket kayıtları silinmez. */
function grupHesaplariKapat() { grupDurum_(false); }
/** Kapatılan grup hesaplarını yeniden açar. */
function grupHesaplariAc() { grupDurum_(true); }

function grupAdlari_() { return GRUP_SUBELERI.map(function (l, i) { return 'endmuhgrup' + (i + 1); }); }
function grupDurum_(aktif) {
  editorKontrol_();
  const adlar = grupAdlari_();
  const n = kilitle_(function () {
    const liste = tumKayitlar_(SAYFA.KULLANICI).filter(function (k) { return adlar.indexOf(k.kullaniciAdi) >= 0; });
    liste.forEach(function (k) { kayitGuncelle_(SAYFA.KULLANICI, k._satir, { aktif: aktif, oturumSurumu: Number(k.oturumSurumu || 0) + 1 }); });
    return liste.length;
  });
  console.log(n + ' grup hesabı ' + (aktif ? 'açıldı.' : 'kapatıldı.'));
}
