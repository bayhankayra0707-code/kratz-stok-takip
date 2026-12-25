/**
 * Kratz — sunucu kodunun ana dosyası: sabitler, veri erişimi, giriş, personel, stok, transfer, sayım, uyarı ve kurulum.
 * Belgeler: docs/ANALIZ.md (roller, yetkiler, veri modeli), docs/SENARYOLAR.md, docs/TEST.md
 */

// ===================================================================== Config.gs
/**
 * Config.gs — Sabitler: sayfa adları, sütun başlıkları, roller, hareket türleri.
 * Veri modeli (docs/ANALIZ.md §5) ile BİREBİR aynı olmalıdır. Bir sütun eklerseniz
 * önce veri modelini, sonra burayı güncelleyin.
 */

const SAYFA = {
  KULLANICI: 'Kullanicilar',
  LOKASYON: 'Lokasyonlar',
  RAF: 'Raflar',
  URUN: 'Urunler',
  STOK: 'Stok',
  HAREKET: 'Hareketler',
  TRANSFER: 'Transferler',
  SAYIM: 'Sayimlar',
  UYARI: 'Uyarilar',
  ISTEK: 'IslenenIstekler',
  DENETIM: 'DenetimKaydi',
  AYAR: 'Ayarlar',
  AYIRMA: 'AyirmaTalepleri'
};

const BASLIK = {
  // kodHash...olusturmaTarihi: davet/şifre sıfırlama kodu ve oturum sürümü için sonradan eklendi (en sonda → eski tablolar bozulmaz).
  Kullanicilar:    ['kullaniciId', 'kullaniciAdi', 'adSoyad', 'rol', 'lokasyonlar', 'sifreHash', 'tuz', 'aktif', 'hataliGiris', 'kilitli', 'sonGiris',
                    'kodHash', 'kodTuz', 'kodTuru', 'kodSonGecerlilik', 'kodHataliDeneme', 'oturumSurumu', 'olusturan', 'olusturmaTarihi'],
  Lokasyonlar:     ['lokasyonId', 'ad', 'il', 'tur', 'aktif'],
  Raflar:          ['rafId', 'lokasyonId', 'rafKodu', 'tur', 'aktif'],
  // altKategori (tür: Baggy, Sneaker, Kaban...) sonradan eklendi; daha önce kurulmuş e-tablolarda
  // sütunlar kaymasın diye EN SONA kondu.
  Urunler:         ['urunKodu', 'barkod', 'modelKodu', 'urunAdi', 'kategori', 'renk', 'beden', 'birim', 'koliIciAdet', 'kritikSeviye', 'satisFiyati', 'aktif', 'altKategori', 'gorsel'],
  Stok:            ['stokAnahtari', 'lokasyonId', 'rafId', 'urunKodu', 'miktar', 'sonGuncelleme', 'sonGuncelleyen'],
  Hareketler:      ['hareketId', 'istekId', 'tarih', 'tur', 'urunKodu', 'lokasyonId', 'rafId', 'miktar', 'oncekiMiktar', 'sonrakiMiktar', 'kullaniciId', 'referans', 'aciklama', 'faturaKodu'],
  Transferler:     ['transferId', 'urunKodu', 'miktar', 'kaynakLokasyonId', 'kaynakRafId', 'hedefLokasyonId', 'hedefRafId', 'durum', 'baslatan', 'baslamaTarihi', 'teslimAlan', 'teslimTarihi', 'teslimMiktar', 'not'],
  Sayimlar:        ['sayimId', 'tarih', 'lokasyonId', 'rafId', 'urunKodu', 'sistemMiktar', 'sayilanMiktar', 'fark', 'durum', 'sayan', 'onaylayan', 'onayTarihi', 'aciklama'],
  Uyarilar:        ['uyariId', 'tarih', 'tur', 'seviye', 'lokasyonId', 'urunKodu', 'referans', 'mesaj', 'durum', 'kapatan', 'kapanisTarihi'],
  IslenenIstekler: ['istekId', 'tarih', 'kullaniciId', 'islem', 'sonuc'],
  DenetimKaydi:    ['tarih', 'kullaniciId', 'islem', 'sonuc', 'detay'],
  Ayarlar:         ['anahtar', 'deger', 'aciklama'],
  AyirmaTalepleri: ['talepId', 'tarih', 'durum', 'urunKodu', 'miktar', 'isteyenLokasyonId', 'kaynakLokasyonId', 'kaynakRafId', 'musteriAd', 'musteriTel', 'isteyen', 'isleyen', 'islemTarihi', 'not']
};

/** Kullanıcı rolleri (docs/ANALIZ.md §2 yetki matrisi). */
const ROL = {
  ADMIN: 'ADMIN',         // Genel Merkez Stok Kontrol / Sistem Yöneticisi — tüm lokasyonlar, her rolü atar
  BOLGE: 'BOLGE',         // Bölge Müdürü — birden çok şube; müdür yetkileri + şube müdürü atayabilir
  MUDUR: 'MUDUR',         // Mağaza Müdürü / Merkez Depo Sorumlusu — kendi lokasyonu, onay yetkisi
  PERSONEL: 'PERSONEL',   // Satış Danışmanı — günlük stok işlemleri (satış dahil), onay yetkisi yok
  DEPO: 'DEPO',           // Depo Görevlisi — mal kabul, iade, transfer, sayım; SATIŞ/ÇIKIŞ yapamaz
  ONLINE: 'ONLINE',       // E-Ticaret Operasyon Personeli — Merkez Depo'dan online sipariş çıkışı + iade girişi
  DENETCI: 'DENETCI'      // İç Denetçi — tüm zinciri GÖRÜR (stok, geçmiş, uyarı, tutarlılık); hiçbir şeyi değiştiremez
};
const TUM_ROLLER = [ROL.ADMIN, ROL.BOLGE, ROL.MUDUR, ROL.PERSONEL, ROL.DEPO, ROL.ONLINE, ROL.DENETCI];
/** Onay yetkili roller: sayım onayı, fire çıkışı, transfer reddi, uyarı kapatma, personel yönetimi, > 500 adet. */
const YONETICI_ROLLER = [ROL.ADMIN, ROL.BOLGE, ROL.MUDUR];
/** Tüm lokasyonları gören roller (lokasyonlar = '*'). */
const TUM_LOKASYON_ROLLERI = [ROL.ADMIN, ROL.DENETCI];
/** Kim hangi rolde personel tanımlayabilir (Hesap.gs). */
const ATANABILIR_ROLLER = {
  ADMIN: TUM_ROLLER,
  BOLGE: [ROL.MUDUR, ROL.PERSONEL, ROL.DEPO, ROL.ONLINE],
  MUDUR: [ROL.PERSONEL, ROL.DEPO, ROL.ONLINE]
};

/** Stok hareket türleri. Hareketler.miktar İŞARETLİDİR: giriş +, çıkış −. */
const HAREKET = {
  ACILIS: 'ACILIS',
  GIRIS: 'GIRIS',                         // tedarikçi/üretimden mal kabul
  IADE_GIRIS: 'IADE_GIRIS',               // müşteri iadesi (mağaza veya online)
  SATIS_CIKIS: 'SATIS_CIKIS',             // mağaza satışı
  ONLINE_CIKIS: 'ONLINE_CIKIS',           // online sipariş sevkiyatı (yalnız Merkez Depo)
  FIRE_CIKIS: 'FIRE_CIKIS',               // hasarlı / imha
  RAF_TRANSFER_CIKIS: 'RAF_TRANSFER_CIKIS',
  RAF_TRANSFER_GIRIS: 'RAF_TRANSFER_GIRIS',
  TRANSFER_CIKIS: 'TRANSFER_CIKIS',       // lokasyonlar arası, mal yola çıktı
  TRANSFER_GIRIS: 'TRANSFER_GIRIS',       // hedef teslim aldı
  TRANSFER_IADE: 'TRANSFER_IADE',         // hedef reddetti, kaynağa geri döndü
  SAYIM_DUZELTME: 'SAYIM_DUZELTME',
  IPTAL: 'IPTAL',                         // yanlış işlemin ters kaydı (Senaryo.gs)
  AYIRMA: 'AYIRMA',                       // müşteriye ayırma: satış rafı −1, AYRILMIS raf +1 (Magaza.gs)
  AYIRMA_TESLIM: 'AYIRMA_TESLIM',
  AYIRMA_IPTAL: 'AYIRMA_IPTAL'
};

const LOKASYON_TURU = { MAGAZA: 'MAGAZA', MERKEZ_DEPO: 'MERKEZ_DEPO' };
/** Raf türleri. IADE ve AYRILMIS (müşteriye ayrılmış) raflarındaki stok "satılabilir" sayılmaz. */
const RAF_TURU = { DEPO: 'DEPO', SATIS: 'SATIS', SEVK: 'SEVK', IADE: 'IADE', AYRILMIS: 'AYRILMIS' };

const TRANSFER_DURUM = { YOLDA: 'YOLDA', TESLIM_ALINDI: 'TESLIM_ALINDI', EKSIK_TESLIM: 'EKSIK_TESLIM', REDDEDILDI: 'REDDEDILDI', IPTAL: 'IPTAL' };
const SAYIM_DURUM = { ESLESTI: 'ESLESTI', ONAY_BEKLIYOR: 'ONAY_BEKLIYOR', ONAYLANDI: 'ONAYLANDI', REDDEDILDI: 'REDDEDILDI' };
const UYARI_TURU = {
  KRITIK_STOK: 'KRITIK_STOK',
  TRANSFER_GECIKME: 'TRANSFER_GECIKME',
  TRANSFER_FARKI: 'TRANSFER_FARKI',
  SAYIM_FARKI: 'SAYIM_FARKI',
  YETKISIZ_ISLEM: 'YETKISIZ_ISLEM',
  HESAP_KILITLENDI: 'HESAP_KILITLENDI',
  VERI_TUTARSIZLIGI: 'VERI_TUTARSIZLIGI',
  URUN_BULUNAMADI: 'URUN_BULUNAMADI',
  YANLIS_ESLESME: 'YANLIS_ESLESME',
  ISLEM_GERI_ALINDI: 'ISLEM_GERI_ALINDI',
  AYIRMA_GECIKME: 'AYIRMA_GECIKME'
};

/** Ayarlar sayfası boşsa kullanılacak varsayılanlar (Kurulum bunları sayfaya da yazar). */
const VARSAYILAN_AYAR = {
  OTURUM_SURE_DK: [120, 'Oturum hareketsiz kalırsa kaç dakika sonra düşer (en fazla 360)'],
  MAKS_HATALI_GIRIS: [5, 'Art arda bu kadar hatalı şifreden sonra giriş bir süre durur'],
  GIRIS_KILIT_DK: [15, 'Hatalı şifre sonrası girişin durduğu süre (dakika)'],
  SAYIM_ONAY_ADET: [10, 'Müdürün kendi sayımında fark bundan büyükse ikinci bir yönetici onaylar'],
  BELGESIZ_SATIS_ADET: [10, 'Bundan fazla adetlik satışta fiş/sipariş numarası zorunludur'],
  AYIRMA_SURE_SAAT: [48, 'Bekleyen talep ya da teslim alınmayan ayrılmış ürün için uyarı süresi (saat)'],
  MAKS_TEK_ISLEM_ADET: [500, 'Tek işlemde izin verilen en büyük adet (üstü müdür onayı ister)'],
  TRANSFER_GECIKME_SAAT: [72, 'Bu süre içinde teslim alınmayan transfer için uyarı'],
  MERKEZ_KRITIK_CARPAN: [10, 'Merkez Depo kritik seviyesi = ürün kritik seviyesi x bu çarpan'],
  AKTIVASYON_GECERLILIK_GUN: [14, 'Yeni personele verilen aktivasyon kodunun geçerlilik süresi (gün)'],
  SIFIRLAMA_GECERLILIK_SAAT: [24, 'Şifre sıfırlama kodunun geçerlilik süresi (saat)'],
  BENZER_ISLEM_DK: [2, 'Aynı kişi aynı işlemi bu süre içinde tekrar girerse sistem sorar (dakika)'],
  GERI_ALMA_DK: [15, 'Personel kendi işlemini bu süre içinde geri alabilir (dakika)'],
  MAKS_KOD_DENEME: [5, 'Aktivasyon/sıfırlama kodu bu kadar yanlış girilirse kod iptal olur']
};

/** Kullanıcıya verilen tek kullanımlık kodların türü (Kullanicilar.kodTuru). */
const KOD_TURU = { AKTIVASYON: 'AKTIVASYON', SIFIRLAMA: 'SIFIRLAMA' };

const SAAT_DILIMI = 'Europe/Istanbul';

/**
 * Ürün fotoğrafları (model koduna göre). Kaynak: Unsplash, ücretsiz kullanım lisansı (https://unsplash.com/license).
 * Bir ürüne özel fotoğraf vermek için Urunler sayfasındaki "gorsel" sütununa resim linkini yapıştırmak yeterli; o link önceliklidir.
 */
