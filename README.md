# Kratz – Mobil Depo ve Stok Takip Sistemi

Pamukkale Üniversitesi, CENG 409 Sistem Analizi ve Tasarımı dönem projesi. 18 mağaza ve 1 merkez deposu olan örnek bir giyim zinciri için, telefondan kullanılabilen stok takip uygulaması.

**Canlı uygulama:** https://script.google.com/macros/s/AKfycbwP-jxN3LSkz4ViROyMAj4B1WSXEvby-B9RL406iN6JT17sPPXEc38UgsYLvWjk5vPN/exec

Test hesapları öğretim elemanına ayrıca iletilir.

## Özellikler

- **Arama:** Kod, barkod ya da adla. Yazım hatasını düzeltir (eblise → elbise).
- **Stok:** Giriş, çıkış, raf ve şube transferi, sayım ve onay.
- **Bana Ayır:** Başka şubedeki ürünü müşteri adına ayırtma, onay, teslim ve iptal.
- **Öneriler:** Üründen kalmadıysa şubedeki benzerleri, en yakın şube, tahmini mesafe ve süre. Stoku azalan şubelere transfer önerisi.
- **Uyarılar:** Kritik stok, geciken transfer ve ayırma, sayım farkı, yetkisiz deneme.
- **İzlenebilirlik:** Her işleme benzersiz fiş kodu (FAT-YYYYMMDD-XXXX), hareket geçmişi, geri alma.
- **Güvenlik:** 7 rol, sunucuda yetki denetimi, çift kayıt koruması, eşzamanlı işlem kilidi, yarım kayıt bırakmayan yazma.

## Belgeler

- [Analiz ve tasarım](docs/ANALIZ.md): roller, iş kuralları, yetki tablosu, mimari, veri modeli, sınırlar
- [Kötü durum senaryoları](docs/SENARYOLAR.md)
- [Testler](docs/TEST.md)

## Teknoloji

Google Apps Script (sunucu ve web yayını), Google E-Tablolar (veri), HTML/CSS/JavaScript (arayüz), Node.js (testler).

## Dosyalar

| Dosya | Görevi |
|---|---|
| Kod.gs | Giriş, yetki, stok, transfer, sayım, uyarı, kurulum |
| Magaza.gs | Bana Ayır, benzer ürün, transfer önerisi, mesafe, bakım |
| Senaryo.gs | Kötü durum kuralları ve yazım düzeltme |
| Fatura.gs | Fiş kodu ve fiş listesi |
| Demo.gs | Sınıf demosu için 12 grup hesabı |
| Index.html | Sayfa iskeleti |
| Uygulama.html | Ana ekranlar |
| MagazaEkran.html | Ayırma talepleri ve öneri ekranları |
| Senaryolar.html | Hata çözümleri ve "Bir sorun mu var?" ekranı |
| Eklentiler.html | Fotoğraf galerisi, büyüteç, fiş ekranı |
| Fotograflar.html | Ürün fotoğraf listesi |
| Stil.html, Tema.html | Görünüm |
| test/ | Otomatik testler |

## Kurulum

1. Boş bir Google E-Tablo açın, Uzantılar > Apps Script'e girin.
2. `.gs` ve `.html` dosyalarını aynı adlarla oluşturup içeriklerini yapıştırın.
3. Proje Ayarları > Komut Dosyası Özellikleri'ne en az 8 karakterlik `DEMO_SIFRE` ekleyin. Şifre koda ya da GitHub'a yazılmaz.
4. Editörden sırayla `kurulum`, `faturaKurulum`, `magazaKurulum` ve `bakimKur` fonksiyonlarını çalıştırın.
5. Dağıt > Yeni dağıtım > Web uygulaması: "Ben" olarak çalıştır, erişim "Herkes".

## Notlar

- Şirket, stok ve personel verileri uydurmadır.
- Ürün fotoğrafları Zara ve Unsplash adreslerinden bağlantıyla gösterilir, depoda saklanmaz. Zara fotoğraflarının hakları markaya aittir; yalnızca eğitim amaçlı kullanılmıştır.
- Geliştirmede yapay zekâ aracı Claude kullanılmıştır.
