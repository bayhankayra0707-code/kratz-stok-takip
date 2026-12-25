# Kratz – Analiz ve Tasarım

## 1. Kapsam

Bir giyim zincirinin 18 mağazası ve 1 merkez deposu için stok takibi. Personel telefondan ya da bilgisayardan ürün arar, stok girişi/çıkışı, transfer, sayım ve müşteri için ayırma yapar. Müşteri girişi yoktur.

Kapsam dışı: ödeme, mali fatura, tedarikçi siparişi.

## 2. Roller ve yetkiler

### 2.1 Roller

| Rol | Sorumluluk | Gördüğü yer |
|---|---|---|
| ADMIN | Genel merkez, sistem yönetimi | Tüm şubeler |
| BOLGE | Birden çok mağazanın müdürü | Kendi mağazaları |
| MUDUR | Mağaza ya da merkez depo sorumlusu, onay yetkisi | Kendi şubesi |
| PERSONEL | Satış danışmanı, günlük işlemler | Kendi şubesi |
| DEPO | Mal kabul, transfer, sayım (satış yapamaz) | Kendi şubesi |
| ONLINE | Online sipariş çıkışı ve iadesi | Merkez depo |
| DENETCI | Her şeyi görür, hiçbir şeyi değiştiremez | Tüm şubeler |

### 2.2 İş kuralları

1. Stok eksiye düşemez.
2. Her stok değişikliği `Hareketler` sayfasına bir satır yazar. Stok = hareketlerin toplamı.
3. Kayıt silinmez. Yanlış işlem ters kayıtla geri alınır.
4. Hasarlı ürün yalnızca İADE rafına girer. Satış rafına ancak müdür, açıklama yazarak taşıyabilir.
5. Mağaza satışı yalnızca mağazadan, online çıkış yalnızca merkez depodan yapılır.
6. Mal kabulde irsaliye, 10 adedin üzerindeki satışta fiş numarası zorunludur.
7. İade, sistemdeki bir satışla eşleşir ve satılandan fazla olamaz. Fiş yoksa müdür açıklamayla kabul eder.
8. Personelin bulduğu sayım farkını müdür onaylar. Müdürün kendi sayımında fark 10 adedi aşarsa başka bir yönetici onaylar. Kimse kendi sayımını onaylayamaz.
9. Müşteriye ayrılan ürün satılabilir stoktan düşer. 48 saat içinde teslim edilmezse müdür uyarılır.
10. Müşterinin adı ve telefonu talep kapanınca maskelenir.

Sayısal sınırlar `Ayarlar` sayfasından değiştirilebilir.

### 2.3 Yetki tablosu

| İşlem | ADMIN | BOLGE | MUDUR | PERSONEL | DEPO | ONLINE | DENETCI |
|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| Ürün arama, stok sorgulama, geçmiş | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Stok girişi | ✓ | ✓ | ✓ | ✓ | ✓ | yalnız iade | |
| Stok çıkışı | ✓ | ✓ | ✓ | ✓ | | yalnız online | |
| Fire / imha | ✓ | ✓ | ✓ | | | | |
| Transfer başlatma, teslim alma | ✓ | ✓ | ✓ | ✓ | ✓ | | |
| Transfer reddetme | ✓ | ✓ | ✓ | | | | |
| Sayım girme | ✓ | ✓ | ✓ | ✓ | ✓ | | |
| Sayım onaylama | ✓ | ✓ | ✓ | | | | |
| Ayırma talebi gönderme, teslim etme | ✓ | ✓ | ✓ | ✓ | | | |
| Ayırma talebi onaylama, reddetme | ✓ | ✓ | ✓ | ✓ | ✓ | | |
| Personel yönetimi | ✓ | ✓ | ✓ | | | | |
| Uyarıları görme | ✓ | ✓ | ✓ | | | | ✓ |
| Veri tutarlılık kontrolü | ✓ | | | | | | ✓ |

Yetki her istekte sunucuda denetlenir (`Kod.gs`, `rotalar_`). Ekranda düğmenin gizlenmesi yalnızca kolaylıktır.

### 2.4 Hesap açma