const URUN_GORSEL = {
  'TSH-001': 'photo-1661181475147-bbd20ef65781', 'GML-002': 'photo-1604695573706-53170668f6a6', 'PNT-003': 'photo-1475178626620-a4d074967452',
  'KZK-004': 'photo-1587999882859-34b3f313df77', 'ELB-005': 'photo-1709719859743-a444a23850c6', 'TSH-006': 'photo-1593726891090-b4c6bc09c819',
  'TSH-007': 'photo-1625910513399-c9fcba54338c', 'GML-008': 'photo-1627686011747-74adda3d2343', 'KZK-009': 'photo-1774897795463-e6e4618a4997',
  'ELB-010': 'photo-1708272552082-921aceb09cdb', 'PNT-011': 'photo-1674075872359-a174bc7ed420', 'PNT-012': 'photo-1578693082747-50c396cacd81',
  'PNT-013': 'photo-1580651214613-f4692d6d138f', 'PNT-014': 'photo-1636452147682-e624f9fc70c4', 'PNT-015': 'photo-1552902865-b72c031ac5ea',
  'PNT-016': 'photo-1683126257977-5142e52acc7e', 'CKT-017': 'photo-1511280303142-0051e93baeeb', 'CKT-018': 'photo-1666513241995-66e98f9efdcd',
  'CKT-019': 'photo-1548624313-0396c75e4b1a', 'CKT-020': 'photo-1721746033898-570230f0b1d6', 'CKT-021': 'photo-1577660002965-04865592fc60',
  'CKT-022': 'photo-1779400201925-6c6048bee7e5', 'CKT-023': 'photo-1592327877233-90b9bfd92e48', 'CKT-024': 'photo-1662624080599-dd453fbe6cd0',
  'ESF-025': 'photo-1590330297626-d7aff25a0431', 'ESF-026': 'photo-1643622744071-6aa7644a0ffd', 'ESF-027': 'photo-1564557287817-3785e38ec1f5',
  'ESF-028': 'photo-1768853968758-bba45ec2f11d', 'AYK-029': 'photo-1626379616459-b2ce1d9decbc', 'AYK-030': 'photo-1597892657493-6847b9640bac',
  'AYK-031': 'photo-1760615095065-33da9ea0aff9', 'AYK-032': 'photo-1777987601677-3059be0e1388', 'AYK-033': 'photo-1714984115653-e9ab2a4d7d92',
  'AYK-034': 'photo-1642978602806-7c9f4274fbb2', 'AYK-035': 'photo-1628375385879-1af64230c2e1', 'CNT-036': 'photo-1594633313593-bab3825d0caf',
  'CNT-037': 'photo-1628381882111-9b5030d16ea6', 'CNT-038': 'photo-1663573690125-d326a87a2535', 'CNT-039': 'photo-1588596589966-3260ee9d8b3e',
  'CNT-040': 'photo-1609172795052-05bf80681031', 'AKS-041': 'photo-1666723043169-22e29545675c', 'AKS-042': 'photo-1531891570158-e71b35a485bc',
  'AKS-043': 'photo-1510598969022-c4c6c5d05769', 'AKS-044': 'photo-1760551938129-01da7f950fe1', 'AKS-045': 'photo-1645445470303-f96692cf1217',
  'AKS-046': 'photo-1605813808456-26c16c0dfb77', 'COR-047': 'photo-1765140916290-ba96c6edf83a', 'COR-048': 'photo-1619575633397-fb4b20cc2465',
  'COR-049': 'photo-1635293882159-a68f138748ee', 'COR-050': 'photo-1779400205156-e21b3d8d1e4f'
};
function gorselUrl_(u) {
  const ozel = String(u.gorsel || '').trim();
  if (/^https:\/\//.test(ozel)) return ozel;
  const id = URUN_GORSEL[u.modelKodu];
  return id ? 'https://images.unsplash.com/' + id + '?w=600&h=800&fit=crop&crop=faces,entropy&q=70&auto=format' : '';
}

// ===================================================================== Db.gs
/**
 * Db.gs — Google Sheets'i "veritabanı" gibi kullanmak için yardımcılar,
 * hata nesnesi, kilit (eşzamanlılık) ve tekrar-gönderim (idempotency) koruması.
 */

// ---------- Hata ----------
/** İş kuralı hatası üretir. code istemciye gider, message kullanıcıya gösterilir. */
function hata(code, message, detay) {
  const e = new Error(message);
  e.code = code;
  e.detay = detay || null;
  return e;
}

// ---------- Sayfa erişimi ----------
/**
 * Veri tablosu. Script tabloya bağlıysa (Uzantılar → Apps Script) o tablo; bağımsız projeyse
 * Script Properties → VERI_TABLOSU_ID kullanılır.
 */
let TABLO_ONBELLEK_ = null;
function tablo_() {
  if (TABLO_ONBELLEK_) return TABLO_ONBELLEK_;
  const bagli = SpreadsheetApp.getActive();
  if (bagli) return (TABLO_ONBELLEK_ = bagli);
  const id = PropertiesService.getScriptProperties().getProperty('VERI_TABLOSU_ID');
  if (!id) throw hata('KURULUM_YOK', 'Veri tablosu bulunamadı. Projeyi e-tablodan (Uzantılar → Apps Script) açın.');
  return (TABLO_ONBELLEK_ = SpreadsheetApp.openById(id));
}
function sayfa_(ad) {
  const s = tablo_().getSheetByName(ad);
  if (!s) throw hata('KURULUM_YOK', ad + ' sayfası bulunamadı. Editörden kurulum() fonksiyonunu çalıştırın.');
  return s;
}

/** Sayfadaki tüm satırları {baslik: deger, _satir: n} nesneleri olarak döndürür. */
function tumKayitlar_(ad) {
  const basliklar = BASLIK[ad], bekleyen = (BIRIM_ && BIRIM_.ek[ad]) || [];
  const nesne = function (r, satir) { const o = { _satir: satir }; basliklar.forEach(function (b, j) { o[b] = r[j]; }); return o; };
  return bellek_(ad).map(function (r, i) { return nesne(r, i + 2); }).concat(bekleyen.map(function (r, i) { return nesne(r, -(i + 1)); }));
}

// ---------- Bellek ve toplu yazma ----------
/**
 * Hız ve güvenlik için: kilit içindeki işlem e-tabloyu bir kez okur, değişiklikleri bellekte biriktirir ve en sonda topluca yazar.
 * Hesaplama sırasında hata olursa hiçbir stok kaydı yazılmamış olur. Yazma sırasında hata olursa yazılanlar geri alınır.
 */
let BELLEK_ = {};     // ad → satırlar (yalnız bu çalıştırma ya da bu kilit süresince geçerli)
let BIRIM_ = null;    // kilit içindeyken { ek: {ad: [satır]}, gun: {ad: {satirNo: {eski, yeni}}}, fis }
/** Çok büyüyen sayfalar tek kayıt aramak için belleğe alınmaz. */
const BUYUK_SAYFA_ = [SAYFA.HAREKET, SAYFA.ISTEK, SAYFA.DENETIM];
/** İşlem reddedilse bile kalması gereken kayıtlar (uyarı, yanlış kod sayacı). */
const HATADA_KALAN_ = [SAYFA.UYARI, SAYFA.KULLANICI];
/** Çok seyrek değişen sayfalar 5 dakika önbellekte tutulur. E-tabloda elle yapılan değişiklik en geç 5 dakikada görünür. */
const SEYREK_SAYFA_ = [SAYFA.LOKASYON, SAYFA.RAF, SAYFA.URUN, SAYFA.AYAR];
function onbellekSil_(ad) { delete BELLEK_[ad]; if (SEYREK_SAYFA_.indexOf(ad) >= 0) CacheService.getScriptCache().remove('sayfa_' + ad); }

function bellek_(ad) {
  if (!BELLEK_[ad]) {
    const seyrek = SEYREK_SAYFA_.indexOf(ad) >= 0, hazir = seyrek && CacheService.getScriptCache().get('sayfa_' + ad);
    if (hazir) BELLEK_[ad] = JSON.parse(hazir);
    else {
      const s = sayfa_(ad), son = s.getLastRow();
      BELLEK_[ad] = son < 2 ? [] : s.getRange(2, 1, son - 1, BASLIK[ad].length).getValues();
      if (seyrek && son > 1) try { CacheService.getScriptCache().put('sayfa_' + ad, JSON.stringify(BELLEK_[ad]), 300); } catch (e) { /* önbelleğe sığmadı: her seferinde sayfadan okunur */ }
    }
    const gun = (BIRIM_ && BIRIM_.gun[ad]) || {};
    Object.keys(gun).forEach(function (n) { BELLEK_[ad][n - 2] = gun[n].yeni; });
  }
  return BELLEK_[ad];
}

function birimYaz_(yalniz) {
  const b = BIRIM_, geri = [];
  const adlar = Object.keys(BASLIK).filter(function (ad) { return (b.ek[ad] || b.gun[ad]) && (!yalniz || yalniz.indexOf(ad) >= 0); })
    .sort(function (x, y) { return (x === SAYFA.UYARI) - (y === SAYFA.UYARI); });
  try {
    adlar.forEach(function (ad) {
      const s = sayfa_(ad), en = BASLIK[ad].length, gun = b.gun[ad] || {}, ek = b.ek[ad] || [];
      Object.keys(gun).forEach(function (n) {
        geri.push(function () { s.getRange(Number(n), 1, 1, en).setValues([gun[n].eski.map(duzMetin_)]); });
        s.getRange(Number(n), 1, 1, en).setValues([gun[n].yeni.map(duzMetin_)]);
      });
      if (!ek.length) return;
      if (ad === SAYFA.UYARI) { ek.forEach(function (r) { s.appendRow(r.map(duzMetin_)); }); return; }   // kilit dışından da eklenebilir
      const ilk = s.getLastRow() + 1, eksik = ilk + ek.length - 1 - s.getMaxRows();
      if (eksik > 0) s.insertRowsAfter(s.getMaxRows(), eksik + 200);
      geri.push(function () { s.getRange(ilk, 1, ek.length, en).clearContent(); });
      s.getRange(ilk, 1, ek.length, en).setValues(ek.map(function (r) { return r.map(duzMetin_); }));
    });
    SpreadsheetApp.flush();
    adlar.filter(function (ad) { return SEYREK_SAYFA_.indexOf(ad) >= 0; }).forEach(onbellekSil_);
  } catch (e) {
    e.yazimHatasi = true;
    try { geri.reverse().forEach(function (f) { f(); }); SpreadsheetApp.flush(); } catch (e2) {
      console.error('Yarım kalan yazma geri alınamadı', e, e2);
      const h = hata('SONUC_BELIRSIZ', 'Google e-tablo yanıt vermedi, işlemin kaydedilip kaydedilmediği belli değil. Tekrar göndermeden önce raftaki stoku kontrol edin.');
      h.yazimHatasi = true; throw h;
    }
    throw e;
  }
}

/** Belirli sütunda değeri tam eşleşen İLK kaydı bulur (TextFinder ile hızlı). */
function kayitBul_(ad, sutun, deger) {
  if (deger === undefined || deger === null || deger === '') return null;
  const b = BASLIK[ad], j = b.indexOf(sutun);
  if (j < 0) throw new Error('Bilinmeyen sütun: ' + sutun);
  const nesne = function (r, satir) { const o = { _satir: satir }; b.forEach(function (k, i) { o[k] = r[i]; }); return o; };
  const uyar = function (r) { return String(r[j]) === String(deger); };
  if (BELLEK_[ad] || SEYREK_SAYFA_.indexOf(ad) >= 0 || (BIRIM_ && BUYUK_SAYFA_.indexOf(ad) < 0)) {
    const i = bellek_(ad).findIndex(uyar);
    if (i >= 0) return nesne(BELLEK_[ad][i], i + 2);
  } else {
    const s = sayfa_(ad), son = s.getLastRow();
    const hucre = son < 2 ? null : s.getRange(2, j + 1, son - 1, 1).createTextFinder(String(deger)).matchEntireCell(true).matchCase(true).findNext();
    if (hucre) return nesne(s.getRange(hucre.getRow(), 1, 1, b.length).getValues()[0], hucre.getRow());
  }
  const ek = (BIRIM_ && BIRIM_.ek[ad]) || [], n = ek.findIndex(uyar);
  return n < 0 ? null : nesne(ek[n], -(n + 1));
}

/** Kullanıcının yazdığı "=..." metni e-tabloda formül olarak çalışmasın. */
function duzMetin_(v) { return typeof v === 'string' && /^[=+]/.test(v) ? "'" + v : v; }

function kayitEkle_(ad, obj) {
  const satir = BASLIK[ad].map(function (b) { return obj[b] === undefined ? '' : obj[b]; });
  if (BIRIM_ && ad !== SAYFA.DENETIM) { (BIRIM_.ek[ad] = BIRIM_.ek[ad] || []).push(satir); return; }
  onbellekSil_(ad);
  sayfa_(ad).appendRow(satir.map(duzMetin_));
}

function kayitGuncelle_(ad, satirNo, degisiklik) {
  const b = BASLIK[ad];
  const uygula = function (r) { b.forEach(function (k, j) { if (Object.prototype.hasOwnProperty.call(degisiklik, k)) r[j] = degisiklik[k]; }); return r; };
  if (BIRIM_) {
    if (satirNo < 0) { uygula(BIRIM_.ek[ad][-satirNo - 1]); return; }
    const gun = BIRIM_.gun[ad] = BIRIM_.gun[ad] || {};
    if (!gun[satirNo]) {
      const eski = BELLEK_[ad] ? BELLEK_[ad][satirNo - 2] : sayfa_(ad).getRange(satirNo, 1, 1, b.length).getValues()[0];
      gun[satirNo] = { eski: eski, yeni: eski.slice() };
      if (BELLEK_[ad]) BELLEK_[ad][satirNo - 2] = gun[satirNo].yeni;
    }
    uygula(gun[satirNo].yeni);
    return;
  }
  onbellekSil_(ad);
  const r = sayfa_(ad).getRange(satirNo, 1, 1, b.length);
  r.setValues([uygula(r.getValues()[0]).map(duzMetin_)]);
}

// ---------- Ayarlar ----------
let AYAR_ONBELLEK_ = null;
function ayar_(anahtar) {
  if (!AYAR_ONBELLEK_) {
    AYAR_ONBELLEK_ = {};
    try { tumKayitlar_(SAYFA.AYAR).forEach(function (r) { AYAR_ONBELLEK_[r.anahtar] = r.deger; }); } catch (e) { /* kurulum öncesi */ }
  }
  if (AYAR_ONBELLEK_[anahtar] !== undefined && AYAR_ONBELLEK_[anahtar] !== '') return Number(AYAR_ONBELLEK_[anahtar]);
  return VARSAYILAN_AYAR[anahtar][0];
}

// ---------- Kimlik & zaman ----------
function kimlik_(onEk) {
  return onEk + '-' + Utilities.formatDate(new Date(), SAAT_DILIMI, 'yyMMddHHmmss') + '-' +
    Utilities.getUuid().slice(0, 4).toUpperCase();
}

// ---------- Eşzamanlılık: kilit ----------
/**
 * Stok değiştiren her işlem bu kilit İÇİNDE çalışır. Böylece iki kullanıcı aynı anda
 * son 1 adet üzerinde işlem yaparsa ikinci istek, birincinin sonucunu görerek kontrol edilir.
 * (Senaryo S5)
 */
function kilitle_(fn) {
  if (BIRIM_) return fn();
  const kilit = LockService.getScriptLock();
  if (!kilit.tryLock(20000)) {
    throw hata('SISTEM_MESGUL', 'Sistem şu an yoğun. Birkaç saniye sonra tekrar deneyin; işleminiz kaydedilmedi.');
  }
  BELLEK_ = {};                                  // kilitten önce okunanlar eskimiş olabilir
  BIRIM_ = { ek: {}, gun: {}, fis: '' };
  try {
    const sonuc = fn();
    birimYaz_();
    return sonuc;
  } catch (e) {
    if (!e.yazimHatasi) birimYaz_(HATADA_KALAN_);
    throw e;
  } finally {
    BIRIM_ = null; BELLEK_ = {};
    kilit.releaseLock();
  }
}

// ---------- Tekrar gönderim koruması ----------
/**
 * İstemci her form gönderiminde benzersiz bir istekId üretir; aynı istek tekrar gelirse
 * (çift tıklama, bağlantı kopup yeniden deneme) işlem İKİNCİ KEZ YAPILMAZ, ilk sonuç döner.
 * (Senaryo S3, S4)
 */
function idempotentIslem_(kullanici, islem, istekId, fn) {
  if (!istekId || String(istekId).length < 8) throw hata('ISTEK_ID_YOK', 'İstek kimliği eksik. Sayfayı yenileyip tekrar deneyin.');
  return kilitle_(function () {
    const onceki = kayitBul_(SAYFA.ISTEK, 'istekId', istekId);
    if (onceki) {
      const s = JSON.parse(onceki.sonuc);
      s.tekrar = true;
      s.mesaj = 'Bu işlem daha önce kaydedilmişti, tekrar uygulanmadı. ' + (s.mesaj || '');
      return s;
    }
    const sonuc = fn();
    if (BIRIM_.fis) sonuc.faturaKodu = BIRIM_.fis;
    kayitEkle_(SAYFA.ISTEK, { istekId: istekId, tarih: new Date(), kullaniciId: kullanici.kullaniciId, islem: islem, sonuc: JSON.stringify(sonuc) });
    return sonuc;
  });
}

// ---------- Denetim kaydı ----------
function denetim_(kullaniciId, islem, sonuc, detay) {
  if (detay && detay.musteriTel !== undefined) detay = Object.assign({}, detay, { musteriAd: '[gizli]', musteriTel: '[gizli]' });
  try {
    kayitEkle_(SAYFA.DENETIM, { tarih: new Date(), kullaniciId: kullaniciId || '-', islem: islem, sonuc: sonuc, detay: typeof detay === 'string' ? detay : JSON.stringify(detay || {}) });
  } catch (e) { console.error('Denetim kaydı yazılamadı', e); }
}

// ===================================================================== Auth.gs
/**
 * Auth.gs — Kullanıcı girişi, oturum, rol ve lokasyon yetkisi.
 *
 * Web App "Execute as: Me / Access: Anyone" yayınlandığı için Google hesabı istemiyoruz;
 * kimlik doğrulamayı kendimiz yapıyoruz:
 *  - Şifreler Kullanicilar sayfasında DÜZ METİN DEĞİL, tuzlu SHA-256 özeti olarak durur.
 *  - Başarılı girişte rastgele bir oturum anahtarı (token) üretilir ve CacheService'te tutulur.
 *  - İstemci her istekte bu token'ı gönderir; rol ve lokasyon kontrolü HER ZAMAN sunucuda yapılır.
 */

function sifreOzeti_(sifre, tuz) {
  // Not: Prototip için 200 tur. Gerçek sistemde bcrypt/argon2 gibi yavaş bir algoritma kullanılmalı.
  let ozet = tuz + '|' + sifre;
  for (let i = 0; i < 200; i++) {
    const b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, ozet, Utilities.Charset.UTF_8);
    ozet = b.map(function (x) { return ('0' + (x & 0xff).toString(16)).slice(-2); }).join('');
  }
  return ozet;
}

/** Hatalı giriş sayacı önbellektedir: hesap kalıcı kilitlenmez, açık oturumlar düşmez, var olmayan adda da aynı davranır. */
function girisAnahtari_(ad) { return 'hatali_' + ad; }
function girisKilidiAc_(ad) { CacheService.getScriptCache().remove(girisAnahtari_(ad)); }

/** İstemciden çağrılır: google.script.run.girisYap(kullaniciAdi, sifre) */
function girisYap(kullaniciAdi, sifre) {
  try {
    const ad = String(kullaniciAdi || '').trim().toLowerCase().slice(0, 60);
    if (!ad || !sifre) throw hata('GIRIS_HATALI', 'Kullanıcı adı ve şifre zorunludur.');
    const onbellek = CacheService.getScriptCache(), sinir = ayar_('MAKS_HATALI_GIRIS'), dk = ayar_('GIRIS_KILIT_DK');
    const sayi = Number(onbellek.get(girisAnahtari_(ad)) || 0);
    const kilit = function () { return hata('HESAP_KILITLI', 'Çok sayıda hatalı deneme yapıldı. ' + dk + ' dakika sonra tekrar deneyin ya da müdürünüzden şifre sıfırlama kodu alın.'); };
    if (sayi >= sinir) throw kilit();

    const k = kayitBul_(SAYFA.KULLANICI, 'kullaniciAdi', ad);
    const ozet = sifreOzeti_(String(sifre), k ? k.tuz : 'yok');   // hesap yokken de hesaplanır: yanıt süresi ipucu vermesin
    if (!k || !k.sifreHash || ozet !== k.sifreHash) {
      onbellek.put(girisAnahtari_(ad), String(sayi + 1), dk * 60);
      denetim_(k ? k.kullaniciId : ad, 'GIRIS', 'BASARISIZ', !k ? 'kullanıcı yok' : k.sifreHash ? 'hatalı şifre #' + (sayi + 1) : 'hesap etkinleştirilmemiş');
      if (sayi + 1 >= sinir) {
        if (k) uyariOlustur_(UYARI_TURU.HESAP_KILITLENDI, 'YUKSEK', String(k.lokasyonlar).split(',')[0], '', k.kullaniciId, k.adSoyad + ' hesabına ' + sinir + ' kez hatalı şifre girildi; yeni girişler ' + dk + ' dakika durduruldu.');
        throw kilit();
      }
      // Hesabın var olup olmadığı hiçbir mesajdan anlaşılmaz.
      throw hata('GIRIS_HATALI', 'Kullanıcı adı veya şifre hatalı. ' + sinir + ' hatalı denemede giriş ' + dk + ' dakika durur. Yeni personelseniz önce "Hesabımı oluştur" ekranını kullanın.');
    }
    if (k.kilitli === true) throw hata('HESAP_KILITLI', 'Hesabınız kilitli. Müdürünüzden şifre sıfırlama kodu alın.');
    if (k.aktif !== true) throw hata('HESAP_PASIF', 'Hesabınız pasif durumdadır.');
    girisKilidiAc_(ad);
    kayitGuncelle_(SAYFA.KULLANICI, k._satir, { hataliGiris: 0, sonGiris: new Date() });
    denetim_(k.kullaniciId, 'GIRIS', 'BASARILI', '');
    return guvenliYanit_({ ok: true, data: oturumAc_(k) });
  } catch (e) {
    return hataYaniti_(e);
  }
}

/** Yeni oturum anahtarı üretir; giriş, hesap etkinleştirme ve şifre sıfırlama sonrası kullanılır. */
function oturumAc_(k) {
  const token = Utilities.getUuid() + Utilities.getUuid();
  oturumYaz_(token, k.kullaniciId, Number(k.oturumSurumu || 0));
  return { token: token, veri: anaVeri_(kullaniciNesnesi_(k)) };
}

function cikisYap(token) {
  if (token) CacheService.getScriptCache().remove('oturum_' + token);
  return { ok: true };
}

/**
 * Önbellekte "kullaniciId|oturumSurumu" tutulur. Şifre sıfırlanınca veya hesap pasifleşince
 * Kullanicilar.oturumSurumu artırılır → o kullanıcının eski tüm oturumları geçersiz olur.
 */
function oturumYaz_(token, kullaniciId, surum) {
  const sn = Math.min(ayar_('OTURUM_SURE_DK') * 60, 21600); // CacheService en fazla 6 saat
  CacheService.getScriptCache().put('oturum_' + token, kullaniciId + '|' + (surum || 0), sn);
}

/** Token'ı doğrular, kullanıcıyı sayfadan TAZE okur (rol/aktiflik değişmişse hemen etkili olur). */
function oturumDogrula_(token) {
  if (!token) throw hata('OTURUM_YOK', 'Oturum bulunamadı. Lütfen giriş yapın.');
  const deger = CacheService.getScriptCache().get('oturum_' + token);
  if (!deger) throw hata('OTURUM_YOK', 'Oturumunuzun süresi doldu. Lütfen tekrar giriş yapın; doldurduğunuz form korunacaktır.');
  const parca = String(deger).split('|');
  const k = kayitBul_(SAYFA.KULLANICI, 'kullaniciId', parca[0]);
  if (!k || k.aktif !== true || k.kilitli === true) throw hata('OTURUM_YOK', 'Hesabınız artık aktif değil.');
  if (Number(parca[1] || 0) !== Number(k.oturumSurumu || 0)) throw hata('OTURUM_YOK', 'Şifreniz değiştiği için oturumunuz kapatıldı. Yeni şifrenizle giriş yapın.');
  oturumYaz_(token, k.kullaniciId, Number(k.oturumSurumu || 0)); // kayan süre
  return kullaniciNesnesi_(k);
}

function kullaniciNesnesi_(k) {
  return {
    kullaniciId: k.kullaniciId,
    kullaniciAdi: k.kullaniciAdi,
    adSoyad: k.adSoyad,
    rol: k.rol,
    lokasyonlar: String(k.lokasyonlar || '').split(',').map(function (x) { return x.trim(); }).filter(String)
  };
}

function yoneticiMi_(kullanici) { return YONETICI_ROLLER.indexOf(kullanici.rol) >= 0; }
function tumLokasyonMu_(kullanici) { return TUM_LOKASYON_ROLLERI.indexOf(kullanici.rol) >= 0; }

/**
 * Kullanıcı bu lokasyonu görebilir / işlem yapabilir mi? ADMIN ve DENETCI her yerde. (Senaryo E5)
 * DENETCI'nin "işlem" yapamaması rota tablosunda (Kod.gs) sağlanır: stok değiştiren hiçbir rotada yoktur.
 */
function lokasyonYetkisiVarMi_(kullanici, lokasyonId) {
  return tumLokasyonMu_(kullanici) || kullanici.lokasyonlar.indexOf(lokasyonId) >= 0;
}
function lokasyonYetkisiKontrol_(kullanici, lokasyonId) {
  if (!lokasyonYetkisiVarMi_(kullanici, lokasyonId)) {
    yetkisizDenemeKaydet_(kullanici, 'LOKASYON:' + lokasyonId, {});
    throw hata('LOKASYON_YETKISI', lokasyonId + ' lokasyonunda işlem yetkiniz yok. Yalnızca kendi şubeniz/deponuz için işlem yapabilirsiniz.');
  }
}

/** Yetkisiz her deneme denetime yazılır ve sorumluya uyarı düşer. (Senaryo S7) */
function yetkisizDenemeKaydet_(kullanici, islem, payload) {
  denetim_(kullanici.kullaniciId, islem, 'YETKISIZ', payload);
  uyariOlustur_(UYARI_TURU.YETKISIZ_ISLEM, 'ORTA', kullanici.lokasyonlar[0] || '', payload && payload.urunKodu || '', kullanici.kullaniciId + ':' + islem,
    kullanici.adSoyad + ' (' + kullanici.rol + ') yetkisi olmayan bir işlem denedi: ' + islem);
}

/**
 * EDİTÖRDEN ÇALIŞTIRILIR: Çalıştır menüsünden "demoHesaplariSifirla" seçin.
 * 9 demo hesabının (admin, mudur.ist1, personel.ist1 ...) şifresini Script Properties'teki DEMO_SIFRE'ye eşitler, kilitleri açar,
 * hatalı giriş sayaçlarını sıfırlar. Demo öncesi veya biri kilitlendiğinde kullanılır.
 * Web'den çağrılırsa editorKontrol_ reddeder.
 */
