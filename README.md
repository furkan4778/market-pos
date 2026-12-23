# Market kasa sistemi

Tarayıcıda çalışan market satış (POS) programı. Kurulum, sunucu ve üyelik gerekmez.

- Satış: barkod okuyucu, kamera, terazi barkodu, indirim, sepet bekletme
- Ödeme: nakit, kart (banka POS cihazından çekilir, burada kaydedilir), yemek kartı, havale, veresiye, puan, parçalı ödeme
- Ürün, stok, mal kabul, tedarikçi, kampanya, raf etiketi
- Kasa açılışı, gider, gün sonu, iade, raporlar, Excel aktarımı

## Kayıtlar nerede?

Bütün kayıtlar **kullanılan tarayıcının içinde** durur (IndexedDB). Bu repoya veya bir sunucuya gitmez, cihazlar arasında eşitlenmez. Tarayıcı verisi silinirse kayıtlar da silinir: **Ayarlar > Veri ve yedek** bölümünden düzenli yedek alın. Aynı yerden yedek geri yüklenir.

Yedek dosyasını bu repoya koymayın; içinde müşteri ve satış bilgisi vardır.

## Yayınlama

GitHub'da **Settings > Pages > Deploy from a branch > main, / (root)**. Derleme adımı yoktur.

## Uyarı

Program bilgi fişi üretir, mali değeri yoktur. Yasal satış fişi için GİB onaylı yazarkasa POS veya e-Arşiv kullanın.

## Dosyalar

`app.js` uygulama, `local.js` kayıt katmanı ve yazdırma, `data.js` örnek ürünler, `sw.js` çevrimdışı çalışma, `vendor/` barkod okuyucu (ZXing, Apache 2.0).
