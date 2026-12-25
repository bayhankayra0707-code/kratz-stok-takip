# Kötü durum senaryoları

Uygulamada "Bir sorun mu var?" ekranı ilk 19 durumu personele gösterir.

| # | Durum | Sistem ne yapar | Kullanıcı ne yapar |
|---|---|---|---|
| 1 | Kod, barkod ya da ürün adı yanlış yazıldı | Kayıt açmaz, yakın kodları ve adları önerir | Öneriyi seçer ya da müdüre bildirir |
| 2 | Raftakinden fazla çıkış girildi | Reddeder, raftaki miktarı ve diğer rafları gösterir | Miktarı ya da rafı düzeltir |
| 3 | Aynı işlem iki kez gönderildi | Çift tıklamada tek kayıt oluşur. Yeniden girilirse sorar | Vazgeçer ya da ayrı işlem olduğunu onaylar |
| 4 | İşlem sırasında internet kesildi | İşlemi saklar, tekrar gönderilse de çift kaydetmez | "Sonucu kontrol et"e basar |
| 5 | Son ürünü aynı anda iki kişi aldı | İlkini kaydeder, ikincisine güncel miktarı söyler | Yeniden karar verir |
| 6 | Yanlış ürün ya da raf seçildi | Onayda fotoğraf, renk ve bedeni gösterir | Personel 15 dakika içinde, müdür her zaman geri alır |
| 7 | Sayım ile sistem uyuşmuyor | Stoku değiştirmez, yönetici onayına gönderir | Müdür onaylar ya da yeniden saydırır |
| 8 | Transfer teslim alınmıyor | 72 saat sonra iki şubenin müdürünü uyarır | Müdür transferi geri çağırır |
| 9 | Yetkisiz işlem denendi | Engeller, kaydeder, müdürü uyarır | Yetkilisine başvurur |
| 10 | Koli yerine adet yazıldı | Adede çevirip gösterir, 500 adet üstünü durdurur | Birimi düzeltir |
| 11 | Transferden eksik ürün çıktı | Geleni yazar, eksik için uyarır | Gerçekten gelen adedi girer |
| 12 | Form doldururken oturum kapandı | Yazılanları saklar | Yeniden giriş yapar |
| 13 | Biri şifre deniyor | 5 denemede yeni girişleri 15 dakika durdurur, açık oturumu kapatmaz | Bekler ya da müdüründen kod alır |
| 14 | Hasarlı ürün geldi | Yalnızca İADE rafına alır, transferle de satış rafına geçirmez | "Ürün hasarlı"yı işaretler |
| 15 | Ürün satıştan kaldırılmış | Giriş, çıkış ve transferi engeller | Müdürüne haber verir |
| 16 | E-tablo elle değiştirilmiş | Sayfalar kilitlidir. 6 saatte bir stok ile hareketler karşılaştırılır | Farklı rafı saydırır |
| 17 | Son ürüne iki şubeden ayırma talebi geldi | İlk onaya ayırır, ikincisini durdurur | İkinci talebi reddeder |
| 18 | Müşteri ayırttığı ürünü almadı | 48 saat sonra uyarır | Müşteriyi arar ya da stoğa geri alır |
| 19 | İadenin fişi sistemde yok | Eşleşmeyen ya da fazla iadeyi reddeder | Müdür açıklamayla kabul eder |
| 20 | İşlem sırasında Google e-tablo hata verdi | Yazılanları geri alır, yarım kayıt bırakmaz | Yeniden dener |