Müdür personeli tanımlar, sistem kullanıcı adı ve tek kullanımlık kod üretir. Personel kodla kendi şifresini belirler. Şifre unutulursa müdür 24 saat geçerli sıfırlama kodu verir. Şifre ve kodlar `Kullanicilar` sayfasında tuzlu özet olarak saklanır.

## 3. Mimari

```
Tarayıcı (HTML/CSS/JS)  →  api(işlem, oturum, veri)  →  Google Apps Script  →  Google E-Tablo
                            tek kapı: oturum + rol        kilit + toplu yazma     13 sayfa
```

Bir stok işleminin adımları:

1. Oturum, rol ve şube yetkisi denetlenir.
2. Girilen bilgiler doğrulanır.
3. Kilit alınır. Aynı anda yalnızca bir stok işlemi çalışır.
4. İstek kimliği daha önce işlendiyse ilk sonuç döner, ikinci kayıt oluşmaz.
5. Güncel stok kilit içinde yeniden okunur.
6. Değişiklikler bellekte hazırlanır, en sonda topluca yazılır. Yazma yarıda kesilirse yazılanlar geri alınır.

## 4. Ayırma talebinin durumları

```
BEKLIYOR ──onay──▶ AYRILDI ──teslim──▶ TESLIM_EDILDI
   │                  └──iptal──▶ IPTAL (ürün satılabilir stoğa döner)
   ├──red──▶ REDDEDILDI
   └──iptal──▶ IPTAL
```

Onayda satış rafından 1 adet düşer, şubenin AYRILMIS rafına 1 adet eklenir. Teslimde AYRILMIS rafından düşer.

## 5. Veri modeli

| Sayfa | Anahtar | İçerik |
|---|---|---|
| Lokasyonlar | lokasyonId | Mağazalar ve merkez depo |
| Raflar | rafId | Şubenin rafları. Tür: DEPO, SATIS, SEVK, IADE, AYRILMIS |
| Urunler | urunKodu | Ürün çeşidi: model, renk, beden, barkod, fiyat, kritik seviye |
| Kullanicilar | kullaniciId | Personel, rol, şube, şifre özeti |
| Stok | lokasyonId + rafId + urunKodu | Raftaki güncel miktar |
| Hareketler | hareketId | Değişmez işlem defteri: tür, işaretli miktar, önceki/sonraki, kullanıcı, fiş kodu |
| Transferler | transferId | YOLDA, TESLIM_ALINDI, EKSIK_TESLIM, REDDEDILDI, IPTAL |
| Sayimlar | sayimId | Sistem miktarı, sayılan, fark, onay |
| AyirmaTalepleri | talepId | Müşteri için ayırma talepleri |
| Uyarilar | uyariId | Kritik stok, gecikme, sayım farkı, yetkisiz deneme |
| IslenenIstekler | istekId | Çift kayıt koruması |
| DenetimKaydi | – | Giriş, yetkisiz deneme ve reddedilen işlemler |
| Ayarlar | anahtar | Sınırlar ve süreler |

Sütunların tam listesi `Kod.gs` içindeki `BASLIK` sabitindedir.

```mermaid
erDiagram
  LOKASYONLAR ||--o{ RAFLAR : icerir
  RAFLAR ||--o{ STOK : tutar
  URUNLER ||--o{ STOK : bulunur
  STOK ||--o{ HAREKETLER : degisir
  KULLANICILAR ||--o{ HAREKETLER : yapar
  URUNLER ||--o{ TRANSFERLER : tasinir
  URUNLER ||--o{ SAYIMLAR : sayilir
  URUNLER ||--o{ AYIRMATALEPLERI : ayrilir
  LOKASYONLAR ||--o{ KULLANICILAR : calisir
```

## 6. Bilinen sınırlar

- E-tablo gerçek bir veritabanı değildir. Bir işlem birkaç saniye sürer ve stok işlemleri sırayla yapılır.
- Şifre özeti 200 tur SHA-256'dır. Gerçek kullanımda bcrypt ya da argon2 gerekir.
- Mesafe ve süreler şube konumlarından hesaplanan tahminlerdir.
- Müşteri bilgisi gerçek kullanımda aydınlatma metni gerektirir. Demoda gerçek kişi bilgisi girilmemelidir.