function demoHesaplariSifirla() {
  editorKontrol_();
  const demoSifre = PropertiesService.getScriptProperties().getProperty('DEMO_SIFRE');
  if (!demoSifre || demoSifre.length < 8) throw new Error('Script Properties altında en az 8 karakterlik DEMO_SIFRE yok.');
  // Yalnız kayıtlı olarak tanımlanmış 9 demo hesabı (yeni personel hesapları kendi şifresini davet koduyla belirler)
  const demolar = ornekVeri_().kullanicilar.filter(function (k) { return !k.yeniPersonel; }).map(function (k) { return k.kullaniciAdi; });
  const adlar = tumKayitlar_(SAYFA.KULLANICI).filter(function (k) { return demolar.indexOf(k.kullaniciAdi) >= 0; })
    .map(function (k) { sifreBelirle_(k.kullaniciAdi, demoSifre); return k.kullaniciAdi; });
  Logger.log('%s hesabın şifresi DEMO_SIFRE yapıldı ve kilitleri açıldı: %s', adlar.length, adlar.join(', '));
}

/**
 * Tek bir hesabın şifresini değiştirir ve kilidini açar. Sonu "_" ile bittiği için Çalıştır menüsünde
 * GÖRÜNMEZ; editörde geçici bir fonksiyondan çağırın:
 *   function tekSifre() { sifreBelirle_('personel.ist1', 'YeniSifre123'); }   → çalıştırın, sonra silin.
 */
function sifreBelirle_(kullaniciAdi, yeniSifre) {
  const k = kayitBul_(SAYFA.KULLANICI, 'kullaniciAdi', kullaniciAdi);
  if (!k) throw new Error('Kullanıcı yok: ' + kullaniciAdi);
  const tuz = Utilities.getUuid();
  kayitGuncelle_(SAYFA.KULLANICI, k._satir, { tuz: tuz, sifreHash: sifreOzeti_(yeniSifre, tuz), hataliGiris: 0, kilitli: false,
    kodHash: '', kodTuz: '', kodTuru: '', kodSonGecerlilik: '', kodHataliDeneme: 0, oturumSurumu: Number(k.oturumSurumu || 0) + 1 });
  girisKilidiAc_(k.kullaniciAdi);
  denetim_('EDITOR', 'SIFRE_SIFIRLAMA', 'BASARILI', kullaniciAdi);
}

// ===================================================================== Hesap.gs
/**
 * Hesap.gs — Personel hesabı yaşam döngüsü (docs/ANALIZ.md §2.4).
 *
 *  1) Şirket (ADMIN / MUDUR) personeli tanımlar → sistem KULLANICI ADI (personel no, ör. kr26011)
 *     ve tek kullanımlık AKTİVASYON KODU üretir. Kod yalnızca o an bir kez gösterilir.
 *  2) Personel "Hesabımı oluştur" ekranında kullanıcı adı + aktivasyon kodu + kendi seçtiği şifre ile hesabını açar.
 *     Kodu olmayan kimse (personel olmayan biri) hesap açamaz; kullanıcı adını bilmek yetmez.
 *  3) Şifre unutulursa müdür "Şifre sıfırlama kodu" üretir (24 saat geçerli); personel "Şifremi unuttum"
 *     ekranında bu kodla yeni şifre belirler. Bu işlem kilitli hesabı da açar ve eski oturumları kapatır.
 *
 * Kodlar e-tabloda düz metin DEĞİL, şifreler gibi tuzlu özet (hash) olarak saklanır.
 * Kod 5 kez yanlış girilirse iptal olur ve müdüre uyarı düşer (tahmin saldırısına karşı).
 */

const KOD_ALFABE = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 0/O, 1/I karışmasın diye yok

