# TALAŞ · Orta Ölçekli İmalat ERP Uygulama Planı

Tarih: 7 Kasım 2026. Proje sahibi: Rıdvan Başaran.

Bu plan, siparişe göre kesikli imalat yapan orta ölçekli firma varsayımıyla hazırlanmış bir mühendislik önerisidir. Gerçek kullanıcı/tezgâh sayıları, ürün çeşitliliği, mevcut muhasebe sistemi ve müşteri şartları henüz doğrulanmadı. Firma için bağlayıcı süre/bütçe veya mevzuat uygunluğu beyanı değildir.

## Şu anda neler çalışıyor?

Teklif, müşteri, malzeme/proses kütüphanesi, CAD/PDF/OCR, maliyet, kayıtlı rota ve kullanıcı yetkileri mevcut. Bu sürüm; sipariş kaleminden iş emri, sabit rota kopyası, sıralı operasyon gerçekleşmesi, kümülatif süre/sağlam/hurda ve yetkili kalite adet kapanışını pilot kapsamda ekler. İşlem günlüğü tutulur; eş zamanlı fazla sipariş tahsisi engellenir. Eski işler kendiliğinden üretime açılmaz.

Stok defteri, MRP, sonlu kapasite planlama, tam kalite yönetimi, sevkiyat, resmî e-belge ve genel muhasebe henüz tamamlanmadı. Üretim adet kapanışı ölçüm raporu değildir. Teknik resim revizyonu kullanıcı tarafından doğrulanarak girilir.

## Uygulama ilkeleri

- Parça kodu, resim revizyonu, BOM ve rota sürümü birbirine bağlanır; kullanılan sürüm sonradan sessizce değişmez.
- Tahmini maliyet ile fiili süre/sarf/fiyat ayrılır. Fiyatı veya geometriyi bilmediğimizde sıfır varsayılmaz.
- Her fiziksel stok hareketi belge, kaynak/hedef lokasyon, lot, miktar/birim ve kişi/tarihle kaydedilir. Cari/muhasebe hareketi onaylı belgelerden oluşur.
- Otomatik öneri önce görünür; planlamacı onayı olmadan tedarik veya kapasite rezervasyonu açılmaz. ERP ile tezgâh kontrolünün görev sınırları ayrılır.
- Satın alma onayı, mal kabul ve ödeme; üretim gerçekleşmesi ile kalite serbest bırakması farklı yetkilerdir.
- Hatalı kayıt ters hareket/düzeltme belgesiyle düzeltilir; muhasebeleşmiş belge silinmez. Bu pilotta tamamlanmış operasyon yeniden açılmaz; kapsamlı düzeltme akışı ayrıca geliştirilmelidir.

## İlk veri ve organizasyon hazırlığı

Bölüm süreç sahipleri ile proje sponsoru atanmalı. Üretim, depo, satın alma, kalite ve finans temsilcileri kabul senaryolarını sahiplenmeli. Örnek 20–30 parça, revizyonlu teknik resimler, BOM ve rotalar; tezgâh/operatör/vardiya takvimleri; depo/raf/lot ve açılış stokları; müşteri/tedarikçi kartları; açık sipariş/cari bakiyeler; mevcut muhasebe/entegratör ve API yetkileri hazırlanmalı.

Teknik geliştirme öncesi mevcut ve hedef süreç haritası, kod/birim sözlüğü, RACI ve onay limitleri yazılmalı. Söz konusu örnek sayısı proje önerisidir; mevcut firmanın ölçülmüş büyüklüğü değildir.

## Sıralı geliştirme ve kabul

### 1. Süreç ve ana veri

Durum: Kısmen mevcut. Sorumlu: Proje sahibi + bölüm sorumluları.

Tekrarlayan parça, yanlış revizyon ve farklı birimler tüm modüllere hata taşır.

- Parça kodu + teknik resim revizyonu + ürün biçimi / teslim durumu
- Müşteri/tedarikçi rolleri, birim sözlüğü, depo ve tezgâh kimlikleri
- Ürün ağacı (BOM), rota revizyonu, yap/satın al ve özel proses şartnamesi
- Yetki matrisi, onay limitleri, veri sahibi ve numara serileri

Kabul ölçütü: 20–30 temsilî parçada kod/revizyon/birim eşleşmesi; mükerrer kart olmaması.

