# Kratz – Mobil Depo ve Stok Takip Sistemi

Pamukkale Üniversitesi, CENG 409 Sistem Analizi ve Tasarımı dönem projesi.

**Canlı uygulama:** https://script.google.com/macros/s/AKfycbwP-jxN3LSkz4ViROyMAj4B1WSXEvby-B9RL406iN6JT17sPPXEc38UgsYLvWjk5vPN/exec

**Test hesapları** (şifre bu sayfaya yazılmaz, öğretim elemanına ayrıca iletilir):

| Kullanıcı adı | Rol | Yetki alanı |
|---|---|---|
| personel.ist1 | Satış Danışmanı | Kadıköy mağazası |
| mudur.ist1 | Mağaza Müdürü | Kadıköy mağazası |
| bolge.marmara | Bölge Müdürü | Marmara mağazaları |

## Özellikler

- Kullanıcı girişi ve rol bazlı yetki: Admin, Bölge Müdürü, Müdür, Satış Danışmanı, Depo Görevlisi, Online Operasyon, İç Denetçi
- Kod, barkod veya adla ürün arama; güncel stok ve konum sorgulama
- Stok girişi, stok çıkışı, raf ve şube transferi, sayım/düzeltme
- Kritik stok uyarıları, hareket geçmişi, veri tutarlılık kontrolü
- Her işlem için benzersiz kodlu işlem fişi (FAT-YYYYMMDD-XXXX)
- Çok açılı, kaydırmalı ürün fotoğrafları; yakınlaştırma ve sürükleme
- Çift kayıt koruması ve eşzamanlı işlem kilidi

## Teknoloji

Google Apps Script (sunucu ve web yayını), Google Sheets (veritabanı), HTML/CSS/JavaScript (arayüz).

## Dosyalar

| Dosya | Görevi |
|---|---|
| Kod.gs | Yetki, stok, transfer, sayım, uyarı ve kurulum işlemleri |
| Fatura.gs | Fiş kodu üretimi ve fiş listesi |
| Demo.gs | Sınıf demosu için 12 grup hesabını açar ve kapatır |
| Index.html | Sayfa iskeleti; diğer HTML dosyalarını içine alır |
| Stil.html | Renkler ve genel görünüm |
| Uygulama.html | Ana ekranlar ve istemci mantığı |
| Fotograflar.html | Ürün fotoğraf listesi |
| Eklentiler.html | Galeri, büyüteç, fiş ekranı |
| Tema.html | Giriş ve ana ekran fotoğrafları, son görünüm ayarları |

## Kurulum

1. Boş bir Google E-Tablo açın, Uzantılar > Apps Script'e girin.
2. Dosyaları aynı adlarla (.gs komut dosyası, .html HTML dosyası) oluşturup içeriklerini yapıştırın.
3. Proje Ayarları > Komut Dosyası Özellikleri'ne en az 8 karakterlik DEMO_SIFRE ekleyin. Şifre koda veya GitHub'a yazılmaz.
4. Editörden kurulum(), ardından faturaKurulum() fonksiyonunu çalıştırın.
5. Dağıt > Yeni dağıtım > Web uygulaması: "Ben" olarak çalıştır, erişim "Herkes".

## Notlar

- Örnek veriler sentetiktir.
- Ürün fotoğrafları Zara ve Unsplash adreslerinden bağlantıyla gösterilir, depoda saklanmaz. Zara fotoğraflarının hakları markaya aittir; yalnızca eğitim amaçlı kullanılmıştır.
- Son geliştirmelerde yapay zekâ aracı Claude kullanılmıştır.