/** 8 karakterlik kod, okunabilirlik için "XXXX-XXXX". Rastgelelik Utilities.getUuid (v4) kaynaklı. */
function kodUret_() {
  let s = '';
  while (s.length < 8) {
    const h = Utilities.getUuid().replace(/-/g, '');
    for (let i = 0; i + 1 < h.length && s.length < 8; i += 2) {
      if (i === 12 || i === 16) continue; // UUID'nin sabit sürüm/varyant baytlarını atla
      s += KOD_ALFABE[parseInt(h.substr(i, 2), 16) % KOD_ALFABE.length];
    }
  }
  return s.slice(0, 4) + '-' + s.slice(4);
}
function kodNormal_(kod) { return String(kod || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }

/** Kullanıcıya yeni kod yazar (öncekini geçersiz kılar). Düz metin kodu DÖNDÜRÜR, saklamaz. */
function koduKaydet_(k, tur, olusturan) {
  const kod = kodUret_(), tuz = Utilities.getUuid();
  const sureMs = tur === KOD_TURU.AKTIVASYON ? ayar_('AKTIVASYON_GECERLILIK_GUN') * 86400000 : ayar_('SIFIRLAMA_GECERLILIK_SAAT') * 3600000;
  const son = new Date(Date.now() + sureMs);
  kayitGuncelle_(SAYFA.KULLANICI, k._satir, { kodHash: sifreOzeti_(kodNormal_(kod), tuz), kodTuz: tuz, kodTuru: tur, kodSonGecerlilik: son, kodHataliDeneme: 0 });
  denetim_(olusturan, 'KOD_URETILDI', tur, k.kullaniciAdi);
  return { kod: kod, sonGecerlilik: son };
}

/** Şifre kuralı: en az 8 karakter, en az 1 harf + 1 rakam, kullanıcı adını içeremez. */
function sifreKuraliKontrol_(sifre, kullaniciAdi) {
  if (typeof sifre !== 'string' || sifre.length < 8) throw hata('ZAYIF_SIFRE', 'Şifre en az 8 karakter olmalıdır.');
  if (sifre.length > 64) throw hata('ZAYIF_SIFRE', 'Şifre en fazla 64 karakter olabilir.');
  if (!/[A-Za-zÇĞİÖŞÜçğıöşü]/.test(sifre) || !/[0-9]/.test(sifre)) throw hata('ZAYIF_SIFRE', 'Şifre en az bir harf ve bir rakam içermelidir.');
  if (kullaniciAdi && sifre.toLowerCase().indexOf(kullaniciAdi) >= 0) throw hata('ZAYIF_SIFRE', 'Şifre kullanıcı adınızı içeremez.');
}

/**
 * Ortak akış: kullanıcı adı + kod doğrula → yeni şifreyi yaz → kodu sil → oturum aç.
 * Hata mesajları bilerek genel: "kullanıcı yok / kod yanlış / süresi dolmuş" ayrımı yapılmaz.
 */
function koduKullan_(kullaniciAdi, kod, yeniSifre, tur) {
  kullaniciAdi = String(kullaniciAdi || '').trim().toLowerCase();
  if (!kullaniciAdi || !kodNormal_(kod)) throw hata('EKSIK_BILGI', 'Kullanıcı adı ve kod zorunludur.');
  sifreKuraliKontrol_(yeniSifre, kullaniciAdi); // zayıf şifre deneme hakkı yemez
  const genel = hata('KOD_HATALI', 'Kullanıcı adı veya kod hatalı ya da kodun süresi dolmuş. Müdürünüzden yeni kod isteyin.');
  return kilitle_(function () {
    const k = kayitBul_(SAYFA.KULLANICI, 'kullaniciAdi', kullaniciAdi);
    if (!k || k.aktif !== true || k.kodTuru !== tur || !k.kodHash) { denetim_(kullaniciAdi, tur, 'BASARISIZ', 'geçerli kod yok'); throw genel; }
    if (new Date(k.kodSonGecerlilik).getTime() < Date.now()) { denetim_(k.kullaniciId, tur, 'BASARISIZ', 'kod süresi dolmuş'); throw genel; }
    if (sifreOzeti_(kodNormal_(kod), k.kodTuz) !== k.kodHash) {
      const n = Number(k.kodHataliDeneme || 0) + 1;
      const iptal = n >= ayar_('MAKS_KOD_DENEME');
      kayitGuncelle_(SAYFA.KULLANICI, k._satir, iptal ? { kodHataliDeneme: n, kodHash: '', kodTuz: '', kodTuru: '', kodSonGecerlilik: '' } : { kodHataliDeneme: n });
      denetim_(k.kullaniciId, tur, 'BASARISIZ', 'yanlış kod #' + n);
      if (iptal) {
        uyariOlustur_(UYARI_TURU.HESAP_KILITLENDI, 'YUKSEK', String(k.lokasyonlar).split(',')[0], '', k.kullaniciId + ':KOD',
          k.adSoyad + ' (' + k.kullaniciAdi + ') için ' + n + ' kez yanlış kod girildi; kod iptal edildi. Kişiyle görüşüp yeni kod verin.');
        throw hata('KOD_IPTAL', 'Kod çok kez yanlış girildiği için iptal edildi. Müdürünüzden yeni kod isteyin.');
      }
      throw genel;
    }
    if (tur === KOD_TURU.AKTIVASYON && k.sifreHash) throw genel; // zaten etkin hesap (normalde kod olmaz)
    const tuz = Utilities.getUuid();
    const yeniSurum = Number(k.oturumSurumu || 0) + 1;
    kayitGuncelle_(SAYFA.KULLANICI, k._satir, { tuz: tuz, sifreHash: sifreOzeti_(yeniSifre, tuz), kodHash: '', kodTuz: '', kodTuru: '', kodSonGecerlilik: '',
      kodHataliDeneme: 0, hataliGiris: 0, kilitli: false, oturumSurumu: yeniSurum, sonGiris: new Date() });
    denetim_(k.kullaniciId, tur === KOD_TURU.AKTIVASYON ? 'HESAP_ETKINLESTI' : 'SIFRE_SIFIRLANDI', 'BASARILI', '');
    girisKilidiAc_(k.kullaniciAdi);
    k.oturumSurumu = yeniSurum;
    return oturumAc_(k);
  });
}

/** İstemciden çağrılır (oturumsuz): yeni personel hesabını açar. */
function hesapEtkinlestir(kullaniciAdi, aktivasyonKodu, yeniSifre) {
  try {
    const d = koduKullan_(kullaniciAdi, aktivasyonKodu, yeniSifre, KOD_TURU.AKTIVASYON);
    d.mesaj = 'Hesabınız oluşturuldu. Hoş geldiniz!';
    return guvenliYanit_({ ok: true, data: d });
  } catch (e) { return hataYaniti_(e); }
}

/** İstemciden çağrılır (oturumsuz): müdürden alınan sıfırlama koduyla yeni şifre. */
function sifreSifirla(kullaniciAdi, sifirlamaKodu, yeniSifre) {
  try {
    const d = koduKullan_(kullaniciAdi, sifirlamaKodu, yeniSifre, KOD_TURU.SIFIRLAMA);
    d.mesaj = 'Şifreniz yenilendi. Diğer cihazlardaki oturumlarınız kapatıldı.';
    return guvenliYanit_({ ok: true, data: d });
  } catch (e) { return hataYaniti_(e); }
}

// =====================================================================================
// Personel yönetimi (ADMIN / MUDUR) — Kod.gs rotalarından çağrılır
// =====================================================================================

/**
 * Yönetici bu hesabı yönetebilir mi? Kimse kendini yönetemez.
 * ADMIN herkesi; BOLGE ve MUDUR yalnız atayabildiği rollerdeki (ATANABILIR_ROLLER) ve TÜM lokasyonları kendi bölgesinde olan hesapları.
 */
function yonetebilirMi_(yonetici, k) {
  if (k.kullaniciId === yonetici.kullaniciId) return false;
  if (yonetici.rol === ROL.ADMIN) return true;
  const atanabilir = ATANABILIR_ROLLER[yonetici.rol] || [];
  if (atanabilir.indexOf(k.rol) < 0) return false;
  const loklar = lokasyonListesi_(k.lokasyonlar);
  return loklar.length > 0 && loklar.every(function (l) { return yonetici.lokasyonlar.indexOf(l) >= 0; });
}
function lokasyonListesi_(v) {
  return (Array.isArray(v) ? v : String(v || '').split(',')).map(function (x) { return String(x).trim(); }).filter(String);
}

function hesapDurumu_(k, kilitliler) {
  if (k.aktif !== true) return 'PASIF';
  if (!k.sifreHash) return 'DAVETLI';
  if (k.kilitli === true || (kilitliler && kilitliler[girisAnahtari_(k.kullaniciAdi)] >= ayar_('MAKS_HATALI_GIRIS'))) return 'KILITLI';
  return 'AKTIF';
}

function kullaniciListesi_(yonetici) {
  const simdi = Date.now();
  const liste = tumKayitlar_(SAYFA.KULLANICI).filter(function (k) { return yonetebilirMi_(yonetici, k) || k.kullaniciId === yonetici.kullaniciId; });
  const kilitliler = CacheService.getScriptCache().getAll(liste.map(function (k) { return girisAnahtari_(k.kullaniciAdi); }));
  return liste
    .map(function (k) {
      const kodVar = !!k.kodHash && new Date(k.kodSonGecerlilik).getTime() > simdi;
      return { kullaniciId: k.kullaniciId, kullaniciAdi: k.kullaniciAdi, adSoyad: k.adSoyad, rol: k.rol, lokasyonlar: k.lokasyonlar,
        durum: hesapDurumu_(k, kilitliler), kodTuru: kodVar ? k.kodTuru : '', kodSonGecerlilik: kodVar ? k.kodSonGecerlilik : '',
        sonGiris: k.sonGiris || '', yonetilebilir: yonetebilirMi_(yonetici, k), ben: k.kullaniciId === yonetici.kullaniciId };
    });
}

/** Personel no: "kr" + yılın son 2 hanesi + 3 haneli sıra (kr26011). Benzersiz ve tahmini zor olmaması sorun değil: asıl güvenlik koddadır. */
function yeniKullaniciAdi_(kullanicilar) {
  const yil = Utilities.formatDate(new Date(), SAAT_DILIMI, 'yy');
  const on = 'kr' + yil;
  let maks = 0;
  kullanicilar.forEach(function (k) { const m = String(k.kullaniciAdi).match(/^kr(\d{2})(\d{3})$/); if (m && 'kr' + m[1] === on) maks = Math.max(maks, Number(m[2])); });
  return on + ('00' + (maks + 1)).slice(-3);
}
function yeniKullaniciId_(kullanicilar) {
  let maks = 0;
  kullanicilar.forEach(function (k) { const m = String(k.kullaniciId).match(/^U(\d+)$/); if (m) maks = Math.max(maks, Number(m[1])); });
  return 'U' + ('00' + (maks + 1)).slice(-3);
}

/**
 * p = { adSoyad, rol, lokasyonlar: [..] (veya tek lokasyonId) } → yeni davetli hesap + aktivasyon kodu (bir kez gösterilir).
 * Lokasyon kuralı: ADMIN/DENETCI → tüm lokasyonlar (boş liste = tümü); BOLGE → en az 1 (birden çok olabilir); diğerleri → tam 1; ONLINE → yalnız Merkez Depo.
 */
function personelEkle_(yonetici, p) {
  const adSoyad = String(p.adSoyad || '').trim().replace(/\s+/g, ' ');
  if (adSoyad.length < 3 || adSoyad.length > 60) throw hata('EKSIK_BILGI', 'Ad soyad 3-60 karakter olmalıdır.');
  const izinli = ATANABILIR_ROLLER[yonetici.rol] || [];
  if (izinli.indexOf(p.rol) < 0) { yetkisizDenemeKaydet_(yonetici, 'personelEkle:' + p.rol, {}); throw hata('YETKISIZ', 'Bu rolde personel tanımlama yetkiniz yok.'); }

  let loklar;
  if (TUM_LOKASYON_ROLLERI.indexOf(p.rol) >= 0) loklar = [];
  else {
    loklar = lokasyonListesi_(p.lokasyonlar || p.lokasyonId).filter(function (l, i, a) { return a.indexOf(l) === i; });
    if (!loklar.length) throw hata('EKSIK_BILGI', 'En az bir lokasyon seçin.');
    if (p.rol !== ROL.BOLGE && loklar.length > 1) throw hata('EKSIK_BILGI', 'Bu rolde personel yalnızca bir lokasyona atanabilir (birden çok lokasyon yalnızca Bölge Müdürü için).');
    loklar.forEach(function (l) {
      const lok = lokasyonGetir_(l);
      lokasyonYetkisiKontrol_(yonetici, l);
      if (p.rol === ROL.ONLINE && lok.tur !== LOKASYON_TURU.MERKEZ_DEPO) throw hata('YANLIS_LOKASYON', 'Online operasyon personeli yalnızca Merkez Depo\'ya atanabilir.');
    });
  }
  const lokMetin = loklar.join(',');

  return kilitle_(function () {
    const hepsi = tumKayitlar_(SAYFA.KULLANICI);
    // Çift tıklama koruması: aynı kişi aynı lokasyona son 2 dakikada eklendiyse reddet
    // (idempotentIslem_ kullanılmadı: sonucu kodu içerdiği için IslenenIstekler'e yazılmamalı)
    const tekrar = hepsi.some(function (k) {
      return k.adSoyad === adSoyad && k.lokasyonlar === lokMetin && k.olusturmaTarihi && Date.now() - new Date(k.olusturmaTarihi).getTime() < 120000;
    });
    if (tekrar) throw hata('TEKRAR', adSoyad + ' bu lokasyona az önce eklendi. Kodu kaybettiyseniz listeden "Yeni kod" üretin.');
    const yeni = { kullaniciId: yeniKullaniciId_(hepsi), kullaniciAdi: yeniKullaniciAdi_(hepsi), adSoyad: adSoyad, rol: p.rol, lokasyonlar: lokMetin,
      sifreHash: '', tuz: '', aktif: true, hataliGiris: 0, kilitli: false, oturumSurumu: 0, olusturan: yonetici.kullaniciId, olusturmaTarihi: new Date() };
    kayitEkle_(SAYFA.KULLANICI, yeni);
    const k = kayitBul_(SAYFA.KULLANICI, 'kullaniciId', yeni.kullaniciId);
    const kod = koduKaydet_(k, KOD_TURU.AKTIVASYON, yonetici.kullaniciId);
    denetim_(yonetici.kullaniciId, 'PERSONEL_EKLENDI', 'BASARILI', yeni.kullaniciAdi + ' ' + p.rol + ' ' + lokMetin);
    return { kullaniciAdi: yeni.kullaniciAdi, adSoyad: adSoyad, kod: kod.kod, tur: KOD_TURU.AKTIVASYON, sonGecerlilik: kod.sonGecerlilik };
  });
}

/** p = { kullaniciId } → davetliyse yeni aktivasyon kodu, etkinse şifre sıfırlama kodu. */
function kodVer_(yonetici, p) {
  return kilitle_(function () {
    const k = kayitBul_(SAYFA.KULLANICI, 'kullaniciId', p.kullaniciId);
    if (!k) throw hata('KULLANICI_YOK', 'Kullanıcı bulunamadı.');
    if (!yonetebilirMi_(yonetici, k)) { yetkisizDenemeKaydet_(yonetici, 'kodVer:' + k.kullaniciAdi, {}); throw hata('YETKISIZ', 'Bu hesabı yönetme yetkiniz yok.'); }
    if (k.aktif !== true) throw hata('HESAP_PASIF', 'Pasif hesaba kod verilemez; önce aktifleştirin.');
    const tur = k.sifreHash ? KOD_TURU.SIFIRLAMA : KOD_TURU.AKTIVASYON;
    const kod = koduKaydet_(k, tur, yonetici.kullaniciId);
    return { kullaniciAdi: k.kullaniciAdi, adSoyad: k.adSoyad, kod: kod.kod, tur: tur, sonGecerlilik: kod.sonGecerlilik };
  });
}

/** p = { kullaniciId, aktif: bool } — işten ayrılan personel pasifleşir; açık oturumları hemen kapanır. */
function kullaniciDurumDegistir_(yonetici, p) {
  return kilitle_(function () {
    const k = kayitBul_(SAYFA.KULLANICI, 'kullaniciId', p.kullaniciId);
    if (!k) throw hata('KULLANICI_YOK', 'Kullanıcı bulunamadı.');
    if (!yonetebilirMi_(yonetici, k)) { yetkisizDenemeKaydet_(yonetici, 'durum:' + k.kullaniciAdi, {}); throw hata('YETKISIZ', 'Bu hesabı yönetme yetkiniz yok.'); }
    const aktif = p.aktif === true;
    kayitGuncelle_(SAYFA.KULLANICI, k._satir, aktif ? { aktif: true } :
      { aktif: false, kodHash: '', kodTuz: '', kodTuru: '', kodSonGecerlilik: '', oturumSurumu: Number(k.oturumSurumu || 0) + 1 });
    denetim_(yonetici.kullaniciId, aktif ? 'HESAP_AKTIF' : 'HESAP_PASIF', 'BASARILI', k.kullaniciAdi);
    return { mesaj: k.adSoyad + (aktif ? ' aktifleştirildi.' : ' pasifleştirildi; açık oturumları kapatıldı.') };
  });
}

// ===================================================================== Kod.gs
/**
 * Kod.gs — Web App giriş noktası ve TEK API kapısı.
 *
 * İstemci (Uygulama.html) yalnızca şu sunucu fonksiyonlarını çağırır:
 *   girisYap(kullaniciAdi, sifre)                 → Auth.gs   (oturumsuz)
 *   hesapEtkinlestir(kullaniciAdi, kod, sifre)    → Hesap.gs  (oturumsuz, aktivasyon kodu şart)
 *   sifreSifirla(kullaniciAdi, kod, sifre)        → Hesap.gs  (oturumsuz, sıfırlama kodu şart)
 *   api(islem, token, payload)                    → burası    (oturum + rol kontrolü)
 * Böylece oturum ve ROL kontrolü tek bir yerde, atlanamaz biçimde yapılır.
 * Sonu "_" ile biten fonksiyonlar google.script.run ile çağrılamaz (Apps Script kuralı).
 *
 * GÜVENLİK KURALI: İş fonksiyonlarının (stokGiris_, sayimOnayla_ ...) adı MUTLAKA "_" ile bitmeli.
 * Bitmezse tarayıcıdan google.script.run.stokGiris({rol:'ADMIN'}, ...) diye sahte bir
 * kullanıcı nesnesiyle doğrudan çağrılabilir ve yetki kontrolü atlanır!
 */

function doGet() {
  return HtmlService.createTemplateFromFile('Index').evaluate()
    .setTitle('Kratz — Mağaza & Depo Stok Takip')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
}

function include(dosya) {
  return HtmlService.createHtmlOutputFromFile(dosya).getContent();
}

/** İşlem → izinli roller → fonksiyon. Yetki matrisi: docs/ANALIZ.md §2.3 */
function rotalar_() {
  const A = ROL.ADMIN, B = ROL.BOLGE, M = ROL.MUDUR, P = ROL.PERSONEL, D = ROL.DEPO, O = ROL.ONLINE, X = ROL.DENETCI;
  return {
    anaVeri:            { roller: [A, B, M, P, D, O, X], fn: anaVeri_ },
    urunAra:            { roller: [A, B, M, P, D, O, X], fn: urunAra_ },
    urunListesi:        { roller: [A, B, M, P, D, O, X], fn: urunListesi_ },
    stokSorgula:        { roller: [A, B, M, P, D, O, X], fn: stokSorgula_ },
    stokGiris:          { roller: [A, B, M, P, D, O],    fn: stokGiris_ },   // ONLINE yalnız IADE_GIRIS (fonksiyon içinde)
    stokCikis:          { roller: [A, B, M, P, O],       fn: stokCikis_ },   // DEPO çıkış yapamaz; ONLINE yalnız ONLINE_CIKIS
    transferBaslat:     { roller: [A, B, M, P, D],       fn: transferBaslat_ },
    transferListesi:    { roller: [A, B, M, P, D],       fn: transferListesi_ },
    transferTeslimAl:   { roller: [A, B, M, P, D],       fn: transferTeslimAl_ },
    transferReddet:     { roller: [A, B, M],             fn: transferReddet_ },
    transferIptal:      { roller: [A, B, M, P, D],       fn: transferIptal_ },
    islemGeriAl:        { roller: [A, B, M, P, D, O],    fn: islemGeriAl_ },
    islemDurumu:        { roller: [A, B, M, P, D, O],    fn: islemDurumu_ },
    sorunBildir:        { roller: [A, B, M, P, D, O],    fn: sorunBildir_ },
    urunDurumu:         { roller: [A, B, M, P, D, O, X], fn: urunDurumu_ },
    transferOnerileri:  { roller: [A, B, M, P, D],       fn: transferOnerileri_ },
    talepListesi:       { roller: [A, B, M, P, D],       fn: talepListesi_ },
    talepOlustur:       { roller: [A, B, M, P],          fn: talepOlustur_ },
    talepOnayla:        { roller: [A, B, M, P, D],       fn: talepOnayla_ },
    talepReddet:        { roller: [A, B, M, P, D],       fn: talepReddet_ },
    talepTeslim:        { roller: [A, B, M, P],          fn: talepTeslim_ },   // DEPO satış/teslim yapamaz
    talepIptal:         { roller: [A, B, M, P, D],       fn: talepIptal_ },
    sayimGir:           { roller: [A, B, M, P, D],       fn: sayimGir_ },
    bekleyenSayimlar:   { roller: [A, B, M],             fn: bekleyenSayimlar_ },
    sayimOnayla:        { roller: [A, B, M],             fn: sayimOnayla_ },
    hareketGecmisi:     { roller: [A, B, M, P, D, O, X], fn: hareketGecmisi_ }, // P/D/O yalnız kendi lokasyonu
    kullaniciListesi:   { roller: [A, B, M],             fn: kullaniciListesi_ },
    personelEkle:       { roller: [A, B, M],             fn: personelEkle_ },
    kodVer:             { roller: [A, B, M],             fn: kodVer_ },
    kullaniciDurum:     { roller: [A, B, M],             fn: kullaniciDurumDegistir_ },
    uyariListesi:       { roller: [A, B, M, X],          fn: uyariListesi_ },   // DENETCI görür, kapatamaz
    uyariKapat:         { roller: [A, B, M],             fn: uyariKapat_ },
    tutarlilikKontrol:  { roller: [A, X],                fn: function (k) { return kilitle_(function () { return tutarlilikKontrol_(k); }); } }
  };
}

/** İstemciden çağrılır: google.script.run.api('stokCikis', token, {...}) */
function api(islem, token, payload) {
  let kullanici = null;
  BELLEK_ = {};
  try {
    const rota = rotalar_()[islem];
    if (!rota) throw hata('GECERSIZ_ISLEM', 'Tanımsız işlem: ' + islem);
    kullanici = oturumDogrula_(token);
    if (rota.roller.indexOf(kullanici.rol) < 0) {
      yetkisizDenemeKaydet_(kullanici, islem, payload);
      throw hata('YETKISIZ', 'Bu işlem için yetkiniz yok (' + kullanici.rol + '). Deneme kayıt altına alındı.');
    }
    const data = rota.fn(kullanici, payload || {});
    return guvenliYanit_({ ok: true, data: data });
  } catch (e) {
    if (kullanici && e.code && e.code !== 'OTURUM_YOK') denetim_(kullanici.kullaniciId, islem, 'RED:' + e.code, e.message);
    return hataYaniti_(e);
  } finally { BELLEK_ = {}; }
}

/** google.script.run Date nesnesi taşıyamaz → JSON'a çevirip geri al (tarihler ISO metin olur). */
function guvenliYanit_(o) {
  return JSON.parse(JSON.stringify(o));
}

function hataYaniti_(e) {
  if (!e.code) {
    console.error(e && e.stack ? e.stack : e);
    return { ok: false, code: 'SUNUCU_HATASI', message: 'Beklenmeyen bir hata oluştu, işlem kaydedilmedi. Tekrar deneyin.' };
  }
  return guvenliYanit_({ ok: false, code: e.code, message: e.message, detay: e.detay || null });
}

/** Giriş sonrası istemcinin ihtiyaç duyduğu sabit veriler. */
function anaVeri_(kullanici) {
  const lokasyonlar = tumKayitlar_(SAYFA.LOKASYON).filter(function (l) { return l.aktif === true; })
    .map(function (l) { return { lokasyonId: l.lokasyonId, ad: l.ad, il: l.il, tur: l.tur, yetkili: lokasyonYetkisiVarMi_(kullanici, l.lokasyonId) }; });
  const raflar = tumKayitlar_(SAYFA.RAF).filter(function (r) { return r.aktif === true && r.tur !== RAF_TURU.AYRILMIS && lokasyonYetkisiVarMi_(kullanici, r.lokasyonId); })
    .map(function (r) { return { rafId: r.rafId, lokasyonId: r.lokasyonId, rafKodu: r.rafKodu, tur: r.tur }; });
  return {
    kullanici: kullanici,
    lokasyonlar: lokasyonlar,
    raflar: raflar,
    ayar: { maksTekIslem: ayar_('MAKS_TEK_ISLEM_ADET') }
  };
}

// ===================================================================== Urun.gs
/**
 * Urun.gs — Ürün arama, stok/konum sorgulama, hareket geçmişi ve ortak doğrulamalar.
 */

function buyukHarf_(s) { return String(s || '').toLocaleUpperCase('tr-TR').trim(); }

// ---------- Ortak doğrulamalar ----------
function urunGetir_(urunKodu) {
  // İkinci deneme: Türkçe büyütmede "gri" → "GRİ" olur, kodda ise "GRI" yazar.
  const u = kayitBul_(SAYFA.URUN, 'urunKodu', buyukHarf_(urunKodu)) || kayitBul_(SAYFA.URUN, 'urunKodu', String(urunKodu || '').trim().toUpperCase());
  if (!u) throw hata('URUN_YOK', '"' + urunKodu + '" kodlu ürün bulunamadı. Kodu kontrol edin veya ada göre arayın.');
  return u;
}
/** Satıştan kaldırılmış ürünle stok işlemi yapılamaz (yalnız sorgu ve sayım). (Senaryo E6) */
function aktifUrun_(urunKodu) {
  const u = urunGetir_(urunKodu);
  if (u.aktif !== true) throw hata('PASIF_URUN', u.urunKodu + ' satıştan kaldırılmış (pasif) bir üründür; giriş/çıkış/transfer yapılamaz. Merkez ile iletişime geçin.');
  return u;
}

function lokasyonGetir_(lokasyonId) {
  const l = kayitBul_(SAYFA.LOKASYON, 'lokasyonId', lokasyonId);
  if (!l || l.aktif !== true) throw hata('LOKASYON_YOK', 'Geçersiz veya pasif lokasyon: ' + lokasyonId);
  return l;
}

/** Raf gerçekten o lokasyona mı ait? (Senaryo S6 — yanlış depo/raf) */
function rafDogrula_(rafId, lokasyonId) {
  const r = kayitBul_(SAYFA.RAF, 'rafId', rafId);
  if (!r || r.aktif !== true) throw hata('RAF_YOK', 'Geçersiz veya pasif raf: ' + rafId);
  if (r.lokasyonId !== lokasyonId) throw hata('YANLIS_RAF', 'Seçilen raf (' + r.rafKodu + ') ' + lokasyonId + ' lokasyonuna ait değil.');
  if (r.tur === RAF_TURU.AYRILMIS) throw hata('AYRILMIS_RAF', 'Bu raftaki ürünler müşterilere ayrılmıştır. İşlemi Ayırma Talepleri ekranından yapın.');
  return r;
}

/**
 * Miktar ve ölçü birimi doğrulaması → her zaman ADET döner. (Senaryo S10, E4)
 * Giyimde stok birimi ADET'tir; KOLI yalnızca giriş kolaylığı içindir (koliIciAdet ile çarpılır).
 */
function miktarDogrula_(miktar, birim, urun, kullanici, buyukMiktarOnayi) {
  const n = Number(miktar);
  if (miktar === '' || miktar === null || !isFinite(n)) throw hata('GECERSIZ_MIKTAR', 'Miktar sayı olmalıdır.');
  if (n <= 0) throw hata('GECERSIZ_MIKTAR', 'Miktar 0\'dan büyük olmalıdır.');
  if (!Number.isInteger(n)) throw hata('GECERSIZ_MIKTAR', 'Giyim ürünleri adet ile izlenir; ondalıklı miktar girilemez.');
  birim = birim || 'ADET';
  let adet;
  if (birim === 'ADET') adet = n;
  else if (birim === 'KOLI') {
    const k = Number(urun.koliIciAdet);
    if (!k) throw hata('GECERSIZ_BIRIM', urun.urunKodu + ' için koli içi adet tanımlı değil; ADET ile giriş yapın.');
    adet = n * k;
  } else throw hata('GECERSIZ_BIRIM', 'Geçersiz birim: ' + birim + ' (ADET veya KOLI olmalı).');

  const maks = ayar_('MAKS_TEK_ISLEM_ADET');
  if (adet > maks) {
    const yetkili = yoneticiMi_(kullanici);
    if (!(yetkili && buyukMiktarOnayi === true)) {
      throw hata('MIKTAR_LIMIT', adet + ' adet, tek işlem sınırını (' + maks + ') aşıyor. Birimi (koli/adet) kontrol edin; doğruysa müdür onayıyla girilmelidir.', { adet: adet, maks: maks });
    }
  }
  return adet;
}

function stokAnahtari_(lokasyonId, rafId, urunKodu) { return [lokasyonId, rafId, urunKodu].join('|'); }

/** Tek raftaki mevcut miktar. */
function rafStogu_(lokasyonId, rafId, urunKodu) {
  const k = kayitBul_(SAYFA.STOK, 'stokAnahtari', stokAnahtari_(lokasyonId, rafId, urunKodu));
  return k ? Number(k.miktar) : 0;
}

/** Ürünün stok bulunduğu diğer raf/lokasyonlar (satılabilir raflar). Yanlış raf ve online alternatif için öneri. */
function alternatifStoklar_(urunKodu, haricLokasyonId, haricRafId) {
  const raflar = indeksle_(tumKayitlar_(SAYFA.RAF), 'rafId');
  const loklar = indeksle_(tumKayitlar_(SAYFA.LOKASYON), 'lokasyonId');
  return tumKayitlar_(SAYFA.STOK)
    .filter(function (s) {
      return s.urunKodu === urunKodu && Number(s.miktar) > 0 && !(s.lokasyonId === haricLokasyonId && s.rafId === haricRafId) &&
        satilabilirRaf_(raflar[s.rafId]);
    })
    .map(function (s) {
      return { lokasyonId: s.lokasyonId, lokasyonAdi: loklar[s.lokasyonId] ? loklar[s.lokasyonId].ad : s.lokasyonId, rafId: s.rafId, rafKodu: raflar[s.rafId].rafKodu, miktar: Number(s.miktar), ayniLokasyon: s.lokasyonId === haricLokasyonId };
    })
    .sort(function (a, b) { return (b.ayniLokasyon - a.ayniLokasyon) || (b.miktar - a.miktar); })
    .slice(0, 10);
}

function indeksle_(dizi, alan) { const o = {}; dizi.forEach(function (x) { o[x[alan]] = x; }); return o; }

// ---------- Arama ----------
/** Kod, barkod veya ad ile arama. Bulunamazsa benzer kodlar önerilir. (Senaryo S1) */
function urunAra_(kullanici, p) {
  const q = buyukHarf_(p.q), kodQ = String(p.q || '').trim().toUpperCase();
  if (q.length < 2) throw hata('ARAMA_KISA', 'En az 2 karakter girin.');
  const urunler = tumKayitlar_(SAYFA.URUN);
  const tam = urunler.filter(function (u) { return u.urunKodu === q || u.urunKodu === kodQ || String(u.barkod) === q; });
  const sonuc = tam.length ? tam : urunler.filter(function (u) {
    return [u.urunKodu, u.urunAdi, u.modelKodu, u.kategori, u.altKategori].some(function (alan) { return buyukHarf_(alan).indexOf(q) >= 0; }) || u.urunKodu.indexOf(kodQ) >= 0;
  });
  const ad = sonuc.length ? null : adDuzelt_(p.q, urunler);   // yazım hatası: eblise → elbise (Senaryo.gs)
  if (ad && ad.kesin) return { urunler: ad.urunler.slice(0, 25).map(urunOzet_), benzerler: [], duzeltme: ad.metin };
  let benzerler = sonuc.length ? [] : urunler
    .map(function (u) { return { u: u, d: levenshtein_(q, u.urunKodu) }; })
    .filter(function (x) { return x.d <= 3; })
    .sort(function (a, b) { return a.d - b.d; }).slice(0, 5).map(function (x) { return urunOzet_(x.u); });
  const adla = ad && (!benzerler.length || !/\d/.test(q));     // rakam varsa önce benzer kodlar önerilir
  if (adla) benzerler = ad.urunler.slice(0, 25).map(urunOzet_);
  return { urunler: sonuc.slice(0, 25).map(urunOzet_), benzerler: benzerler, duzeltme: adla ? ad.metin : '' };
}

/**
 * Tüm ürün kataloğu + her ürünün stok özeti (pasifler dahil, istemci filtreler).
 * lokasyonumda: kullanıcının yetkili olduğu lokasyonlardaki satılabilir stok (ADMIN için tüm zincir).
 */
function urunListesi_(kullanici) {
  const raflar = indeksle_(tumKayitlar_(SAYFA.RAF), 'rafId');
  const toplam = {}, satilabilir = {}, benim = {};
  tumKayitlar_(SAYFA.STOK).forEach(function (s) {
    const m = Number(s.miktar) || 0, k = s.urunKodu;
    const satis = satilabilirRaf_(raflar[s.rafId]);
    toplam[k] = (toplam[k] || 0) + m;
    if (satis) satilabilir[k] = (satilabilir[k] || 0) + m;
    if (satis && lokasyonYetkisiVarMi_(kullanici, s.lokasyonId)) benim[k] = (benim[k] || 0) + m;
  });
  const urunler = tumKayitlar_(SAYFA.URUN).map(function (u) {
    return Object.assign(urunOzet_(u), { modelKodu: u.modelKodu, satisFiyati: Number(u.satisFiyati) || 0,
      toplam: toplam[u.urunKodu] || 0, satilabilir: satilabilir[u.urunKodu] || 0, lokasyonumda: benim[u.urunKodu] || 0 });
  });
  // Kategori → türler sözlüğü (ekrandaki bağımlı "Tür" listesi için)
  const turler = {};
  urunler.forEach(function (u) {
    if (!u.kategori) return;
    turler[u.kategori] = turler[u.kategori] || [];
    if (u.altKategori && turler[u.kategori].indexOf(u.altKategori) < 0) turler[u.kategori].push(u.altKategori);
  });
  const trSirala = function (a, b) { return a.localeCompare(b, 'tr'); };
  Object.keys(turler).forEach(function (k) { turler[k].sort(trSirala); });
  return { urunler: urunler, kategoriler: Object.keys(turler).sort(trSirala), turler: turler, tumZincir: tumLokasyonMu_(kullanici) };
}

function urunOzet_(u) {
  return { urunKodu: u.urunKodu, barkod: String(u.barkod), urunAdi: u.urunAdi, kategori: u.kategori, altKategori: u.altKategori || '', renk: u.renk, beden: String(u.beden),
    birim: u.birim, koliIciAdet: Number(u.koliIciAdet) || 0, kritikSeviye: Number(u.kritikSeviye), aktif: u.aktif === true, modelKodu: u.modelKodu, gorsel: gorselUrl_(u) };
}

function levenshtein_(a, b) {
  a = String(a); b = String(b);
  const d = [];
  for (let i = 0; i <= a.length; i++) { d[i] = [i]; }
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  }
  return d[a.length][b.length];
}