Kaynaklar: [Microsoft · üretim yönetimi](https://learn.microsoft.com/en-us/dynamics365/business-central/production-manage-manufacturing) · [Microsoft · canlıya geçiş kontrolü](https://learn.microsoft.com/en-us/dynamics365/guidance/implementation-guide/prepare-go-live-checklist)

### 2. Sipariş → iş emri → gerçekleşme

Durum: Bu sürümde pilot. Sorumlu: Satış + planlama + üretim + kalite.

İlk uçtan uca pilot, var olan tekliflerin gerçek üretime bağlanmasını sağlar.

- Yalnız siparişe giren adetten iş emri; kısmi bölme ve mükerrer adet koruması
- Kaydedilmiş rota sürümü ve beyan edilen resim revizyonunun iş emrinde sabitlenmesi
- Sıralı operasyon, kümülatif süre, sağlam/hurda, bekletme ve kişi/tarih günlüğü
- Ayrı kalite kapanışı yetkisi; kabul/ret ve açıklama; teklif/sipariş silinmez

Kabul ölçütü: Kısmi siparişi iki iş emrine böl; eş zamanlı fazla adet reddedilsin; operasyon sırası ve son kabul adedi tutarlı olsun.

Kaynaklar: [Microsoft · üretim yönetimi](https://learn.microsoft.com/en-us/dynamics365/business-central/production-manage-manufacturing) · [Microsoft · canlıya geçiş kontrolü](https://learn.microsoft.com/en-us/dynamics365/guidance/implementation-guide/prepare-go-live-checklist)

### 3. Stok, depo ve izlenebilirlik

Durum: Planlandı. Sorumlu: Depo + kalite.

Malzeme var mı sorusu, tahmin değil hareket kaydıyla yanıtlanmalı.

- Depo/raf/lokasyon; lot, ergitme no, sertifika ve tedarikçi bağları
- Giriş, rezervasyon, üretime sarf, iade, transfer ve sayım farkı hareketleri
- Müşteriye ait malzeme ve fason lokasyonları ayrı; negatif stok ve birim dönüşümü kontrolleri
- Kesilen kütük / kalan çubuk ölçüleri, hurda ve geri kullanılabilir artık stoğu

Kabul ölçütü: Bir ergitme numarasından iş emri ve sevke kadar ileri/geri iz sür; kg/adet dönüşümü ve sayım tutarlı olsun.

Kaynaklar: [Odoo · lot / seri izlenebilirliği](https://www.odoo.com/documentation/19.0/applications/inventory_and_mrp/inventory/product_management/product_tracking/lots.html) · [Odoo · dış üretim akışı](https://www.odoo.com/documentation/16.0/applications/inventory_and_mrp/manufacturing/management/subcontracting.html)

### 4. Satın alma ve dış üretim

Durum: Planlandı. Sorumlu: Satın alma + depo + kalite.

Hammadde ve özel prosesin termin/maliyet riski aynı iş üzerinde görülmeli.

- İhtiyaç talebi → teklif toplama → karşılaştırma → tutar bazlı onay → satın alma siparişi
- Kısmi teslimat, kabul/ret, açık sipariş ve vade takibi
- Kaplama / boya / ısıl işlem için şartname, maskeleme, tolerans ve sertifika kontrolü
- Dış üretime malzeme gönderimi, fason stok, dönüş ve sipariş–kabul–fatura karşılaştırması

Kabul ölçütü: Bir dış proses siparişini kısmi kabul + red + yeniden işleme senaryosuyla kapat.

Kaynaklar: [Odoo · dış üretim akışı](https://www.odoo.com/documentation/16.0/applications/inventory_and_mrp/manufacturing/management/subcontracting.html) · [Microsoft · üretim yönetimi](https://learn.microsoft.com/en-us/dynamics365/business-central/production-manage-manufacturing)

### 5. MRP ve sonlu kapasite

Durum: Planlandı. Sorumlu: Planlama.

Malzeme ihtiyacı ile tezgâhın müsaitliği ayrı hesaplanmalı.

- Sipariş + BOM + açık tedarik + rezervasyon + emniyet stoğu ile net ihtiyaç
- Vardiya takvimi, bakım duruşu, operatör yetkinliği, makine kapasitesi
- Termin önceliği, bağlama gruplama, alternatif tezgâh ve darboğazlar
- Öneriyi planlamacı onaylar; her ekran açılışında plan yeniden hesaplanmaz

Kabul ölçütü: Malzemesi eksik iş ile kapasite çakışması ayrı uyarı versin; öneri onaylanmadan sipariş açılmasın.

Kaynaklar: [Microsoft · MPS / MRP](https://learn.microsoft.com/en-gb/dynamics365/business-central/production-how-to-run-mps-and-mrp) · [ISA · ERP / üretim sistemleri sınırı](https://www.isa.org/standards-and-publications/isa-standards/isa-95-standard)

### 6. Kalite ve doküman kontrolü

Durum: Planlandı. Sorumlu: Kalite + mühendislik.

Adet kapanışı, ölçüm ve uygunluk kanıtının yerine geçmez.

- Giriş / ara / son kontrol planı, balonlu ölçüm raporu ve kritik karakteristikler
- Kalibrasyon süresi geçen cihaz için kullanım engeli
- Uygunsuzluk, karantina, sapma onayı, yeniden işleme, 8D ve tedarikçi değerlendirmesi
- Kontrollü revizyon, değişiklik etkisi ve gerekiyorsa FAI/PPAP dosyaları; müşteri standardı bazında

Kabul ölçütü: Kalite serbest bırakması olmadan sevkiyat olmasın; reddedilen parça sağlam mamule karışmasın.

Kaynaklar: [Microsoft · üretim yönetimi](https://learn.microsoft.com/en-us/dynamics365/business-central/production-manage-manufacturing) · [Odoo · lot / seri izlenebilirliği](https://www.odoo.com/documentation/19.0/applications/inventory_and_mrp/inventory/product_management/product_tracking/lots.html)

### 7. Sevkiyat ve finans entegrasyonu

Durum: Planlandı. Sorumlu: Sevkiyat + finans + mali müşavir.

İş emrinin bitmesi, sevk ve tahsilatın tamamlandığı anlamına gelmez.

- Kısmi sevk, paketleme listesi, lot/seri, sertifika ve müşteri teslim kanıtı
- e-Fatura / e-Arşiv / e-İrsaliye için mevcut muhasebe veya uygun entegratör API bağlantısı
- Cari bakiye, tahsilat/ödeme, kur farkı ve muhasebe mutabakatı
- Stok değerleme, dönem kilidi, gerçekleşen iş emri maliyeti ve kârlılık

Kabul ölçütü: Sevk–fatura–cari tutarları mali müşavir örnekleriyle mutabık olsun; yinelenen gönderim olmasın.

Kaynaklar: [GİB · e-belge entegrasyon kılavuzu](https://ebelge.gib.gov.tr/dosyalar/kilavuzlar/e-Fatura_Uygulamasi_Ozel_Entegrasyon_Kilavuzu_v1.12.pdf) · [Microsoft · üretim yönetimi](https://learn.microsoft.com/en-us/dynamics365/business-central/production-manage-manufacturing)

### 8. Bakım, takım ve yönetim

Durum: Planlandı. Sorumlu: Üretim yöneticisi + bakım + finans.

Performans ancak doğrulanmış gerçekleşmelerden ölçülmeli.

- Planlı bakım, arıza nedeni, yedek parça ve takım ömrü / takım maliyeti
- Planlanan–gerçekleşen süre ve maliyet; yeniden işleme kaybı
- Zamanında teslim, ilk seferde kabul, stok doğruluğu ve tedarikçi termin başarısı
- OEE ancak planlı süre, duruş, ideal çevrim ve sağlam adet verisi tamamlandığında

Kabul ölçütü: Gösterge hesabının pay/paydasına inilebilsin; eksik veri sıfır veya başarı sayılmasın.

Kaynaklar: [Microsoft · üretim yönetimi](https://learn.microsoft.com/en-us/dynamics365/business-central/production-manage-manufacturing) · [ISA · ERP / üretim sistemleri sınırı](https://www.isa.org/standards-and-publications/isa-standards/isa-95-standard)

### 9. Pilot ve kurumsal canlıya geçiş

Durum: Kabul bekliyor. Sorumlu: Proje sahibi + IT + bütün bölüm sorumluları.

Özel bir pilotun çalışması, bütün firmanın üretim ERP’sinin hazır olduğunu kanıtlamaz.

- Önerilen pilot: bir ürün ailesi, bir müşteri, sınırlı tezgâh grubu
- RACI, süreç eğitimleri, kullanıcı kabul testleri ve destek sorumluları
- Açılış stok/cari/sipariş aktarımı; kesim tarihi, prova ve geri dönüş planı
- Yük / eş zamanlılık testi, geri yükleme provası, RPO/RTO, izleme, yetki ve veri yerleşimi değerlendirmesi

Kabul ölçütü: İş sahipleri kritik senaryoları kabul etsin; veri aktarımı, erişim ve yedekten dönüş prova edilmiş olsun.

Kaynaklar: [Microsoft · canlıya geçiş kontrolü](https://learn.microsoft.com/en-us/dynamics365/guidance/implementation-guide/prepare-go-live-checklist) · [KVKK · veri güvenliği yükümlülükleri](https://www.kvkk.gov.tr/Icerik/2040/Veri-Guvenligine-Iliskin-Yukumlulukler) · [Cloudflare · veritabanı sınırları](https://developers.cloudflare.com/d1/platform/limits/) · [Cloudflare · geri yükleme](https://developers.cloudflare.com/d1/reference/time-travel/)

## Pilot senaryoları

1. Teklif10 adet, sipariş5 adet:3+2 iş emri aç; üçüncü bir1 adet talebi reddedilmeli.
2. Aynı siparişi iki kullanıcı aynı anda ayırsın: toplam5 adedi aşmamalı; kaybeden işlem anlamlı hata almalı.
3. Parça rota sürümü değişsin: açılmış iş emrindeki rota aynı kalmalı; yeni emir güncel onaylı sürümü kullanmalı.
4. Kaba işlem3 adet girişten2 sağlam/1 hurda çıkarsın: sonraki operasyon en çok2 adet kabul etmeli.
5. Ara gerçekleşmeyi yeniden gönder: fiili süre/adet ve işlem günlüğü iki kez artmamalı.
6. Operatör kalite kapanışı yapamasın; yetkili kullanıcı kabul+ret toplamını son sağlam çıkışa eşitleyebilsin.
7. Ağ kesintisi, iki sekme, başarısız dosya okuma ve yanlış revizyon senaryolarında kayıt kaybı olmamalı.
8. Sonraki stok fazında karantina malzemesi rezerve edilemesin; lot ve sertifika müşteriye kadar izlenebilsin.
9. Dış proses ve kısmi teslimat dönünce fazla kabul/irsaliye/fatura engellensin.
10. Yedekten geri yükleme ve veri aktarımı provası; gerçek yük ve eş zamanlı kullanıcı sayısıyla test tamamlanmalı.

## Yönetim göstergeleri

- Zamanında teslim: onaylı termininde teslim edilen sipariş kalemi / teslim edilen kalem; parçalı sevk politikası önceden yazılmalı.
- İlk seferde kabul: yeniden işleme görmeden kabul edilen / kontrolden geçen adet.
- Süre sapması: fiili dakika − planlanan dakika; hazırlık/çevrim ayrı raporlanmalı.
- Malzeme sapması: fiili sarf − standart sarf; hurda ve geri kazanılan kütük ayrılmalı.
- Stok doğruluğu: sayımla uyumlu stok kalemi / sayılan kalem; miktar ve parasal tolerans tanımlanmalı.
- OEE: kullanılabilirlik × performans × kalite; planlı çalışma, gerçek duruş, ideal çevrim ve sağlam adet gelmeden OEE üretilmemeli.
- Nakit: vadesi geçmiş alacak ve borçlar para birimi bazında; resmî muhasebe ile mutabakat gerekli.

Bu göstergelerin tanımları proje tasarımı önerisidir; mevcut sürüm bütün bu göstergeleri hesaplamaz.

## Mimari ve kurumsal işletim

Mevcut özel Site operasyonel pilot olarak korunur. ERP modülleri ortak kimlik, revizyon, sunucu yetkisi, tutarlılık kontrolü, olay geçmişi ve tekrar gönderime dayanıklı API ile ayrılmalı. Dosyalar ayrı nesne alanında; CAD/OCR sonuçları kayıtlı önbellekten kullanılmalı. Ağır planlama/entegrasyon işlemleri kuyrukta, durum ve hata kaydıyla yürütülmeli.

Çok şube, yüksek işlem yoğunluğu, muhasebe/stok değerleme ve gelişmiş planlama öncesi işlem yükü ve erişim desenleri ölçülmeli. D1/Worker sınırlarıyla yük testi yapılmalı; gerekirse sunucu tarafı ilişkisel işlem veritabanı/iş kuyruğuna geçilmeli. Bu altyapının kurumsal kapasitesi henüz bu proje için doğrulanmış değildir.

Hazır ERP’nin muhasebe/yerelleştirme çekirdeği ve API erişimi, özel atölye modülleriyle birlikte değerlendirilmelidir. Baştan bütün genel muhasebe ve mevzuat motorunu yazmak, bağlanılacak mevcut sistemi öğrenmeden doğru başlangıç kararı değildir.

RPO/RTO (kabul edilebilir veri kaybı/geri dönüş süresi), saklama süreleri, bağımsız veritabanı+dosya dışa aktarımı, geri yükleme provası, izleme/uyarı ve destek sorumlusu tanımlanmalı. Kaynak kod deposu operasyonel veritabanı/dosya yedeği sayılmaz. Otomatik yedekleme veya geri dönüş provası bu sürümde kurulmuş olarak gösterilmemelidir.

Firma açılışından önce kurumsal kimlik/MFA, görevler ayrılığı, fiyat/ücret erişimi, denetim loglarının saklanması, KVKK ve veri yerleşimi/aktarım şartları değerlendirilir. Mevcut özel görünürlük genişletilmez.

## Türkiye e-belge ve muhasebe sınırı

Mevcut teklif PDF’i ve fatura takip kaydı resmî e-Fatura/e-Arşiv/e-İrsaliye değildir. Mevcut muhasebe programı veya uygun entegratörle testli bağlantı, belge numarası/UUID, gönderim durumu, iptal/iade ve mükerrerlik kontrolleri kurulmalıdır. Vergisel eşikler ve şirkete özgü mükellefiyet burada belirlenmez; güncel GİB kılavuzları ve mali müşavirle doğrulanır. İncelenen GİB özel entegrasyon kılavuzu1.12, Aralık2021 sürümüdür; arama motorunun tarama tarihi belge sürümü sayılmaz.

## Takvim ve öncelik kararı

Önce bir müşteri, bir ürün ailesi ve sınırlı tezgâh grubuyla pilot. Faz süreleri iş örnekleri, veri temizliği ve entegratör API incelemesinden sonra çıkarılmalı. Canlıya geçiş için iş sahiplerinin kabulü, eğitim, geçiş kesim tarihi, açık belgelerin aktarımı, performans/yük testi ve geri dönüş planı birlikte tamamlanmalı. Tüm modülleri aynı gün açmak hedeflenmemeli.

## İncelenen birincil kaynaklar

- [Microsoft · üretim yönetimi](https://learn.microsoft.com/en-us/dynamics365/business-central/production-manage-manufacturing) — Ürün ağacı, rota, kapasite, tüketim ve gerçekleşen üretim kayıtlarının ilişkisi.
- [Microsoft · MPS / MRP](https://learn.microsoft.com/en-gb/dynamics365/business-central/production-how-to-run-mps-and-mrp) — Talep ve arzın netleştirilmesi; planlama önerisi ile kapasite çizelgesinin ayrımı.
- [Odoo · lot / seri izlenebilirliği](https://www.odoo.com/documentation/19.0/applications/inventory_and_mrp/inventory/product_management/product_tracking/lots.html) — Malzemeden mamule hareket geçmişi ve lot takibi.
- [Odoo · dış üretim akışı](https://www.odoo.com/documentation/16.0/applications/inventory_and_mrp/manufacturing/management/subcontracting.html) — Fason stok lokasyonu, malzeme gönderimi, dönüş kabulü ve hizmet maliyeti.
- [ISA · ERP / üretim sistemleri sınırı](https://www.isa.org/standards-and-publications/isa-standards/isa-95-standard) — İş planlama ve saha yürütmesi için görev/veri sınırlarını ayıran mimari referans; uygunluk sertifikası değildir.
- [Microsoft · canlıya geçiş kontrolü](https://learn.microsoft.com/en-us/dynamics365/guidance/implementation-guide/prepare-go-live-checklist) — Kullanıcı kabulü, veri taşıma provası, performans, eğitim ve destek hazırlığı.
- [GİB · e-belge entegrasyon kılavuzu](https://ebelge.gib.gov.tr/dosyalar/kilavuzlar/e-Fatura_Uygulamasi_Ozel_Entegrasyon_Kilavuzu_v1.12.pdf) — Resmî e-belge teknik bağlantıları; bu rehber eşik/mükellefiyet kararı vermez, güncel GİB ve mali müşavir teyidi gerekir.
- [KVKK · veri güvenliği yükümlülükleri](https://www.kvkk.gov.tr/Icerik/2040/Veri-Guvenligine-Iliskin-Yukumlulukler) — Erişim, muhafaza, teknik/idari tedbirler ve sorumlulukların değerlendirilmesi.
- [Cloudflare · veritabanı sınırları](https://developers.cloudflare.com/d1/platform/limits/) — İş yükü testinin mevcut barındırma sınırlarına göre yapılması; gerçek plan ve limitler ayrıca doğrulanır.
- [Cloudflare · geri yükleme](https://developers.cloudflare.com/d1/reference/time-travel/) — Geri yükleme imkanları ile bağımsız dışa aktarım/geri dönüş provası birlikte tasarlanmalı; bu sürümde yedekleme işi kurulmuş değildir.

Kaynaklar7 Kasım2026 tarihinde incelendi. Üretici dokümanları bu planın mimari ve süreç tasarımına dayanak sağlar; uygulamanın aynı ürün veya standartla sertifikalı olduğunu göstermez.
