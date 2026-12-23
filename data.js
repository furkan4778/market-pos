// Yalnızca "Örnek ürünleri yükle" düğmesine basılınca kullanılır. kategori|ad|satış|alış|kdv|birim
const SAMPLE=`Meyve sebze|Domates|49,90|34|1|kg
Meyve sebze|Salatalık|44,90|30|1|kg
Meyve sebze|Patates|29,90|19|1|kg
Meyve sebze|Kuru soğan|24,90|15|1|kg
Meyve sebze|Muz|89,90|66|1|kg
Meyve sebze|Elma|44,90|30|1|kg
Meyve sebze|Limon|54,90|38|1|kg
Fırın|Ekmek 200 g|15,00|12|1|adet
Fırın|Simit|20,00|14|1|adet
Fırın|Tost ekmeği|59,90|44|1|adet
Süt ürünleri|Günlük süt 1 L|49,90|40|1|adet
Süt ürünleri|Yoğurt 1 kg|84,90|67|1|adet
Süt ürünleri|Beyaz peynir 500 g|179,90|138|1|adet
Süt ürünleri|Kaşar peyniri 400 g|219,90|172|1|adet
Süt ürünleri|Tereyağı 250 g|154,90|122|1|adet
Süt ürünleri|Yumurta 15'li|94,90|74|1|adet
Süt ürünleri|Ayran 300 ml|19,90|13|1|adet
Temel gıda|Un 1 kg|34,90|25|1|adet
Temel gıda|Toz şeker 1 kg|49,90|41|1|adet
Temel gıda|Pirinç 1 kg|89,90|68|1|adet
Temel gıda|Kırmızı mercimek 1 kg|74,90|56|1|adet
Temel gıda|Makarna 500 g|24,90|17|1|adet
Temel gıda|Ayçiçek yağı 1 L|109,90|90|1|adet
Temel gıda|Zeytinyağı 1 L|389,90|310|1|adet
Temel gıda|Domates salçası 700 g|89,90|66|1|adet
Temel gıda|Siyah çay 1 kg|289,90|236|1|adet
İçecek|Su 0,5 L|10,00|5|1|adet
İçecek|Su 5 L|44,90|29|1|adet
İçecek|Maden suyu 200 ml|14,90|9|10|adet
İçecek|Kola 1 L|54,90|41|10|adet
İçecek|Meyve suyu 1 L|54,90|39|10|adet
Atıştırmalık|Cips büyük boy|59,90|43|10|adet
Atıştırmalık|Çikolata 60 g|39,90|28|10|adet
Atıştırmalık|Bisküvi|22,90|15|10|adet
Atıştırmalık|Ay çekirdeği 150 g|49,90|35|10|adet
Atıştırmalık|Sakız|15,00|9|10|adet
Temizlik|Bulaşık deterjanı 750 ml|79,90|58|20|adet
Temizlik|Çamaşır deterjanı 4 kg|289,90|221|20|adet
Temizlik|Çamaşır suyu 1 L|49,90|34|20|adet
Temizlik|Kağıt havlu 6'lı|129,90|97|20|adet
Temizlik|Tuvalet kağıdı 16'lı|219,90|168|20|adet
Kişisel bakım|Şampuan 500 ml|149,90|109|20|adet
Kişisel bakım|Diş macunu 75 ml|89,90|63|20|adet
Kişisel bakım|Sabun 4'lü|69,90|48|20|adet
Diğer|Alışveriş poşeti|1,00|0,50|20|adet`;