// ---------- Stok ve konum sorgulama ----------
function stokSorgula_(kullanici, p) {
  const urun = urunGetir_(p.urunKodu);
  const raflar = indeksle_(tumKayitlar_(SAYFA.RAF), 'rafId');
  const loklar = indeksle_(tumKayitlar_(SAYFA.LOKASYON), 'lokasyonId');
  const satirlar = tumKayitlar_(SAYFA.STOK)
    .filter(function (s) { return s.urunKodu === urun.urunKodu && Number(s.miktar) !== 0; })
    .map(function (s) {
      const r = raflar[s.rafId] || {}, l = loklar[s.lokasyonId] || {};
      return { lokasyonId: s.lokasyonId, lokasyonAdi: l.ad, il: l.il, rafId: s.rafId, rafKodu: r.rafKodu, rafTuru: r.tur,
        miktar: Number(s.miktar), satilabilir: satilabilirRaf_(raflar[s.rafId]), benim: lokasyonYetkisiVarMi_(kullanici, s.lokasyonId) };
    })
    .sort(function (a, b) { return (b.benim - a.benim) || a.lokasyonId.localeCompare(b.lokasyonId); });
  const yolda = tumKayitlar_(SAYFA.TRANSFER)
    .filter(function (t) { return t.urunKodu === urun.urunKodu && t.durum === TRANSFER_DURUM.YOLDA; })
    .map(function (t) { return { transferId: t.transferId, kaynak: t.kaynakLokasyonId, hedef: t.hedefLokasyonId, miktar: Number(t.miktar) }; });
  const toplam = satirlar.reduce(function (s, x) { return s + x.miktar; }, 0);
  const satilabilir = satirlar.filter(function (x) { return x.satilabilir; }).reduce(function (s, x) { return s + x.miktar; }, 0);
  const ayrilmis = satirlar.filter(function (x) { return x.rafTuru === RAF_TURU.AYRILMIS; }).reduce(function (s, x) { return s + x.miktar; }, 0);
  return { ayrilmisToplam: ayrilmis, urun: urunOzet_(urun), satirlar: satirlar, yolda: yolda, toplam: toplam, satilabilirToplam: satilabilir };
}

// ---------- Hareket geçmişi ----------
/** Kim, ne zaman, nerede, ne yaptı. PERSONEL/ONLINE yalnız kendi lokasyonlarını görür. */
function hareketGecmisi_(kullanici, p) {
  const limit = Math.min(Number(p.limit) || 50, 200);
  const kullanicilar = indeksle_(tumKayitlar_(SAYFA.KULLANICI), 'kullaniciId');
  const raflar = indeksle_(tumKayitlar_(SAYFA.RAF), 'rafId');
  const yonetici = yoneticiMi_(kullanici) || kullanici.rol === ROL.DENETCI;
  const urunKodu = p.urunKodu ? String(p.urunKodu).trim().toUpperCase() : '';
  const hepsi = tumKayitlar_(SAYFA.HAREKET), iptal = {};
  hepsi.forEach(function (h) { if (h.tur === HAREKET.IPTAL) iptal[String(h.referans).slice(IPTAL_ONEK.length)] = true; });
  return hepsi
    .filter(function (h) {
      if (!lokasyonYetkisiVarMi_(kullanici, h.lokasyonId)) return false;
      if (!yonetici && p.kullaniciId && p.kullaniciId !== kullanici.kullaniciId) return false;
      if (urunKodu && h.urunKodu !== urunKodu) return false;
      if (p.lokasyonId && h.lokasyonId !== p.lokasyonId) return false;
      if (p.kullaniciId && h.kullaniciId !== p.kullaniciId) return false;
      if (p.tur && h.tur !== p.tur) return false;
      return true;
    })
    .reverse().slice(0, limit)
    .map(function (h) {
      return { hareketId: h.hareketId, tarih: h.tarih, tur: h.tur, urunKodu: h.urunKodu, lokasyonId: h.lokasyonId,
        rafKodu: (raflar[h.rafId] || {}).rafKodu || h.rafId, miktar: Number(h.miktar), oncekiMiktar: h.oncekiMiktar, sonrakiMiktar: h.sonrakiMiktar,
        kullanici: (kullanicilar[h.kullaniciId] || {}).adSoyad || h.kullaniciId, referans: h.referans, aciklama: h.aciklama,
        geriAlindi: iptal[h.hareketId] === true,
        geriAlinabilir: !iptal[h.hareketId] && kullanici.rol !== ROL.DENETCI && GERI_ALINABILIR.indexOf(h.tur) >= 0 && geriAlmaYetkisi_(kullanici, h.kullaniciId, h.tarih) };
    });
}

// ===================================================================== Stok.gs
/**
 * Stok.gs — Stok girişi ve çıkışı + tüm işlemlerin kullandığı çekirdek stok değiştirme.
 *
 * KURAL: Stok sayfası yalnızca stokDegistir_ ile değişir ve her değişiklik için
 * Hareketler'e bir satır yazılır. Böylece Stok = Hareketlerin toplamı olur (tutarlılık kontrolü bunu doğrular).
 * Sheets'te transaction olmadığı için: önce TÜM doğrulamalar, sonra yazmalar.
 */

/** Kilit İÇİNDE çağrılmalıdır. delta: +giriş / −çıkış. Stok eksiye düşemez. (Senaryo S2) */
function stokDegistir_(lokasyonId, rafId, urunKodu, delta, kullanici) {
  const anahtar = stokAnahtari_(lokasyonId, rafId, urunKodu);
  const k = kayitBul_(SAYFA.STOK, 'stokAnahtari', anahtar);
  const once = k ? Number(k.miktar) : 0;
  const sonra = once + delta;
  if (sonra < 0) {
    throw hata('STOK_YETERSIZ', 'Yetersiz stok: rafta ' + once + ' adet var, ' + (-delta) + ' adet çıkış istendi.',
      { mevcut: once, istenen: -delta, alternatifler: alternatifStoklar_(urunKodu, lokasyonId, rafId) });
  }
  const zaman = new Date();
  if (k) kayitGuncelle_(SAYFA.STOK, k._satir, { miktar: sonra, sonGuncelleme: zaman, sonGuncelleyen: kullanici.kullaniciId });
  else kayitEkle_(SAYFA.STOK, { stokAnahtari: anahtar, lokasyonId: lokasyonId, rafId: rafId, urunKodu: urunKodu, miktar: sonra, sonGuncelleme: zaman, sonGuncelleyen: kullanici.kullaniciId });
  return { once: once, sonra: sonra };
}

function hareketYaz_(h) {
  const id = kimlik_('H');
  kayitEkle_(SAYFA.HAREKET, Object.assign({ hareketId: id, tarih: new Date(), faturaKodu: BIRIM_ ? fisKodu_() : '' }, h));
  return id;
}

/** Değiştir + hareket yaz, tek adımda. */
function stokHareketi_(kullanici, o) {
  const s = stokDegistir_(o.lokasyonId, o.rafId, o.urunKodu, o.miktar, kullanici);
  const id = hareketYaz_({ istekId: o.istekId || '', tur: o.tur, urunKodu: o.urunKodu, lokasyonId: o.lokasyonId, rafId: o.rafId,
    miktar: o.miktar, oncekiMiktar: s.once, sonrakiMiktar: s.sonra, kullaniciId: kullanici.kullaniciId, referans: o.referans || '', aciklama: o.aciklama || '' });
  return { hareketId: id, once: s.once, sonra: s.sonra };
}

function urunEtiketi_(u) { return u.urunAdi + ' (' + u.renk + ' / ' + u.beden + ')'; }

// ---------- STOK GİRİŞİ ----------
/**
 * p = { istekId, urunKodu, lokasyonId, rafId, miktar, birim: 'ADET'|'KOLI', tur: 'GIRIS'|'IADE_GIRIS',
 *       hasarli: bool, referans (irsaliye/sipariş no), aciklama, buyukMiktarOnayi }
 */
function stokGiris_(kullanici, p) {
  const tur = p.tur || HAREKET.GIRIS;
  if ([HAREKET.GIRIS, HAREKET.IADE_GIRIS].indexOf(tur) < 0) throw hata('GECERSIZ_TUR', 'Geçersiz giriş türü.');
  if (kullanici.rol === ROL.ONLINE && tur !== HAREKET.IADE_GIRIS) {
    yetkisizDenemeKaydet_(kullanici, 'stokGiris:' + tur, p);
    throw hata('YETKISIZ', 'Online operasyon yalnızca müşteri iadesi girişi yapabilir.');
  }
  const urun = aktifUrun_(p.urunKodu);
  lokasyonGetir_(p.lokasyonId);
  lokasyonYetkisiKontrol_(kullanici, p.lokasyonId);
  const raf = rafDogrula_(p.rafId, p.lokasyonId);
  // Hasarlı iade satış rafına konamaz (Senaryo E7)
  if (p.hasarli === true && raf.tur !== RAF_TURU.IADE) throw hata('YANLIS_RAF', 'Hasarlı ürün yalnızca İADE/HASARLI rafına alınabilir, satış/depo rafına konamaz.');
  if (tur === HAREKET.GIRIS && !String(p.referans || '').trim()) throw hata('EKSIK_BILGI', 'Mal kabul için irsaliye numarası zorunludur.');
  if (tur === HAREKET.IADE_GIRIS && !p.referans) throw hata('EKSIK_BILGI', 'İade girişi için sipariş/fiş numarası zorunludur.');
  const adet = miktarDogrula_(p.miktar, p.birim, urun, kullanici, p.buyukMiktarOnayi);

  return idempotentIslem_(kullanici, 'stokGiris', p.istekId, function () {
    benzerIslemKontrol_(kullanici, tur, urun.urunKodu, p.rafId, adet, p);
    const fissiz = tur === HAREKET.IADE_GIRIS && iadeKontrol_(kullanici, p, urun, adet);
    const r = stokHareketi_(kullanici, { istekId: p.istekId, tur: tur, urunKodu: urun.urunKodu, lokasyonId: p.lokasyonId, rafId: p.rafId,
      miktar: adet, referans: p.referans, aciklama: (fissiz ? '[FİŞ BULUNAMADI] ' : '') + (p.hasarli ? '[HASARLI] ' : '') + (p.aciklama || '') });
    kritikStokKontrol_(p.lokasyonId, urun);
    return { mesaj: adet + ' adet ' + urunEtiketi_(urun) + ' → ' + raf.rafKodu + ' rafına eklendi.', hareketId: r.hareketId, yeniMiktar: r.sonra };
  });
}

// ---------- STOK ÇIKIŞI ----------
/**
 * p = { istekId, urunKodu, lokasyonId, rafId, miktar, birim, tur: 'SATIS_CIKIS'|'ONLINE_CIKIS'|'FIRE_CIKIS', referans, aciklama }
 */
function stokCikis_(kullanici, p) {
  const tur = p.tur || HAREKET.SATIS_CIKIS;
  if ([HAREKET.SATIS_CIKIS, HAREKET.ONLINE_CIKIS, HAREKET.FIRE_CIKIS].indexOf(tur) < 0) throw hata('GECERSIZ_TUR', 'Geçersiz çıkış türü.');
  if (kullanici.rol === ROL.ONLINE && tur !== HAREKET.ONLINE_CIKIS) {
    yetkisizDenemeKaydet_(kullanici, 'stokCikis:' + tur, p);
    throw hata('YETKISIZ', 'Online operasyon yalnızca online sipariş çıkışı yapabilir.');
  }
  if (tur === HAREKET.FIRE_CIKIS && !yoneticiMi_(kullanici)) {
    yetkisizDenemeKaydet_(kullanici, 'stokCikis:FIRE', p);
    throw hata('YETKISIZ', 'Fire/imha çıkışı yalnızca müdür tarafından yapılabilir.');
  }
  const urun = aktifUrun_(p.urunKodu);
  const lok = lokasyonGetir_(p.lokasyonId);
  lokasyonYetkisiKontrol_(kullanici, p.lokasyonId);
  const raf = rafDogrula_(p.rafId, p.lokasyonId);
  if (tur === HAREKET.ONLINE_CIKIS) {
    if (lok.tur !== LOKASYON_TURU.MERKEZ_DEPO) throw hata('YANLIS_LOKASYON', 'Online siparişler yalnızca Merkez Depo\'dan karşılanır.');
    if (!p.referans) throw hata('EKSIK_BILGI', 'Online çıkış için sipariş numarası zorunludur.');
  }
  if (tur === HAREKET.SATIS_CIKIS && lok.tur !== LOKASYON_TURU.MAGAZA) throw hata('YANLIS_LOKASYON', 'Merkez depoda mağaza satışı yapılamaz. Online sipariş çıkışı seçin ya da ürünü mağazaya transfer edin.');
  if (tur === HAREKET.FIRE_CIKIS && !String(p.aciklama || '').trim()) throw hata('EKSIK_BILGI', 'Fire/imha için açıklama zorunludur.');
  if (raf.tur === RAF_TURU.IADE && tur !== HAREKET.FIRE_CIKIS) throw hata('YANLIS_RAF', 'İade/hasarlı rafından satış yapılamaz.');
  const adet = miktarDogrula_(p.miktar, p.birim, urun, kullanici, p.buyukMiktarOnayi);
  if (tur === HAREKET.SATIS_CIKIS && adet > ayar_('BELGESIZ_SATIS_ADET') && !String(p.referans || '').trim()) {
    throw hata('EKSIK_BILGI', ayar_('BELGESIZ_SATIS_ADET') + ' adedin üzerindeki satışta fiş numarası zorunludur.');
  }

  return idempotentIslem_(kullanici, 'stokCikis', p.istekId, function () {
    // Kontrol KİLİT İÇİNDE stokDegistir_ tarafından yapılır → eşzamanlı iki çıkışta ikincisi yetersiz stok alır (S5).
    benzerIslemKontrol_(kullanici, tur, urun.urunKodu, p.rafId, -adet, p);
    degisenStokKontrol_(kullanici, p, p.lokasyonId, p.rafId, urun.urunKodu, adet);
    const r = stokHareketi_(kullanici, { istekId: p.istekId, tur: tur, urunKodu: urun.urunKodu, lokasyonId: p.lokasyonId, rafId: p.rafId,
      miktar: -adet, referans: p.referans, aciklama: p.aciklama });
    const kritik = kritikStokKontrol_(p.lokasyonId, urun);
    return { mesaj: adet + ' adet ' + urunEtiketi_(urun) + ' ' + raf.rafKodu + ' rafından düşüldü. Kalan: ' + r.sonra,
      hareketId: r.hareketId, yeniMiktar: r.sonra, kritikUyari: kritik };
  });
}

// ===================================================================== Transfer.gs
/**
 * Transfer.gs — Raf ↔ raf (aynı lokasyon, anında) ve lokasyon ↔ lokasyon (iki aşamalı) transfer.
 *
 * Lokasyonlar arası transfer: TRANSFER_CIKIS ile kaynaktan düşer, durum YOLDA olur.
 * Hedef "Teslim Al" diyene kadar mal hiçbir rafta görünmez (stokSorgula "yolda" listesinde görünür).
 * Teslim alınmazsa: gecikme uyarısı (Senaryo S8); hedef müdür reddederse mal kaynağa geri döner.
 */

/**
 * p = { istekId, urunKodu, miktar, birim, kaynakLokasyonId, kaynakRafId, hedefLokasyonId, hedefRafId(aynı lokasyonsa zorunlu), aciklama }
 */
function transferBaslat_(kullanici, p) {
  const urun = aktifUrun_(p.urunKodu);
  lokasyonGetir_(p.kaynakLokasyonId);
  lokasyonGetir_(p.hedefLokasyonId);
  lokasyonYetkisiKontrol_(kullanici, p.kaynakLokasyonId); // gönderen kaynağın personeli olmalı
  const kaynakRaf = rafDogrula_(p.kaynakRafId, p.kaynakLokasyonId);
  const adet = miktarDogrula_(p.miktar, p.birim, urun, kullanici, p.buyukMiktarOnayi);
  const ayniLokasyon = p.kaynakLokasyonId === p.hedefLokasyonId;

  if (ayniLokasyon) {
    const hedefRaf = rafDogrula_(p.hedefRafId, p.hedefLokasyonId);
    if (hedefRaf.rafId === kaynakRaf.rafId) throw hata('AYNI_RAF', 'Kaynak ve hedef raf aynı olamaz.');
    if (kaynakRaf.tur === RAF_TURU.IADE && hedefRaf.tur !== RAF_TURU.IADE && !(yoneticiMi_(kullanici) && String(p.aciklama || '').trim())) {
      throw hata('IADE_RAFI', 'İADE rafındaki ürün satışa dönemez. Ürün kontrol edilip sağlam bulunduysa müdür, açıklama yazarak taşıyabilir.');
    }
    return idempotentIslem_(kullanici, 'rafTransfer', p.istekId, function () {
      const ref = kimlik_('RT');
      stokHareketi_(kullanici, { istekId: p.istekId, tur: HAREKET.RAF_TRANSFER_CIKIS, urunKodu: urun.urunKodu, lokasyonId: p.kaynakLokasyonId, rafId: kaynakRaf.rafId, miktar: -adet, referans: ref, aciklama: p.aciklama });
      const r = stokHareketi_(kullanici, { istekId: p.istekId, tur: HAREKET.RAF_TRANSFER_GIRIS, urunKodu: urun.urunKodu, lokasyonId: p.hedefLokasyonId, rafId: hedefRaf.rafId, miktar: adet, referans: ref, aciklama: p.aciklama });
      kritikStokKontrol_(p.kaynakLokasyonId, urun); // IADE rafına taşındıysa satılabilir stok azalmış olabilir
      return { mesaj: adet + ' adet ' + urunEtiketi_(urun) + ' ' + kaynakRaf.rafKodu + ' → ' + hedefRaf.rafKodu + ' taşındı.', referans: ref, yeniMiktar: r.sonra };
    });
  }

  return idempotentIslem_(kullanici, 'transferBaslat', p.istekId, function () {
    benzerIslemKontrol_(kullanici, HAREKET.TRANSFER_CIKIS, urun.urunKodu, kaynakRaf.rafId, -adet, p);
    degisenStokKontrol_(kullanici, p, p.kaynakLokasyonId, kaynakRaf.rafId, urun.urunKodu, adet);
    const tid = kimlik_('TR');
    stokHareketi_(kullanici, { istekId: p.istekId, tur: HAREKET.TRANSFER_CIKIS, urunKodu: urun.urunKodu, lokasyonId: p.kaynakLokasyonId, rafId: kaynakRaf.rafId, miktar: -adet, referans: tid, aciklama: '→ ' + p.hedefLokasyonId + ' ' + (p.aciklama || '') });
    kayitEkle_(SAYFA.TRANSFER, { transferId: tid, urunKodu: urun.urunKodu, miktar: adet, kaynakLokasyonId: p.kaynakLokasyonId, kaynakRafId: kaynakRaf.rafId,
      hedefLokasyonId: p.hedefLokasyonId, hedefRafId: '', durum: TRANSFER_DURUM.YOLDA, baslatan: kullanici.kullaniciId, baslamaTarihi: new Date(), not: p.aciklama || '' });
    kritikStokKontrol_(p.kaynakLokasyonId, urun);
    return { mesaj: 'Transfer ' + tid + ' başlatıldı: ' + adet + ' adet ' + urunEtiketi_(urun) + ' → ' + p.hedefLokasyonId + '. Hedef teslim alana kadar "YOLDA" görünecek.', transferId: tid };
  });
}

/** Kullanıcının lokasyonlarına gelen ve oradan giden açık transferler. */
function transferListesi_(kullanici, p) {
  gecikmeTara_();
  const sadeceAcik = p.tumu !== true, sinir = ayar_('TRANSFER_GECIKME_SAAT'), raflar = indeksle_(tumKayitlar_(SAYFA.RAF), 'rafId');
  return tumKayitlar_(SAYFA.TRANSFER)
    .filter(function (t) {
      const ilgili = lokasyonYetkisiVarMi_(kullanici, t.hedefLokasyonId) || lokasyonYetkisiVarMi_(kullanici, t.kaynakLokasyonId);
      return ilgili && (!sadeceAcik || t.durum === TRANSFER_DURUM.YOLDA);
    })
    .reverse().slice(0, 100)
    .map(function (t) {
      const saat = Math.floor((Date.now() - new Date(t.baslamaTarihi).getTime()) / 3600000);
      return { iadeden: (raflar[t.kaynakRafId] || {}).tur === RAF_TURU.IADE, bekleyenSaat: saat, gecikti: t.durum === TRANSFER_DURUM.YOLDA && saat >= sinir,
        geriCagrilabilir: t.durum === TRANSFER_DURUM.YOLDA && lokasyonYetkisiVarMi_(kullanici, t.kaynakLokasyonId) && geriAlmaYetkisi_(kullanici, t.baslatan, t.baslamaTarihi),
        transferId: t.transferId, urunKodu: t.urunKodu, miktar: Number(t.miktar), kaynak: t.kaynakLokasyonId, hedef: t.hedefLokasyonId,
        durum: t.durum, baslamaTarihi: t.baslamaTarihi, gelen: lokasyonYetkisiVarMi_(kullanici, t.hedefLokasyonId), teslimMiktar: t.teslimMiktar };
    });
}

