# Testler

Testler gerçek sunucu kodunu (`.gs`) bellekteki sahte bir e-tabloda çalıştırır. Canlı sisteme bağlanmaz, kurulum gerektirmez.

```
node test/hepsi.js
```

26.12.2026 sonucu:

| Dosya | Neyi dener | Sonuç |
|---|---|---|
| test/senaryolar.js | Kötü durum senaryoları | 53 / 53 |
| test/ayirma-oneri.js | Bana Ayır, benzer ürün, transfer önerisi, mesafe | 46 / 46 |
| test/guvenlik-kurallar.js | İş kuralları, giriş, müşteri verisi, yarıda kesilen işlem | 53 / 53 |

Öne çıkanlar:

- **Yarıda kesilen işlem:** 6 işlem türünde e-tabloya yapılan her yazma sırayla bozulur. Hiçbirinde yarım kayıt kalmaz.
- **Rastgele yük:** Art arda 400 rastgele işlemden sonra stok ile hareketlerin toplamı aynıdır ve her fiş kodu tekildir.
- **Son ürün:** İki talep onaylanmaya çalışılınca ikincisi durur, stok eksiye düşmez.

Sahte e-tablo aynı anda gelen istekleri birebir canlandırmaz. Eşzamanlılık, kilit içinde stoku yeniden okuyarak sağlanır; testler bu sırayı dener.