/**
 * Hedef lokasyon teslim alır. Eksik gelirse fark uyarısı oluşur.
 * p = { istekId, transferId, hedefRafId, teslimMiktar }
 */
function transferTeslimAl_(kullanici, p) {
  return idempotentIslem_(kullanici, 'transferTeslimAl', p.istekId, function () {
    const t = kayitBul_(SAYFA.TRANSFER, 'transferId', p.transferId);
    if (!t) throw hata('TRANSFER_YOK', 'Transfer bulunamadı: ' + p.transferId);
    // Durum kilit içinde okunur → iki kişi aynı anda teslim alamaz.
    if (t.durum !== TRANSFER_DURUM.YOLDA) throw hata('TRANSFER_DURUMU', 'Bu transfer zaten "' + t.durum + '" durumunda; tekrar teslim alınamaz.');
    lokasyonYetkisiKontrol_(kullanici, t.hedefLokasyonId);
    const raf = rafDogrula_(p.hedefRafId, t.hedefLokasyonId);
    const kaynakRaf = kayitBul_(SAYFA.RAF, 'rafId', t.kaynakRafId);
    if (kaynakRaf && kaynakRaf.tur === RAF_TURU.IADE && raf.tur !== RAF_TURU.IADE) throw hata('IADE_RAFI', 'Bu ürün İADE rafından gönderildi (hasarlı olabilir). Yalnızca İADE rafına teslim alın.');
    const gonderilen = Number(t.miktar);
    const teslim = Number(p.teslimMiktar);
    if (!Number.isInteger(teslim) || teslim < 0 || teslim > gonderilen) {
      throw hata('GECERSIZ_MIKTAR', 'Teslim miktarı 0 ile gönderilen miktar (' + gonderilen + ') arasında tam sayı olmalıdır.');
    }
    const urun = urunGetir_(t.urunKodu);
    if (teslim > 0) {
      stokHareketi_(kullanici, { istekId: p.istekId, tur: HAREKET.TRANSFER_GIRIS, urunKodu: t.urunKodu, lokasyonId: t.hedefLokasyonId, rafId: raf.rafId, miktar: teslim, referans: t.transferId, aciklama: '← ' + t.kaynakLokasyonId });
    }
    const eksik = gonderilen - teslim;
    kayitGuncelle_(SAYFA.TRANSFER, t._satir, { durum: eksik > 0 ? TRANSFER_DURUM.EKSIK_TESLIM : TRANSFER_DURUM.TESLIM_ALINDI,
      hedefRafId: raf.rafId, teslimAlan: kullanici.kullaniciId, teslimTarihi: new Date(), teslimMiktar: teslim });
    uyariKapatReferans_(UYARI_TURU.TRANSFER_GECIKME, t.transferId, kullanici);
    if (eksik > 0) {
      uyariOlustur_(UYARI_TURU.TRANSFER_FARKI, 'YUKSEK', t.kaynakLokasyonId, t.urunKodu, t.transferId,
        t.transferId + ': ' + gonderilen + ' adet gönderildi, ' + t.hedefLokasyonId + ' yalnızca ' + teslim + ' adet teslim aldı (' + eksik + ' eksik). İnceleme gerekli.');
    }
    kritikStokKontrol_(t.hedefLokasyonId, urun);
    return { mesaj: teslim + ' adet teslim alındı' + (eksik > 0 ? ', ' + eksik + ' adet EKSİK — fark uyarısı oluşturuldu.' : '.'), eksik: eksik };
  });
}

/** Hedef müdür reddeder (yanlış ürün/beden geldi vb.) → stok kaynak rafa geri yazılır. p = { istekId, transferId, neden } */
function transferReddet_(kullanici, p) {
  if (!p.neden) throw hata('EKSIK_BILGI', 'Red nedeni zorunludur.');
  return idempotentIslem_(kullanici, 'transferReddet', p.istekId, function () {
    const t = kayitBul_(SAYFA.TRANSFER, 'transferId', p.transferId);
    if (!t) throw hata('TRANSFER_YOK', 'Transfer bulunamadı.');
    if (t.durum !== TRANSFER_DURUM.YOLDA) throw hata('TRANSFER_DURUMU', 'Yalnızca YOLDA olan transfer reddedilebilir (şu an: ' + t.durum + ').');
    lokasyonYetkisiKontrol_(kullanici, t.hedefLokasyonId);
    stokHareketi_(kullanici, { istekId: p.istekId, tur: HAREKET.TRANSFER_IADE, urunKodu: t.urunKodu, lokasyonId: t.kaynakLokasyonId, rafId: t.kaynakRafId,
      miktar: Number(t.miktar), referans: t.transferId, aciklama: 'Reddedildi: ' + p.neden });
    kayitGuncelle_(SAYFA.TRANSFER, t._satir, { durum: TRANSFER_DURUM.REDDEDILDI, teslimAlan: kullanici.kullaniciId, teslimTarihi: new Date(), teslimMiktar: 0, not: t.not + ' | RED: ' + p.neden });
    uyariKapatReferans_(UYARI_TURU.TRANSFER_GECIKME, t.transferId, kullanici);
    kritikStokKontrol_(t.kaynakLokasyonId, urunGetir_(t.urunKodu));
    return { mesaj: 'Transfer reddedildi; ' + t.miktar + ' adet kaynak rafa (' + t.kaynakLokasyonId + ') geri yazıldı.' };
  });
}

// ===================================================================== Sayim.gs
/**
 * Sayim.gs — Fiziksel sayım ve stok farkı düzeltme. (Senaryo S7 + S9)
 *
 * İş kuralı:
 *  - PERSONEL sayım girer; fark varsa stok DEĞİŞMEZ, kayıt ONAY_BEKLIYOR olur ve müdüre uyarı düşer.
 *  - MUDUR/ADMIN girdiği sayımda küçük fark anında uygulanır; SAYIM_ONAY_ADET üstünü başka bir yönetici onaylar.
 *  - Onayda fark (sayılan − sistem) DELTA olarak uygulanır; sayımdan sonra satış olduysa
 *    mutlak değer yazmak o satışı yok ederdi. Bu durum onaylayana ayrıca bildirilir.
 */

/** p = { istekId, lokasyonId, rafId, urunKodu, sayilanMiktar, aciklama } */
function sayimGir_(kullanici, p) {
  const urun = urunGetir_(p.urunKodu); // pasif ürün de sayılabilir
  lokasyonGetir_(p.lokasyonId);
  lokasyonYetkisiKontrol_(kullanici, p.lokasyonId);
  const raf = rafDogrula_(p.rafId, p.lokasyonId);
  const sayilan = Number(p.sayilanMiktar);
  if (p.sayilanMiktar === '' || !Number.isInteger(sayilan) || sayilan < 0) throw hata('GECERSIZ_MIKTAR', 'Sayılan miktar 0 veya pozitif tam sayı olmalıdır.');

  return idempotentIslem_(kullanici, 'sayimGir', p.istekId, function () {
    // Bekleyen sayım varken ikincisi işlenirse aynı fark stoka iki kez uygulanırdı.
    const bekleyen = tumKayitlar_(SAYFA.SAYIM).some(function (s) { return s.durum === SAYIM_DURUM.ONAY_BEKLIYOR && s.rafId === raf.rafId && s.urunKodu === urun.urunKodu; });
    if (bekleyen) throw hata('SAYIM_BEKLIYOR', 'Bu raf ve ürün için onay bekleyen bir sayım var. Önce o sayım onaylanmalı ya da reddedilmeli.');
    const sistem = rafStogu_(p.lokasyonId, raf.rafId, urun.urunKodu);
    const fark = sayilan - sistem;
    const yetkili = yoneticiMi_(kullanici) && Math.abs(fark) <= ayar_('SAYIM_ONAY_ADET');   // büyük farkı ikinci bir yönetici onaylar
    const sid = kimlik_('SY');
    let durum, mesaj;
    if (fark === 0) {
      durum = SAYIM_DURUM.ESLESTI; mesaj = 'Sayım sistemle eşleşti (' + sayilan + ' adet).';
    } else if (yetkili) {
      stokHareketi_(kullanici, { istekId: p.istekId, tur: HAREKET.SAYIM_DUZELTME, urunKodu: urun.urunKodu, lokasyonId: p.lokasyonId, rafId: raf.rafId, miktar: fark, referans: sid, aciklama: p.aciklama });
      kritikStokKontrol_(p.lokasyonId, urun);
      durum = SAYIM_DURUM.ONAYLANDI; mesaj = 'Fark ' + (fark > 0 ? '+' : '') + fark + ' adet; stok düzeltildi.';
    } else {
      durum = SAYIM_DURUM.ONAY_BEKLIYOR;
      uyariOlustur_(UYARI_TURU.SAYIM_FARKI, Math.abs(fark) >= 5 ? 'YUKSEK' : 'ORTA', p.lokasyonId, urun.urunKodu, sid,
        raf.rafKodu + ' / ' + urunEtiketi_(urun) + ': sistem ' + sistem + ', sayılan ' + sayilan + ' (fark ' + fark + '). Onay bekliyor.');
      mesaj = 'Fark tespit edildi (' + (fark > 0 ? '+' : '') + fark + '). Stok değiştirilmedi; ' + (yoneticiMi_(kullanici) ? 'fark büyük olduğu için başka bir yöneticinin' : 'müdür') + ' onayına gönderildi.';
    }
    kayitEkle_(SAYFA.SAYIM, { sayimId: sid, tarih: new Date(), lokasyonId: p.lokasyonId, rafId: raf.rafId, urunKodu: urun.urunKodu, sistemMiktar: sistem,
      sayilanMiktar: sayilan, fark: fark, durum: durum, sayan: kullanici.kullaniciId, onaylayan: durum === SAYIM_DURUM.ONAYLANDI ? kullanici.kullaniciId : '',
      onayTarihi: durum === SAYIM_DURUM.ONAYLANDI ? new Date() : '', aciklama: p.aciklama || '' });
    return { sayimId: sid, durum: durum, fark: fark, sistem: sistem, mesaj: mesaj };
  });
}

function bekleyenSayimlar_(kullanici) {
  return tumKayitlar_(SAYFA.SAYIM)
    .filter(function (s) { return s.durum === SAYIM_DURUM.ONAY_BEKLIYOR && lokasyonYetkisiVarMi_(kullanici, s.lokasyonId); })
    .map(function (s) { return { sayimId: s.sayimId, tarih: s.tarih, lokasyonId: s.lokasyonId, rafId: s.rafId, urunKodu: s.urunKodu, sistemMiktar: s.sistemMiktar, sayilanMiktar: s.sayilanMiktar, fark: s.fark, sayan: s.sayan, aciklama: s.aciklama }; });
}

/** p = { istekId, sayimId, karar: 'ONAY'|'RED', aciklama } */
function sayimOnayla_(kullanici, p) {
  if (['ONAY', 'RED'].indexOf(p.karar) < 0) throw hata('GECERSIZ_KARAR', 'Karar ONAY veya RED olmalı.');
  return idempotentIslem_(kullanici, 'sayimOnayla', p.istekId, function () {
    const s = kayitBul_(SAYFA.SAYIM, 'sayimId', p.sayimId);
    if (!s) throw hata('SAYIM_YOK', 'Sayım kaydı bulunamadı.');
    if (s.durum !== SAYIM_DURUM.ONAY_BEKLIYOR) throw hata('SAYIM_DURUMU', 'Bu sayım zaten "' + s.durum + '".');
    lokasyonYetkisiKontrol_(kullanici, s.lokasyonId);
    if (s.sayan === kullanici.kullaniciId) throw hata('GOREV_AYRILIGI', 'Kendi girdiğiniz sayımı onaylayamazsınız.');

    let ek = '';
    if (p.karar === 'ONAY') {
      const sonradanHareket = tumKayitlar_(SAYFA.HAREKET).filter(function (h) {
        return h.lokasyonId === s.lokasyonId && h.rafId === s.rafId && h.urunKodu === s.urunKodu && new Date(h.tarih) > new Date(s.tarih);
      }).length;
      if (sonradanHareket > 0) ek = ' Not: sayımdan sonra bu rafta ' + sonradanHareket + ' hareket olmuş; fark delta olarak uygulandı.';
      stokHareketi_(kullanici, { istekId: p.istekId, tur: HAREKET.SAYIM_DUZELTME, urunKodu: s.urunKodu, lokasyonId: s.lokasyonId, rafId: s.rafId,
        miktar: Number(s.fark), referans: s.sayimId, aciklama: 'Onay: ' + (p.aciklama || '') });
      kritikStokKontrol_(s.lokasyonId, urunGetir_(s.urunKodu));
    }
    kayitGuncelle_(SAYFA.SAYIM, s._satir, { durum: p.karar === 'ONAY' ? SAYIM_DURUM.ONAYLANDI : SAYIM_DURUM.REDDEDILDI, onaylayan: kullanici.kullaniciId, onayTarihi: new Date() });
    uyariKapatReferans_(UYARI_TURU.SAYIM_FARKI, s.sayimId, kullanici);
    return { mesaj: (p.karar === 'ONAY' ? 'Sayım farkı (' + s.fark + ') stoka işlendi.' : 'Sayım reddedildi; yeniden sayım isteyin.') + ek };
  });
}

// ===================================================================== Uyari.gs
/**
 * Uyari.gs — Uyarı mekanizması: kritik stok, transfer gecikmesi/farkı, sayım farkı,
 * yetkisiz işlem, kilitlenen hesap, veri tutarsızlığı. Periyodik kontroller.
 */

/** Aynı tür + lokasyon + ürün + referans için AÇIK uyarı varsa yenisini açmaz (uyarı yağmurunu önler). */
function uyariOlustur_(tur, seviye, lokasyonId, urunKodu, referans, mesaj) {
  const acik = tumKayitlar_(SAYFA.UYARI).some(function (u) {
    return u.durum === 'ACIK' && u.tur === tur && u.lokasyonId === (lokasyonId || '') && u.urunKodu === (urunKodu || '') && String(u.referans) === String(referans || '');
  });
  if (acik) return false;
  kayitEkle_(SAYFA.UYARI, { uyariId: kimlik_('U'), tarih: new Date(), tur: tur, seviye: seviye, lokasyonId: lokasyonId || '', urunKodu: urunKodu || '',
    referans: referans || '', mesaj: mesaj, durum: 'ACIK' });
  // İsteğe bağlı: YUKSEK seviyede müdüre e-posta. MailApp kotası sınırlı olduğundan prototipte kapalı.
  // if (seviye === 'YUKSEK') MailApp.sendEmail(sorumluEposta_(lokasyonId), '[Kratz] ' + tur, mesaj);
  return true;
}

function uyariKapatReferans_(tur, referans, kullanici) {
  tumKayitlar_(SAYFA.UYARI).forEach(function (u) {
    if (u.durum === 'ACIK' && u.tur === tur && String(u.referans) === String(referans)) {
      kayitGuncelle_(SAYFA.UYARI, u._satir, { durum: 'KAPALI', kapatan: kullanici ? kullanici.kullaniciId : 'SISTEM', kapanisTarihi: new Date() });
    }
  });
}

/**
 * Kritik stok: lokasyondaki SATILABİLİR (IADE rafı hariç) toplam ≤ eşik ise uyarı aç, eşik üstüne çıktıysa kapat.
 * Eşik: Urunler.kritikSeviye (mağaza başına); Merkez Depo için × MERKEZ_KRITIK_CARPAN.
 * @return {string|null} kullanıcıya gösterilecek uyarı metni
 */
function kritikStokKontrol_(lokasyonId, urun) {
  const lok = kayitBul_(SAYFA.LOKASYON, 'lokasyonId', lokasyonId);
  const raflar = indeksle_(tumKayitlar_(SAYFA.RAF), 'rafId');
  const toplam = tumKayitlar_(SAYFA.STOK)
    .filter(function (s) { return s.lokasyonId === lokasyonId && s.urunKodu === urun.urunKodu && satilabilirRaf_(raflar[s.rafId]); })
    .reduce(function (t, s) { return t + Number(s.miktar); }, 0);
  const esik = Number(urun.kritikSeviye) * (lok && lok.tur === LOKASYON_TURU.MERKEZ_DEPO ? ayar_('MERKEZ_KRITIK_CARPAN') : 1);
  const ref = 'KRITIK:' + lokasyonId + ':' + urun.urunKodu;
  if (toplam <= esik) {
    const mesaj = (lok ? lok.ad : lokasyonId) + ' — ' + urun.urunKodu + ' (' + urun.renk + '/' + urun.beden + ') kritik seviyede: ' + toplam + ' adet (eşik ' + esik + ').';
    uyariOlustur_(UYARI_TURU.KRITIK_STOK, toplam === 0 ? 'YUKSEK' : 'ORTA', lokasyonId, urun.urunKodu, ref, mesaj);
    return mesaj;
  }
  uyariKapatReferans_(UYARI_TURU.KRITIK_STOK, ref, null);
  return null;
}

function uyariListesi_(kullanici, p) {
  gecikmeTara_();
  return tumKayitlar_(SAYFA.UYARI)
    .filter(function (u) {
      return (p.tumu === true || u.durum === 'ACIK') && (tumLokasyonMu_(kullanici) || (u.lokasyonId && lokasyonYetkisiVarMi_(kullanici, u.lokasyonId)));
    })
    .reverse().slice(0, 100)
    .map(function (u) { return { uyariId: u.uyariId, tarih: u.tarih, tur: u.tur, seviye: u.seviye, lokasyonId: u.lokasyonId, urunKodu: u.urunKodu, mesaj: u.mesaj, durum: u.durum }; });
}

/** Manuel kapatma. KRITIK_STOK elle kapatılamaz; stok artınca kendiliğinden kapanır. */
function uyariKapat_(kullanici, p) {
  const u = kayitBul_(SAYFA.UYARI, 'uyariId', p.uyariId);
  if (!u) throw hata('UYARI_YOK', 'Uyarı bulunamadı.');
  if (kullanici.rol !== ROL.ADMIN) lokasyonYetkisiKontrol_(kullanici, u.lokasyonId);
  if (u.tur === UYARI_TURU.KRITIK_STOK) throw hata('KAPATILAMAZ', 'Kritik stok uyarısı stok eşik üstüne çıkınca otomatik kapanır.');
  if (!p.aciklama) throw hata('EKSIK_BILGI', 'Kapatma açıklaması zorunludur (ne yapıldı?).');
  kayitGuncelle_(SAYFA.UYARI, u._satir, { durum: 'KAPALI', kapatan: kullanici.kullaniciId, kapanisTarihi: new Date(), mesaj: u.mesaj + ' | Çözüm: ' + p.aciklama });
  return { mesaj: 'Uyarı kapatıldı.' };
}

// ---------- Periyodik kontroller (zaman tetikleyicisi) ----------
/** Kurulum.gs → tetikleyiciKur() ile 6 saatte bir çalışır. */
function periyodikKontrol(olay) {
  // Web'den google.script.run ile çağrılamasın: yalnız kurulu zamanlayıcı ya da editör.
  const zamanlayici = olay && olay.triggerUid && ScriptApp.getProjectTriggers().some(function (t) { return t.getUniqueId() === String(olay.triggerUid); });
  if (!zamanlayici) editorKontrol_();
  kilitle_(function () {
    transferGecikmeKontrol_();
    tutarlilikKontrol_({ kullaniciId: 'SISTEM', rol: ROL.ADMIN, lokasyonlar: [] });
  });
}

/** Müşteri iadesi, sistemdeki bir satışla eşleşmeli. true: fiş bulunamadı ama müdür açıklamayla onayladı. Kilit içinde çağrılır. */
function iadeKontrol_(kullanici, p, urun, adet) {
  const ref = sadeHarf_(p.referans).trim(), iptal = {}, no = {};   // büyük/küçük ve Türkçe harf farkı önemsiz
  const liste = tumKayitlar_(SAYFA.HAREKET);
  liste.forEach(function (h) { if (h.tur === HAREKET.IPTAL) iptal[String(h.referans).slice(IPTAL_ONEK.length)] = true; });
  const gecerli = liste.filter(function (h) { return h.urunKodu === urun.urunKodu && !iptal[h.hareketId]; });
  let kalan = 0;
  gecerli.forEach(function (h) {
    if ([HAREKET.SATIS_CIKIS, HAREKET.ONLINE_CIKIS, HAREKET.AYIRMA_TESLIM].indexOf(h.tur) < 0) return;
    if (sadeHarf_(h.referans) !== ref && sadeHarf_(h.faturaKodu) !== ref) return;
    kalan -= Number(h.miktar);
    [sadeHarf_(h.referans), sadeHarf_(h.faturaKodu)].forEach(function (x) { if (x) no[x] = true; });
  });
  const satilan = kalan;
  gecerli.forEach(function (h) { if (h.tur === HAREKET.IADE_GIRIS && no[sadeHarf_(h.referans)]) kalan -= Number(h.miktar); });
  if (adet <= kalan) return false;
  if (yoneticiMi_(kullanici) && String(p.aciklama || '').trim()) return true;
  throw hata('IADE_ESLESMEDI', (satilan > 0 ? 'Bu fişte iade edilebilecek ' + Math.max(0, kalan) + ' adet kaldı.' : '"' + p.referans + '" numaralı satışta bu ürün bulunamadı.') +
    ' Fiş numarasını (FAT-…) ya da sipariş numarasını kontrol edin. Fiş yoksa müdür, açıklama yazarak kabul edebilir.');
}

/** YOLDA kalan transferler. (Senaryo S8) */
function transferGecikmeKontrol_() {
  const sinirMs = ayar_('TRANSFER_GECIKME_SAAT') * 3600 * 1000;
  const simdi = Date.now();
  tumKayitlar_(SAYFA.TRANSFER).forEach(function (t) {
    if (t.durum === TRANSFER_DURUM.YOLDA && simdi - new Date(t.baslamaTarihi).getTime() > sinirMs) {
      const saat = Math.round((simdi - new Date(t.baslamaTarihi).getTime()) / 3600000);
      uyariOlustur_(UYARI_TURU.TRANSFER_GECIKME, 'YUKSEK', t.hedefLokasyonId, t.urunKodu, t.transferId,
        t.transferId + ' (' + t.kaynakLokasyonId + ' → ' + t.hedefLokasyonId + ', ' + t.miktar + ' adet) ' + saat + ' saattir teslim alınmadı.');
      uyariOlustur_(UYARI_TURU.TRANSFER_GECIKME, 'YUKSEK', t.kaynakLokasyonId, t.urunKodu, t.transferId,
        'Gönderdiğiniz ' + t.transferId + ' ' + saat + ' saattir ' + t.hedefLokasyonId + ' tarafından teslim alınmadı.');
    }
  });
  const ayirmaSaat = ayar_('AYIRMA_SURE_SAAT');
  tumKayitlar_(SAYFA.AYIRMA).forEach(function (t) {
    if (!ayirmaGecikti_(t)) return;
    uyariOlustur_(UYARI_TURU.AYIRMA_GECIKME, 'ORTA', t.kaynakLokasyonId, t.urunKodu, t.talepId,
      t.urunKodu + ' için ' + (t.durum === TALEP_DURUM.AYRILDI ? 'ayrılan ürün ' + ayirmaSaat + ' saattir teslim alınmadı. Müşteriyi arayın ya da stoğa geri alın.' : 'ayırma talebi ' + ayirmaSaat + ' saattir yanıt bekliyor.'));
  });
}

/**
 * Stok sayfası = Hareketlerin toplamı mı? Biri Sheets'te hücreyi elle değiştirirse yakalar. (Senaryo E8)
 */
function tutarlilikKontrol_(kullanici) {
  const beklenen = {};
  tumKayitlar_(SAYFA.HAREKET).forEach(function (h) {
    const a = stokAnahtari_(h.lokasyonId, h.rafId, h.urunKodu);
    beklenen[a] = (beklenen[a] || 0) + Number(h.miktar);
  });
  const farklar = [];
  const gorulen = {};
  tumKayitlar_(SAYFA.STOK).forEach(function (s) {
    gorulen[s.stokAnahtari] = true;
    const b = beklenen[s.stokAnahtari] || 0;
    if (Number(s.miktar) !== b) farklar.push({ anahtar: s.stokAnahtari, stokSayfasi: Number(s.miktar), hareketToplami: b });
  });
  Object.keys(beklenen).forEach(function (a) { if (!gorulen[a] && beklenen[a] !== 0) farklar.push({ anahtar: a, stokSayfasi: 0, hareketToplami: beklenen[a] }); });
  farklar.forEach(function (f) {
    const parca = f.anahtar.split('|');
    uyariOlustur_(UYARI_TURU.VERI_TUTARSIZLIGI, 'YUKSEK', parca[0], parca[2], f.anahtar,
      'Stok sayfası (' + f.stokSayfasi + ') ile hareket toplamı (' + f.hareketToplami + ') uyuşmuyor: ' + f.anahtar + '. Sayfaya elle müdahale edilmiş olabilir.');
  });
  denetim_(kullanici.kullaniciId, 'TUTARLILIK_KONTROL', farklar.length ? 'FARK_VAR' : 'TEMIZ', { adet: farklar.length });
  return { farkSayisi: farklar.length, farklar: farklar.slice(0, 50) };
}

// ===================================================================== Kurulum.gs
/**
 * Kurulum.gs — EDİTÖRDEN BİR KEZ ÇALIŞTIRILIR.
 *  1) Proje Ayarları → Script Properties → DEMO_SIFRE = <test hesaplarının ortak şifresi>
 *  2) kurulum()      → eksik sayfaları oluşturur, BOŞ sayfalara örnek (sentetik) veri yazar.
 *  3) tetikleyiciKur() → 6 saatte bir periyodikKontrol() çalıştırır.
 * Var olan veriyi SİLMEZ; tekrar çalıştırmak güvenlidir.
 */

/** Web'den (anonim) çağrılırsa reddeder: editörde aktif kullanıcı = sahip olur. */
function editorKontrol_() {
  const aktif = Session.getActiveUser().getEmail();
  if (!aktif || aktif !== Session.getEffectiveUser().getEmail()) throw new Error('Bu fonksiyon yalnızca Apps Script editöründen çalıştırılabilir.');
}

function kurulum() {
  editorKontrol_();
  const demoSifre = PropertiesService.getScriptProperties().getProperty('DEMO_SIFRE');
  if (!demoSifre || demoSifre.length < 8) {
    throw new Error('Önce Proje Ayarları → Script Properties altına en az 8 karakterlik DEMO_SIFRE ekleyin. (Şifre koda/GitHub\'a yazılmaz.)');
  }
  const ss = tablo_();
  Object.keys(BASLIK).forEach(function (ad) {
    let s = ss.getSheetByName(ad);
    if (!s) s = ss.insertSheet(ad);
    const baslikAlani = s.getRange(1, 1, 1, BASLIK[ad].length);
    if (s.getLastRow() === 0 || baslikAlani.getValues()[0].join('|') !== BASLIK[ad].join('|')) {
      // Yeni sayfa ya da sonradan eklenen sütun (ör. Urunler.altKategori): başlık satırını tamamla
      baslikAlani.setValues([BASLIK[ad]]).setFontWeight('bold').setBackground('#e8eaf6');
      s.setFrozenRows(1);
    }
    // Elle düzenlemede uyarı göster (engellemez). Asıl koruma: tutarlılık kontrolü.
    if (s.getProtections(SpreadsheetApp.ProtectionType.SHEET).length === 0) s.protect().setDescription('Uygulama verisi — elle düzenlemeyin').setWarningOnly(true);
  });
  sayfa_(SAYFA.URUN).getRange('B:B').setNumberFormat('@'); // barkod metin kalsın
  sayfa_(SAYFA.URUN).getRange('G:G').setNumberFormat('@'); // beden metin kalsın ("36-40" tarihe, "30" sayıya dönmesin)

  const bosMu = function (ad) { return sayfa_(ad).getLastRow() < 2; };
  const veri = ornekVeri_();

  if (bosMu(SAYFA.AYAR)) topluYaz_(SAYFA.AYAR, Object.keys(VARSAYILAN_AYAR).map(function (k) { return { anahtar: k, deger: VARSAYILAN_AYAR[k][0], aciklama: VARSAYILAN_AYAR[k][1] }; }));
  if (bosMu(SAYFA.LOKASYON)) topluYaz_(SAYFA.LOKASYON, veri.lokasyonlar);
  if (bosMu(SAYFA.RAF)) topluYaz_(SAYFA.RAF, veri.raflar);
  if (bosMu(SAYFA.URUN)) topluYaz_(SAYFA.URUN, veri.urunler);
  // Kullanıcılar: tabloda OLMAYAN örnek hesaplar eklenir (eski kurulumlara yeni personel de eklenebilsin).
  //  - Demo hesapları (admin, mudur.ist1 ...): şifre = DEMO_SIFRE, hemen kullanılabilir.
  //  - Yeni personel (kr26001...): şifresiz "DAVETLI" hesap + aktivasyon kodu. Kodlar yalnızca günlüğe yazılır.
  const mevcutlar = tumKayitlar_(SAYFA.KULLANICI);
  const mevcut = mevcutlar.map(function (k) { return k.kullaniciAdi; });
  // Eski kurulumdaki DEMO hesapların rol/lokasyonu örnek veriyle eşitlenir (ör. bolge.marmara: MUDUR → BOLGE). Şifreye dokunulmaz.
  veri.kullanicilar.forEach(function (k) {
    const m = mevcutlar.filter(function (x) { return x.kullaniciAdi === k.kullaniciAdi; })[0];
    if (m && !k.yeniPersonel && (m.rol !== k.rol || String(m.lokasyonlar) !== k.lokasyonlar)) {
      kayitGuncelle_(SAYFA.KULLANICI, m._satir, { rol: k.rol, lokasyonlar: k.lokasyonlar, oturumSurumu: Number(m.oturumSurumu || 0) + 1 });
    }
  });
  const davetKodlari = [];
  veri.kullanicilar.filter(function (k) { return mevcut.indexOf(k.kullaniciAdi) < 0; }).forEach(function (k) {
    // Sabit kimliği yoksa ya da ekrandan eklenen biri almışsa sıradaki boş kimliği kullan
    const hepsi = tumKayitlar_(SAYFA.KULLANICI);
    const id = !k.kullaniciId || hepsi.some(function (x) { return x.kullaniciId === k.kullaniciId; }) ? yeniKullaniciId_(hepsi) : k.kullaniciId;
    const temel = { kullaniciId: id, kullaniciAdi: k.kullaniciAdi, adSoyad: k.adSoyad, rol: k.rol, lokasyonlar: k.lokasyonlar,
      aktif: true, hataliGiris: 0, kilitli: false, oturumSurumu: 0, olusturan: 'KURULUM', olusturmaTarihi: new Date() };
    if (!k.yeniPersonel) {
      const tuz = Utilities.getUuid();
      kayitEkle_(SAYFA.KULLANICI, Object.assign(temel, { tuz: tuz, sifreHash: sifreOzeti_(demoSifre, tuz) }));
      return;
    }
    kayitEkle_(SAYFA.KULLANICI, Object.assign(temel, { sifreHash: '', tuz: '' }));
    const kod = koduKaydet_(kayitBul_(SAYFA.KULLANICI, 'kullaniciAdi', k.kullaniciAdi), KOD_TURU.AKTIVASYON, 'KURULUM');
    davetKodlari.push({ kullaniciAdi: k.kullaniciAdi, adSoyad: k.adSoyad, rol: k.rol, lokasyon: k.lokasyonlar, kod: kod.kod });
  });
  if (davetKodlari.length) {
    Logger.log('YENİ PERSONEL AKTİVASYON KODLARI (bir kez gösterilir; kaybolursa Personel Yönetimi ekranından "Yeni kod" üretin):\n' +
      davetKodlari.map(function (d) { return d.kullaniciAdi + '  ' + d.kod + '  ' + d.adSoyad + ' (' + d.rol + ', ' + d.lokasyon + ')'; }).join('\n'));
  }
  if (bosMu(SAYFA.STOK) && bosMu(SAYFA.HAREKET)) {
    topluYaz_(SAYFA.STOK, veri.stok);
    topluYaz_(SAYFA.HAREKET, veri.hareketler);
    topluYaz_(SAYFA.UYARI, veri.uyarilar);
  }
  SpreadsheetApp.flush();
  Logger.log('Kurulum tamam. %s lokasyon, %s raf, %s ürün, %s kullanıcı, %s stok satırı.',
    veri.lokasyonlar.length, veri.raflar.length, veri.urunler.length, veri.kullanicilar.length, veri.stok.length);
  return { davetKodlari: davetKodlari };
}

/**
 * DİKKAT — VERİ SİLER. Yalnızca editörden, geliştirme/demo hazırlığında çalıştırın.
 * Ürün, stok, hareket, transfer, sayım, uyarı ve işlenmiş istek sayfalarının VERİ satırlarını siler
 * (başlıklar kalır), ardından kurulum() ile güncel örnek kataloğu ve açılış stokunu yeniden yazar.
 * Kullanıcılar, lokasyonlar, raflar ve ayarlar korunur. Örnek katalog değişince (ornekVeri_) kullanılır.
 */
function ornekVeriyiSifirla() {
  editorKontrol_();
  [SAYFA.URUN, SAYFA.STOK, SAYFA.HAREKET, SAYFA.TRANSFER, SAYFA.SAYIM, SAYFA.UYARI, SAYFA.ISTEK].forEach(function (ad) {
    const s = sayfa_(ad);
    if (s.getLastRow() > 1) s.getRange(2, 1, s.getLastRow() - 1, BASLIK[ad].length).clearContent();
  });
  SEYREK_SAYFA_.forEach(onbellekSil_); BELLEK_ = {};
  denetim_('EDITOR', 'ORNEK_VERI_SIFIRLAMA', 'BASARILI', '');
  kurulum();
}

/**
 * CANLIYA GEÇİŞ — dışarıdan aktarılmış bir tabloyu (ör. yerel denemeden alınan "Kratz - Tüm Veriler") canlı sisteme hazırlar.
 * Editörden BİR KEZ çalıştırılır. Ürün, stok, hareket, lokasyon vb. veriye DOKUNMAZ.
 *  - Eksik sayfa/başlık varsa kurulum() tamamlar (dolu sayfaları atlar).
 *  - Aktarılan şifre/kod özetleri bu ortamda üretilmediği için geçersizdir; bu yüzden:
 *      demo hesapları (admin, mudur.ist1 ...)  → şifre = DEMO_SIFRE
 *      diğer tüm hesaplar (kr26001 ... ve ekrandan eklenenler) → şifre silinir, YENİ aktivasyon kodu üretilir
 *  - Yeni kodlar "DavetKodlari" sayfasına ve Yürütme günlüğüne yazılır. Tekrar çalıştırılırsa kodlar yeniden üretilir.
 */
function canliyaGec() {
  editorKontrol_();
  kurulum();
  const demoSifre = PropertiesService.getScriptProperties().getProperty('DEMO_SIFRE');
  const demolar = ornekVeri_().kullanicilar.filter(function (k) { return !k.yeniPersonel; }).map(function (k) { return k.kullaniciAdi; });
  const kodlar = [['kullaniciAdi', 'adSoyad', 'rol', 'lokasyon', 'aktivasyonKodu', 'sonGecerlilik']];
  let demoSayisi = 0;
  tumKayitlar_(SAYFA.KULLANICI).forEach(function (k) {
    if (!k.kullaniciAdi) return;
    if (demolar.indexOf(k.kullaniciAdi) >= 0) { sifreBelirle_(k.kullaniciAdi, demoSifre); demoSayisi++; return; }
    if (k.aktif !== true) return; // pasif hesaplar pasif kalır
    kayitGuncelle_(SAYFA.KULLANICI, k._satir, { sifreHash: '', tuz: '', hataliGiris: 0, kilitli: false, oturumSurumu: Number(k.oturumSurumu || 0) + 1 });
    const kod = koduKaydet_(kayitBul_(SAYFA.KULLANICI, 'kullaniciAdi', k.kullaniciAdi), KOD_TURU.AKTIVASYON, 'CANLIYA_GECIS');
    kodlar.push([k.kullaniciAdi, k.adSoyad, k.rol, String(k.lokasyonlar || 'Tümü'), kod.kod, kod.sonGecerlilik]);
  });
  const ss = tablo_();
  const s = ss.getSheetByName('DavetKodlari') || ss.insertSheet('DavetKodlari');
  s.clearContents();
  s.getRange(1, 1, kodlar.length, kodlar[0].length).setValues(kodlar);
  s.getRange(1, 1, 1, kodlar[0].length).setFontWeight('bold');
  denetim_('EDITOR', 'CANLIYA_GECIS', 'BASARILI', demoSayisi + ' demo, ' + (kodlar.length - 1) + ' yeni kod');
  SpreadsheetApp.flush();
  Logger.log('Canlıya geçiş tamam. %s demo hesabın şifresi DEMO_SIFRE yapıldı. %s hesaba yeni aktivasyon kodu verildi (DavetKodlari sayfası):\n%s',
    demoSayisi, kodlar.length - 1, kodlar.slice(1).map(function (r) { return r[0] + '  ' + r[4] + '  ' + r[1]; }).join('\n'));
  return { demoSayisi: demoSayisi, kodlar: kodlar.slice(1) };
}

function tetikleyiciKur() {
  editorKontrol_();
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'periyodikKontrol') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('periyodikKontrol').timeBased().everyHours(6).create();
  Logger.log('periyodikKontrol her 6 saatte bir çalışacak.');
}

function topluYaz_(ad, nesneler) {
  if (!nesneler.length) return;
  const b = BASLIK[ad];
  const satirlar = nesneler.map(function (o) { return b.map(function (k) { return o[k] === undefined ? '' : o[k]; }); });
  const s = sayfa_(ad);
  onbellekSil_(ad);
  s.getRange(s.getLastRow() + 1, 1, satirlar.length, b.length).setValues(satirlar);
}

// ---------------------------------------------------------------------------
// SENTETİK ÖRNEK VERİ — gerçek işletme verisi değildir.
// ---------------------------------------------------------------------------
function ornekVeri_() {
  // Nüfusa göre en büyük 15 il; İstanbul, Ankara, İzmir'de 2'şer mağaza = 18 mağaza + 1 Merkez Depo
  const lokasyonlar = [
    ['MRK-01', 'Merkez Depo (Online)', 'Kocaeli', LOKASYON_TURU.MERKEZ_DEPO],
    ['IST-01', 'İstanbul Kadıköy', 'İstanbul'], ['IST-02', 'İstanbul Beylikdüzü', 'İstanbul'],
    ['ANK-01', 'Ankara Çankaya', 'Ankara'], ['ANK-02', 'Ankara Etimesgut', 'Ankara'],
    ['IZM-01', 'İzmir Karşıyaka', 'İzmir'], ['IZM-02', 'İzmir Bornova', 'İzmir'],
    ['BRS-01', 'Bursa Nilüfer', 'Bursa'], ['ANT-01', 'Antalya Muratpaşa', 'Antalya'],
    ['KON-01', 'Konya Selçuklu', 'Konya'], ['ADA-01', 'Adana Seyhan', 'Adana'],
    ['SUR-01', 'Şanlıurfa Haliliye', 'Şanlıurfa'], ['GAZ-01', 'Gaziantep Şehitkamil', 'Gaziantep'],
    ['KOC-01', 'Kocaeli İzmit', 'Kocaeli'], ['MER-01', 'Mersin Yenişehir', 'Mersin'],
    ['DIY-01', 'Diyarbakır Kayapınar', 'Diyarbakır'], ['HAT-01', 'Hatay Antakya', 'Hatay'],
    ['MAN-01', 'Manisa Yunusemre', 'Manisa'], ['KAY-01', 'Kayseri Melikgazi', 'Kayseri']
  ].map(function (x) { return { lokasyonId: x[0], ad: x[1], il: x[2], tur: x[3] || LOKASYON_TURU.MAGAZA, aktif: true }; });

  const raflar = [];
  lokasyonlar.forEach(function (l) {
    const kodlar = l.tur === LOKASYON_TURU.MERKEZ_DEPO
      ? [['D-A1', 'DEPO'], ['D-A2', 'DEPO'], ['D-B1', 'DEPO'], ['D-B2', 'DEPO'], ['SEVK', 'SEVK'], ['IADE', 'IADE']]
      : [['D-01', 'DEPO'], ['S-01', 'SATIS'], ['S-02', 'SATIS'], ['IADE', 'IADE']];
    kodlar.forEach(function (k) { raflar.push({ rafId: l.lokasyonId + '-' + k[0], lokasyonId: l.lokasyonId, rafKodu: k[0], tur: k[1], aktif: true }); });
  });

  // ---- ÜRÜN KATALOĞU: Kategori → Tür (altKategori) → Model → Renk × Beden = ürün çeşidi (SKU) ----
  // Model kodu = kategori öneki + sıra no. İlk 5 model ilk sürümle aynı kalır (testler ve demo bunlara dayanır).
  const RENK = { BYZ: 'Beyaz', SYH: 'Siyah', MAV: 'Mavi', AMV: 'Açık Mavi', LCV: 'Lacivert', BEJ: 'Bej', GRI: 'Gri', ANT: 'Antrasit',
    KRM: 'Kırmızı', BRD: 'Bordo', HAK: 'Haki', KHV: 'Kahverengi', DVT: 'Deve Tüyü', TEN: 'Ten', YSL: 'Yeşil', PMB: 'Pembe', GMS: 'Gümüş', RNK: 'Çok Renkli' };
  const HARF = ['S', 'M', 'L'], HARF_GENIS = ['S', 'M', 'L', 'XL'];
  const KADIN_AYAK = ['36', '37', '38', '39', '40'], ERKEK_AYAK = ['40', '41', '42', '43', '44'], UNISEX_AYAK = ['37', '38', '39', '40', '41', '42', '43'];
  const CORAP = ['36-40', '41-45'], TEK = ['STD'];
  // [önek, ürün adı, kategori, tür, renk kodları, bedenler, koli içi adet, kritik seviye, fiyat, aktif]
  const katalog = [
    ['TSH', 'Basic Pamuklu Tişört', 'Tişört', 'Basic', ['BYZ', 'SYH'], HARF, 20, 5, 299.9, true],
    ['GML', 'Oxford Gömlek', 'Gömlek', 'Oxford', ['MAV', 'BYZ'], HARF, 10, 3, 749.9, true],
    ['PNT', 'Slim Fit Jean', 'Pantolon', 'Slim Fit', ['LCV', 'SYH'], ['30', '32', '34'], 10, 3, 999.9, true],
    ['KZK', 'Triko Kazak', 'Kazak', 'Triko', ['BEJ', 'GRI'], HARF, 12, 3, 899.9, true],
    ['ELB', 'Midi Elbise (sezon sonu)', 'Elbise', 'Midi', ['KRM'], ['S', 'M'], 10, 2, 1199.9, false],
    // Tişört / Gömlek / Kazak / Elbise
    ['TSH', 'Oversize Baskılı Tişört', 'Tişört', 'Oversize', ['SYH', 'GRI'], HARF_GENIS, 20, 4, 399.9, true],
    ['TSH', 'Polo Yaka Tişört', 'Tişört', 'Polo', ['LCV', 'BYZ'], HARF, 20, 3, 449.9, true],
    ['GML', 'Keten Gömlek', 'Gömlek', 'Keten', ['BEJ', 'BYZ'], HARF, 10, 3, 699.9, true],
    ['KZK', 'Balıkçı Yaka Kazak', 'Kazak', 'Balıkçı Yaka', ['SYH', 'BRD'], HARF, 12, 3, 949.9, true],
    ['ELB', 'Saten Mini Elbise', 'Elbise', 'Mini', ['SYH', 'YSL'], ['XS', 'S', 'M'], 10, 2, 1099.9, true],
    // Pantolon türleri
    ['PNT', 'Baggy Jean', 'Pantolon', 'Baggy', ['AMV', 'SYH'], ['28', '30', '32', '34'], 10, 3, 1099.9, true],
    ['PNT', 'Flare Jean', 'Pantolon', 'Flare', ['LCV'], ['26', '28', '30'], 10, 2, 1049.9, true],
    ['PNT', 'Wide Leg Pantolon', 'Pantolon', 'Wide Leg', ['BEJ', 'SYH'], HARF, 10, 2, 999.9, true],
    ['PNT', 'Kumaş Pantolon', 'Pantolon', 'Kumaş', ['ANT', 'LCV'], ['30', '32', '34', '36'], 10, 3, 899.9, true],
    ['PNT', 'Kargo Pantolon', 'Pantolon', 'Kargo', ['HAK', 'SYH'], HARF, 10, 3, 949.9, true],
    ['PNT', 'Mom Jean', 'Pantolon', 'Mom', ['AMV'], ['26', '28', '30'], 10, 2, 999.9, true],
    // Ceket türleri
    ['CKT', 'Deri Ceket', 'Ceket', 'Deri Ceket', ['SYH', 'KHV'], HARF, 5, 2, 3499.9, true],
    ['CKT', 'Kaşe Kaban', 'Ceket', 'Kaban', ['DVT', 'SYH'], HARF, 5, 2, 3999.9, true],
    ['CKT', 'Şişme Mont', 'Ceket', 'Mont', ['SYH', 'HAK'], HARF_GENIS, 6, 2, 2799.9, true],
    ['CKT', 'Kapüşonlu Mont', 'Ceket', 'Kapüşonlu Mont', ['LCV', 'GRI'], HARF_GENIS, 6, 2, 2499.9, true],
    ['CKT', 'Denim Ceket', 'Ceket', 'Denim Ceket', ['AMV'], HARF, 8, 2, 1599.9, true],
    ['CKT', 'Blazer Ceket', 'Ceket', 'Blazer', ['SYH', 'BEJ'], HARF, 6, 2, 2199.9, true],
    ['CKT', 'Trençkot', 'Ceket', 'Trençkot', ['BEJ'], HARF, 5, 2, 3299.9, true],
    ['CKT', 'Bomber Ceket', 'Ceket', 'Bomber', ['HAK', 'SYH'], HARF, 6, 2, 1899.9, true],
    // Eşofman
    ['ESF', 'Jogger Eşofman Altı', 'Eşofman', 'Eşofman Altı', ['GRI', 'SYH'], HARF_GENIS, 12, 4, 599.9, true],
    ['ESF', 'Fermuarlı Eşofman Üstü', 'Eşofman', 'Eşofman Üstü', ['GRI', 'SYH'], HARF_GENIS, 12, 3, 699.9, true],
    ['ESF', 'Kapüşonlu Sweatshirt', 'Eşofman', 'Sweatshirt', ['BEJ', 'LCV'], HARF_GENIS, 12, 3, 749.9, true],
    ['ESF', 'Eşofman Takımı', 'Eşofman', 'Takım', ['LCV', 'BEJ'], HARF, 8, 2, 1299.9, true],
    // Ayakkabı türleri
    ['AYK', 'Beyaz Sneaker', 'Ayakkabı', 'Sneaker', ['BYZ', 'SYH'], UNISEX_AYAK, 6, 2, 1899.9, true],
    ['AYK', 'Koşu Ayakkabısı', 'Ayakkabı', 'Spor', ['GRI'], ERKEK_AYAK, 6, 2, 2299.9, true],
    ['AYK', 'Stiletto Topuklu', 'Ayakkabı', 'Topuklu', ['SYH', 'TEN'], KADIN_AYAK, 6, 1, 1699.9, true],
    ['AYK', 'Chelsea Bot', 'Ayakkabı', 'Bot', ['SYH', 'KHV'], ERKEK_AYAK, 6, 1, 2499.9, true],
    ['AYK', 'Diz Üstü Çizme', 'Ayakkabı', 'Çizme', ['SYH'], KADIN_AYAK, 4, 1, 2999.9, true],
    ['AYK', 'Deri Loafer', 'Ayakkabı', 'Loafer', ['KHV'], ERKEK_AYAK, 6, 1, 1999.9, true],
    ['AYK', 'Bantlı Sandalet', 'Ayakkabı', 'Sandalet', ['TEN'], KADIN_AYAK, 8, 1, 899.9, true],
    // Çanta
    ['CNT', 'Deri Omuz Çantası', 'Çanta', 'Omuz Çantası', ['SYH', 'KHV'], TEK, 5, 2, 1499.9, true],
    ['CNT', 'Laptop Sırt Çantası', 'Çanta', 'Sırt Çantası', ['SYH', 'GRI'], TEK, 5, 2, 999.9, true],
    ['CNT', 'Kanvas Tote Çanta', 'Çanta', 'El Çantası', ['BEJ'], TEK, 5, 2, 599.9, true],
    ['CNT', 'Bel Çantası', 'Çanta', 'Bel Çantası', ['SYH'], TEK, 10, 2, 499.9, true],
    ['CNT', 'Abiye Clutch', 'Çanta', 'Abiye', ['GMS'], TEK, 5, 1, 899.9, true],
    // Aksesuar
    ['AKS', 'Deri Kemer', 'Aksesuar', 'Kemer', ['SYH', 'KHV'], ['90', '100', '110'], 20, 3, 399.9, true],
    ['AKS', 'Beyzbol Şapka', 'Aksesuar', 'Şapka', ['SYH', 'BEJ'], TEK, 20, 3, 249.9, true],
    ['AKS', 'Triko Bere', 'Aksesuar', 'Bere', ['GRI', 'BRD'], TEK, 20, 3, 199.9, true],
    ['AKS', 'Yün Atkı', 'Aksesuar', 'Atkı', ['GRI', 'KRM'], TEK, 20, 3, 349.9, true],
    ['AKS', 'Deri Eldiven', 'Aksesuar', 'Eldiven', ['SYH'], HARF, 20, 2, 449.9, true],
    ['AKS', 'Güneş Gözlüğü', 'Aksesuar', 'Gözlük', ['SYH'], TEK, 10, 2, 799.9, true],
    // Çorap
    ['COR', 'Soket Çorap (3\'lü)', 'Çorap', 'Soket', ['BYZ', 'SYH'], CORAP, 50, 10, 149.9, true],
    ['COR', 'Patik Çorap (5\'li)', 'Çorap', 'Patik', ['BYZ'], CORAP, 50, 10, 179.9, true],
    ['COR', 'Desenli Kolej Çorap', 'Çorap', 'Kolej', ['RNK'], CORAP, 50, 8, 99.9, true],
    ['COR', 'Diz Altı Çorap', 'Çorap', 'Diz Altı', ['SYH', 'PMB'], TEK, 50, 5, 129.9, true]
  ];
  const urunler = [];
  katalog.forEach(function (x, i) {
    const model = x[0] + '-' + ('00' + (i + 1)).slice(-3);
    x[4].forEach(function (renkKodu) {
      x[5].forEach(function (b) {
        urunler.push({ urunKodu: model + '-' + renkKodu + '-' + b.replace(/[^0-9A-Z]/g, ''), barkod: '869000' + ('0000000' + (urunler.length + 1)).slice(-7),
          modelKodu: model, urunAdi: x[1], kategori: x[2], altKategori: x[3], renk: RENK[renkKodu], beden: b, birim: 'ADET',
          koliIciAdet: x[6], kritikSeviye: x[7], satisFiyati: x[8], aktif: x[9] });
      });
    });
  });

  const kullanicilar = [
    ['U001', 'admin',          'Genel Merkez Stok Kontrol', ROL.ADMIN,    '*'],
    ['U002', 'mudur.mrk',      'Merkez Depo Sorumlusu',     ROL.MUDUR,    'MRK-01'],
    ['U003', 'personel.mrk',   'Merkez Depo Personeli',     ROL.PERSONEL, 'MRK-01'],
    ['U004', 'online.op',      'E-Ticaret Operasyon',       ROL.ONLINE,   'MRK-01'],
    ['U005', 'mudur.ist1',     'Kadıköy Mağaza Müdürü',     ROL.MUDUR,    'IST-01'],
    ['U006', 'personel.ist1',  'Kadıköy Satış Danışmanı',   ROL.PERSONEL, 'IST-01'],
    ['U007', 'mudur.ank1',     'Çankaya Mağaza Müdürü',     ROL.MUDUR,    'ANK-01'],
    ['U008', 'personel.ank1',  'Çankaya Satış Danışmanı',   ROL.PERSONEL, 'ANK-01'],
    ['U009', 'bolge.marmara',  'Marmara Bölge Müdürü',      ROL.BOLGE,    'IST-01,IST-02,BRS-01,KOC-01'],
    // Yeni işe alınan personel (sentetik isimler): şirket kullanıcı adını (personel no) verdi, şifreyi kendileri belirleyecek.
    ['U010', 'kr26001', 'Ayşe Yılmaz',   ROL.PERSONEL, 'IST-01', true],
    ['U011', 'kr26002', 'Mehmet Kaya',   ROL.PERSONEL, 'IST-02', true],
    ['U012', 'kr26003', 'Zeynep Demir',  ROL.PERSONEL, 'ANK-01', true],
    ['U013', 'kr26004', 'Burak Şahin',   ROL.PERSONEL, 'ANK-02', true],
    ['U014', 'kr26005', 'Elif Çelik',    ROL.PERSONEL, 'IZM-01', true],
    ['U015', 'kr26006', 'Can Arslan',    ROL.PERSONEL, 'MRK-01', true],
    ['U016', 'kr26007', 'Selin Koç',     ROL.ONLINE,   'MRK-01', true],
    ['U017', 'kr26008', 'Emre Aydın',    ROL.PERSONEL, 'BRS-01', true],
    ['U018', 'kr26009', 'Deniz Öztürk',  ROL.MUDUR,    'IZM-02', true],
    ['U019', 'kr26010', 'Ece Yıldız',    ROL.PERSONEL, 'ANT-01', true],
    // Diğer roller (kimlik kurulumda sıradaki boş numaradan verilir)
    ['', 'bolge.ege',      'Ege-Akdeniz Bölge Müdürü',   ROL.BOLGE,   'IZM-01,IZM-02,MAN-01,ANT-01,MER-01,ADA-01,HAT-01'],
    ['', 'bolge.anadolu',  'İç Anadolu Bölge Müdürü',    ROL.BOLGE,   'ANK-01,ANK-02,KON-01,KAY-01'],
    ['', 'bolge.guneydogu','Güneydoğu Bölge Müdürü',     ROL.BOLGE,   'GAZ-01,SUR-01,DIY-01'],
    ['', 'depo.mrk',       'Merkez Depo Görevlisi',      ROL.DEPO,    'MRK-01'],
    ['', 'depo.ist1',      'Kadıköy Depo Görevlisi',     ROL.DEPO,    'IST-01'],
    ['', 'denetci',        'Genel Merkez İç Denetçi',    ROL.DENETCI, '*']
  ];
  // Her lokasyonda bir müdür ve bir satış danışmanı olsun: mudur.izm1, personel.izm1 ... (zaten tanımlı olanlar atlanır)
  lokasyonlar.forEach(function (l) {
    const kisa = l.lokasyonId === 'MRK-01' ? 'mrk' : l.lokasyonId.slice(0, 3).toLowerCase() + Number(l.lokasyonId.slice(4));
    const semt = l.tur === LOKASYON_TURU.MERKEZ_DEPO ? 'Merkez Depo' : l.ad.replace(l.il + ' ', '');
    [['mudur.', semt + ' Mağaza Müdürü', ROL.MUDUR], ['personel.', semt + ' Satış Danışmanı', ROL.PERSONEL]].forEach(function (r) {
      if (!kullanicilar.some(function (k) { return k[1] === r[0] + kisa; })) kullanicilar.push(['', r[0] + kisa, r[1], r[2], l.lokasyonId]);
    });
  });
  const kullaniciNesneleri = kullanicilar.map(function (x) { return { kullaniciId: x[0], kullaniciAdi: x[1], adSoyad: x[2], rol: x[3], lokasyonlar: x[4] === '*' ? '' : x[4], yeniPersonel: x[5] === true }; });

  // Başlangıç stoku: ACILIS hareketleriyle (Stok = Hareket toplamı kuralı baştan sağlansın)
  const stok = [], hareketler = [], uyarilar = [];
  const simdi = new Date();
  // Tüm lokasyonlarda stok var. Büyük 4 mağaza (IST-01, IST-02, ANK-01, IZM-01) tüm kataloğu taşır;
  // diğer 14 mağaza her 3 çeşitten birini taşır (Sheets satır sayısı makul kalsın: ~5.000 stok satırı).
  const stoklu = { 'MRK-01': ['D-A1', 'D-A2'] };
  lokasyonlar.forEach(function (l) { if (l.tur === LOKASYON_TURU.MAGAZA) stoklu[l.lokasyonId] = ['D-01', 'S-01']; });
  const tamKatalog = ['MRK-01', 'IST-01', 'IST-02', 'ANK-01', 'IZM-01'];
  let n = 0;
  Object.keys(stoklu).forEach(function (lokId) {
    const merkez = lokId === 'MRK-01';
    urunler.forEach(function (u, i) {
      if (!u.aktif && !merkez) return;
      if (tamKatalog.indexOf(lokId) < 0 && i % 3 !== 0) return; // bu mağaza bu çeşidi taşımıyor (kritik uyarı da üretilmez)
      const toplamLok = {};
      stoklu[lokId].forEach(function (rafKodu, j) {
        n++;
        let miktar = merkez ? 40 + ((i * 37 + j * 11) % 80) : 3 + ((i * 7 + j * 5 + lokId.charCodeAt(0)) % 9);
        if (lokId === 'IST-01' && u.urunKodu === 'TSH-001-SYH-M') miktar = j === 0 ? 0 : 2; // kritik stok demosu
        if (miktar === 0) return;
        const rafId = lokId + '-' + rafKodu;
        stok.push({ stokAnahtari: [lokId, rafId, u.urunKodu].join('|'), lokasyonId: lokId, rafId: rafId, urunKodu: u.urunKodu, miktar: miktar, sonGuncelleme: simdi, sonGuncelleyen: 'SISTEM' });
        hareketler.push({ hareketId: 'H-ACILIS-' + n, istekId: '', tarih: simdi, tur: HAREKET.ACILIS, urunKodu: u.urunKodu, lokasyonId: lokId, rafId: rafId, miktar: miktar,
          oncekiMiktar: 0, sonrakiMiktar: miktar, kullaniciId: 'SISTEM', referans: 'ACILIS', aciklama: 'Açılış stoku (sentetik)' });
        toplamLok[u.urunKodu] = (toplamLok[u.urunKodu] || 0) + miktar;
      });
      const esik = u.kritikSeviye * (merkez ? VARSAYILAN_AYAR.MERKEZ_KRITIK_CARPAN[0] : 1);
      const t = toplamLok[u.urunKodu] || 0;
      if (u.aktif && t <= esik) {
        uyarilar.push({ uyariId: 'U-ACILIS-' + uyarilar.length, tarih: simdi, tur: UYARI_TURU.KRITIK_STOK, seviye: t === 0 ? 'YUKSEK' : 'ORTA', lokasyonId: lokId, urunKodu: u.urunKodu,
          referans: 'KRITIK:' + lokId + ':' + u.urunKodu, mesaj: lokId + ' — ' + u.urunKodu + ' kritik seviyede: ' + t + ' adet (eşik ' + esik + ').', durum: 'ACIK' });
      }
    });
  });
  return { lokasyonlar: lokasyonlar, raflar: raflar, urunler: urunler, kullanicilar: kullaniciNesneleri, stok: stok, hareketler: hareketler, uyarilar: uyarilar };
}


