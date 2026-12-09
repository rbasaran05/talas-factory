/**
 * Qualitative engineering guide. Producer sources support the family descriptions
 * and cited typical physical values; the 1–5 stars are this application's
 * editorial screening scale, NOT producer ratings or design allowables.
 */
import {materialKnowledge} from './material-knowledge.ts';
import {materialById,type Material} from './materials.ts';
export type Stars=1|2|3|4|5;
export type CriterionId='machinability'|'heatTreatment'|'ductility'|'brittleness'|'toughness'|'fatigue'|'creep'|'wear'|'corrosion'|'oxidation'|'thermalConductivity'|'electricalConductivity'|'thermalStability'|'lightness'|'affordability'|'supply'|'recyclability';
export type Criterion={id:CriterionId;label:string;category:string;direction:string;description:string};
export const CRITERIA:Criterion[]=[
 {id:'machinability',label:'İşlenebilirlik',category:'Üretim',direction:'Çok yıldız = daha kolay kesme',description:'Stok durumunda talaşlı imalata yatkınlık. Buradaki yıldızlar başlangıç süre katsayısından türetilir; gerçek kesme şartı veya üretici işlenebilirlik endeksi değildir.'},
 {id:'heatTreatment',label:'Isıl işlemle sertleşme',category:'Üretim',direction:'Çok yıldız = daha belirgin sertleşme potansiyeli',description:'Su verme/temperleme, sementasyon veya çökelme sertleşmesine yanıt. Isıl işlemin kolaylığı, çarpılmama veya her ısıl işleme uygunluk anlamına gelmez. Tavlama ve gerilim giderme ayrı işlemlerdir.'},
 {id:'ductility',label:'Süneklik',category:'Mekanik',direction:'Çok yıldız = daha fazla plastik şekil değiştirme eğilimi',description:'Genel aile davranışının ön elemesi. Gerçek kopma uzaması; ürün, yön, sıcaklık ve teslim durumuyla doğrulanır.'},
 {id:'brittleness',label:'Gevreklik eğilimi',category:'Mekanik',direction:'Çok yıldız = daha yüksek gevreklik eğilimi',description:'Bu satırda çok yıldız avantaj değildir. Çentik, sertleştirme ve düşük sıcaklık etkileri ayrıca incelenmelidir; sünekliğin sayısal tersi veya ölçülmüş kırılma tokluğu değildir.'},
 {id:'toughness',label:'Tokluk (Toughness)',category:'Mekanik',direction:'Çok yıldız = daha yüksek genel enerji yutma eğilimi',description:'Oda sıcaklığına yakın, aile düzeyinde genel karşılaştırma. Charpy enerjisi ve kırılma tokluğu (KIC) ayrı testlerdir; yıldız bu testlerin yerine geçmez.'},
 {id:'fatigue',label:'Yorulma dayanımı',category:'Mekanik',direction:'S–N verisi ve yük çevrimi gerekli',description:'Tek bir evrensel yıldız atanmaz. Gerilme oranı R, yüzey, çentik, parça boyutu, ortam, çevrim sayısı ve ısıl işlemle birlikte S–N veya ε–N verisi gerekir.'},
 {id:'creep',label:'Sürünme dayanımı',category:'Mekanik',direction:'Sıcaklık, gerilme ve süre gerekli',description:'Sıcaklık, sabit gerilme ve hedef ömür belirtilmeden farklı malzemeler için güvenilir tek bir sıralama yapılamaz. Üreticinin sürünme/gerilme-kopma eğrileri kullanılmalıdır.'},
 {id:'wear',label:'Aşınma direnci',category:'Mekanik',direction:'Çok yıldız = daha yüksek genel aşınma potansiyeli',description:'Aile düzeyinde ön eleme. Sert çeliklerde uygun sertleştirilmiş servis durumu; polimerlerde kaymalı temas varsayılır. Abrasif/adezif aşınma, karşı yüzey ve yağlama sonucu değiştirir.'},
 {id:'corrosion',label:'Korozyon / kimyasal dayanım',category:'Fiziksel ve kimyasal',direction:'Çok yıldız = daha geniş genel dayanım eğilimi',description:'Belirli bir asit, deniz suyu, klorür veya pH için kabul anlamına gelmez. Ortam bileşimi, sıcaklık, yarık ve galvanik eşleşme ayrıca kontrol edilir. Polimerlerde kimyasal uyumluluk değerlendirilir.'},
 {id:'oxidation',label:'Oksidasyon direnci',category:'Fiziksel ve kimyasal',direction:'Gaz ortamı ve sıcaklık gerekli',description:'Oda sıcaklığındaki pasif film, yüksek sıcaklık gazlarına dayanım ile aynı kriter değildir. Sıcaklık, gaz bileşimi ve çevrim verilmeden yıldız atanmaz.'},
 {id:'thermalConductivity',label:'Isıl iletkenlik',category:'Fiziksel ve kimyasal',direction:'Çok yıldız = daha iyi ısı iletimi',description:'Yaklaşık oda sıcaklığında, malzeme aileleri arasında iletkenlik eğilimi. Isı yalıtımı hedefleniyorsa düşük yıldız avantaj olabilir.'},
 {id:'electricalConductivity',label:'Elektriksel iletkenlik',category:'Fiziksel ve kimyasal',direction:'Çok yıldız = daha iyi elektrik iletimi',description:'Elektrik kontakları için genel ön eleme. Yalıtım amaçlı kullanımlarda az yıldız avantajdır; kontak direnci ve yüzey filmi ayrı değerlendirilir.'},
 {id:'thermalStability',label:'Termal genleşmede kararlılık',category:'Fiziksel ve kimyasal',direction:'Çok yıldız = genelde daha düşük genleşme',description:'Yalnızca sıcaklıkla boyut değişimi eğilimi; hassas işleme sonrası gerilim giderme, nem alma ve toplam ölçü kararlılığı değildir. Sayısal α değeri sıcaklık aralığıyla okunmalıdır.'},
 {id:'lightness',label:'Hafiflik / yoğunluk',category:'Fiziksel ve kimyasal',direction:'Çok yıldız = aynı hacimde daha düşük kütle',description:'Yoğunluğa göre aile karşılaştırmasıdır. Özgül mukavemet (mukavemet/ağırlık) değildir; yük taşıma yeteneği ayrıca hesaplanır.'},
 {id:'affordability',label:'Hammadde maliyeti',category:'Ekonomik',direction:'Güncel teklif gerekli',description:'Birim fiyat, norm, sertifika, ürün biçimi, ebat, adet, para birimi ve tarihe bağlıdır. Güncel tedarikçi fiyatı olmadan yıldızla ucuzluk iddiası yapılmaz.'},
 {id:'supply',label:'Tedarik sürekliliği',category:'Ekonomik',direction:'Stok ve termin teyidi gerekli',description:'Yerel stok, minimum sipariş, özel ergitme ve sertifika şartı bilinmeden bulunabilirlik sıralanmaz. Termin ve ikame onayı tedarikçiden alınmalıdır.'},
 {id:'recyclability',label:'Geri dönüştürülebilirlik',category:'Ekonomik',direction:'Çok yıldız = daha elverişli genel ayrıştırma potansiyeli',description:'Teknik geri kazanım potansiyeli ve malzeme ayrıştırma zorluğunun ön elemesidir. Yerel toplama altyapısı, gerçek hurda bedeli veya geri dönüştürülmüş içerik oranı değildir.'},
];
export const ENGINEERING_NOTE='Yıldızlar bu aracın aile düzeyindeki nitel ön eleme yorumudur; üreticinin yayımladığı yıldızlar, test sonuçları veya tasarım emniyet değerleri değildir. 1 düşük, 3 orta, 5 yüksek eğilimi gösterir. Gevreklik satırında yüksek yıldız daha kırılgan davranış demektir. Veri gerekli alanları sıfır yıldız olarak yorumlamayın.';
export const ENGINEERING_CHECKED_ON='2026-11-07';
export type Rating={stars:Stars|null;note:string};
export type PhysicalValue={label:string;value:number;unit:string;condition:string;source:string};
export type EngineeringProfile={materialId:string;family:string;basis:'Aile düzeyi ön eleme';summary:string;condition:string;ratings:Record<CriterionId,Rating>;density:{value:number|null;unit:'g/cm³';note:string;source:string|null};physicalValues:PhysicalValue[];limitations:string[];sources:string[];checkedOn:string};
const SOURCES={
 steel:'https://steelnavigator.ovako.com/steel-grades/42crmo4/',
 stainless:'https://www.outokumpu.com/en/expertise/stainless-basics/mechanical-properties',
 stainlessPhysical:'https://www.outokumpu.com/-/media/from-sharepoint/documents/product/outokumpu-steel-grades-properties-global-standards.pdf',
 stainlessTypes:'https://www.outokumpu.com/en/products/stainless-steel-types',
 tool:'https://www.bohler-edelstahl.com/en/products/k110/',
 aluminium:'https://www.hydro.com/Document/Index?id=7824&name=Hydro+EN+AW+6082.PDF',
 copper:'https://www.kemper-group.com/en-en/rolled-products/alloys/cu-etp/',
 brass:'https://www.bedra.com/asia/products/bedra-rod-bar-new/high-speed-free-cutting-alloys/cw614n/',
 nickel:'https://www.specialmetals.com/documents/technical-bulletins/inconel/inconel-alloy-718.pdf',
 pom:'https://www.ensingerplastics.com/en/shapes/acetal-tecaform-ah-natural',
 peek:'https://www.ensingerplastics.com/en/shapes/peek-tecapeek-natural',
 metalRecycle:'https://www.outokumpu.com/en/sustainability/environment/circular-economy',
 alRecycle:'https://www.hydro.com/en/global/aluminium/about-aluminium/aluminium-recycling/',
 polymerRecycle:'https://www.ensingerplastics.com/en/sustainability/product-solutions/recycle-for-tomorrow',
 steelRecycle:'https://worldsteel.org/about-steel/what-is%20steel/',
 copperRecycle:'https://www.wieland.com/en/about/recycling/',
};
type Family={name:string;summary:string;source:string;heat:Stars;ductility:Stars;brittleness:Stars;toughness:Stars;wear:Stars;corrosion:Stars;thermal:Stars;electrical:Stars;stability:Stars;lightness:Stars;recycle:Stars|null};
const FAMILIES:Record<string,Family>={
 structural:{name:'Düşük karbonlu yapı çeliği',summary:'Şekillendirme ve genel konstrüksiyon için sünek aile; kaplamasız ortam dayanımı sınırlıdır.',source:SOURCES.steel,heat:1,ductility:4,brittleness:2,toughness:3,wear:2,corrosion:1,thermal:3,electrical:2,stability:4,lightness:1,recycle:5},
 carbon:{name:'Orta/yüksek karbonlu çelik',summary:'Uygun sertleştirme ile yüzey sertliği artırılabilir; sertlik arttıkça süneklik ve tokluk birlikte kontrol edilir.',source:SOURCES.steel,heat:4,ductility:3,brittleness:3,toughness:3,wear:3,corrosion:1,thermal:3,electrical:2,stability:4,lightness:1,recycle:5},
 freecut:{name:'Kükürtlü / kurşunlu otomat çeliği',summary:'Talaş kırılmasını ve işlenebilirliği iyileştiren katkılar; süneklik, yorulma yönlülüğü ve kaynak gereksinimi ayrıca incelenir.',source:SOURCES.steel,heat:1,ductility:2,brittleness:3,toughness:2,wear:2,corrosion:1,thermal:3,electrical:2,stability:4,lightness:1,recycle:4},
 alloy:{name:'Islah / sementasyon / rulman çeliği',summary:'Uygun ısıl işlemle dayanım ve aşınma performansı geliştirilir. Stok sertliği ile bitmiş parçanın servis özellikleri aynı değildir.',source:SOURCES.steel,heat:5,ductility:3,brittleness:3,toughness:4,wear:4,corrosion:1,thermal:3,electrical:2,stability:4,lightness:1,recycle:5},
 tool:{name:'Takım ve kalıp çeliği',summary:'Aşınma ve sertlik odaklı alaşım ailesi; yüksek aşınma yıldızı uygun sertleştirilmiş servis durumunu ifade eder, tavlı stok değerini değil.',source:SOURCES.tool,heat:5,ductility:2,brittleness:4,toughness:2,wear:5,corrosion:1,thermal:2,electrical:1,stability:4,lightness:1,recycle:5},
 austenitic:{name:'Östenitik paslanmaz çelik',summary:'Tavlı halde yüksek süneklik ve tokluk; kesmede pekleşme ve talaş kontrolü dikkate alınır. Su verme ile sertleştirme yerine soğuk pekleşme görülür.',source:SOURCES.stainless,heat:1,ductility:5,brittleness:1,toughness:5,wear:2,corrosion:3,thermal:1,electrical:1,stability:3,lightness:1,recycle:5},
 ferritic:{name:'Ferritik paslanmaz çelik',summary:'Östenitik aileye göre genellikle daha düşük termal genleşme; düşük sıcaklık tokluğu ve ortam seçimi ayrıca kontrol edilir.',source:SOURCES.stainless,heat:1,ductility:3,brittleness:3,toughness:3,wear:2,corrosion:3,thermal:2,electrical:1,stability:4,lightness:1,recycle:5},
 duplex:{name:'Dubleks paslanmaz çelik',summary:'Yüksek dayanımlı iki fazlı aile; faz dengesi, kaynak ısı girdisi ve sıcaklık sınırları önemlidir.',source:SOURCES.stainless,heat:1,ductility:3,brittleness:3,toughness:3,wear:3,corrosion:4,thermal:1,electrical:1,stability:4,lightness:1,recycle:5},
 ph:{name:'Çökelme sertleşen (PH) paslanmaz',summary:'Yaşlandırma ile dayanım artırılır; H900/H1025/H1150 gibi kondisyonlar tokluk ve korozyon davranışını değiştirir.',source:SOURCES.stainless,heat:5,ductility:3,brittleness:3,toughness:3,wear:3,corrosion:3,thermal:1,electrical:1,stability:4,lightness:1,recycle:5},
 aluminium:{name:'Alüminyum alaşımı',summary:'Düşük yoğunluk ve iyi iletkenlik. Temper, alaşım serisi, yüzey ve galvanik eşleşme performansı belirler.',source:SOURCES.aluminium,heat:4,ductility:3,brittleness:2,toughness:3,wear:1,corrosion:4,thermal:4,electrical:4,stability:2,lightness:4,recycle:5},
 copper:{name:'Saf bakır ailesi',summary:'Isı ve elektrik iletimi odaklı; sıvanma, soğuk şekillendirme ve ortam koşullarıyla birlikte değerlendirilir.',source:SOURCES.copper,heat:1,ductility:5,brittleness:1,toughness:4,wear:2,corrosion:4,thermal:5,electrical:5,stability:3,lightness:1,recycle:5},
 brass:{name:'Kurşunlu işleme pirinci',summary:'Kesmede elverişli talaş davranışı; bakırdan daha düşük iletkenlik. Amonyaklı ortam ve çinkosuzlaşma riski ayrıca kontrol edilir.',source:SOURCES.brass,heat:1,ductility:3,brittleness:2,toughness:3,wear:3,corrosion:3,thermal:3,electrical:3,stability:2,lightness:1,recycle:5},
 bronze:{name:'Kalay bronzu',summary:'Yay ve kaymalı temas uygulamaları için değerlendirilen aile; ürünün soğuk şekillendirme sertliği önemlidir.',source:SOURCES.copper,heat:1,ductility:3,brittleness:2,toughness:3,wear:4,corrosion:4,thermal:2,electrical:2,stability:2,lightness:1,recycle:5},
 titanium:{name:'Titanyum ailesi',summary:'Düşük yoğunluklu, güçlü pasif film oluşturan aile. Isının kesme bölgesinde kalması, yapışma ve takım ömrünü etkiler.',source:SOURCES.steel,heat:4,ductility:3,brittleness:2,toughness:3,wear:1,corrosion:5,thermal:1,electrical:1,stability:5,lightness:3,recycle:null},
 nickel:{name:'Nikel esaslı alaşım',summary:'Alaşım seçimine göre zorlu ortam/yüksek sıcaklık performansı. Kesme güçlüğü ve soğuk pekleşme dikkate alınır; tüm nikel alaşımları aynı sıcaklık sınıfında değildir.',source:SOURCES.nickel,heat:1,ductility:4,brittleness:2,toughness:4,wear:3,corrosion:5,thermal:1,electrical:1,stability:4,lightness:1,recycle:null},
 polymer:{name:'Dolgusuz mühendislik termoplastiği',summary:'Hafif, çoğunlukla elektrik yalıtkanı aile. Sürünme, nem, bağlama esnemesi ve metalden yüksek termal genleşme kontrol edilir.',source:SOURCES.pom,heat:1,ductility:3,brittleness:2,toughness:3,wear:3,corrosion:4,thermal:1,electrical:1,stability:1,lightness:5,recycle:3},
};
function familyKey(m:Material){if(m.id.startsWith('duplex'))return 'duplex';if(m.id==='ss-430')return 'ferritic';if(m.id==='ss-15-5ph'||m.id==='ss-17-4ph')return 'ph';if(m.id.startsWith('ss-'))return 'austenitic';if(m.id.startsWith('al-'))return 'aluminium';if(m.id.startsWith('cu-'))return 'copper';if(m.id.startsWith('brass-'))return 'brass';if(m.id.startsWith('bronze-'))return 'bronze';if(m.id.startsWith('ti-'))return 'titanium';if(/^(inconel|incoloy|monel)-/.test(m.id))return 'nickel';if(m.group==='Mühendislik polimerleri')return 'polymer';if(m.group==='Takım ve kalıp çelikleri')return 'tool';if(m.group==='Alaşımlı ve rulman çelikleri')return 'alloy';if(m.group==='Otomat çelikleri')return 'freecut';if(/^(?:c(?:15|20|22|25|35|45|60e)|sae-1040)$/.test(m.id))return 'carbon';return 'structural';}
function rating(stars:Stars|null,note:string):Rating{return {stars,note};}
const DENSITIES:Record<string,[number,string,string]>={
 '42crmo4':[7.8,SOURCES.steel,'Ovako üretici tipik değeri, 7800 kg/m³ → 7,80 g/cm³. Varyant/ürün sertifikası esastır.'],
 'al-6082':[2.71,SOURCES.aluminium,'Hydro ekstrüzyon veri sayfasındaki tipik değer; plaka/üretici farkı için sertifika kontrol edilir.'],
 'cu-etp':[8.9,SOURCES.copper,'KEMPER Cu-ETP tipik değeri.'],
 'brass-cw614n':[8.5,SOURCES.brass,'bedra CW614N çubuk tipik değeri.'],
 'pom-c':[1.41,SOURCES.pom,'Ensinger TECAFORM AH natural, dolgusuz POM-C üretici tipik değeri.'],
 'peek':[1.31,SOURCES.peek,'Ensinger TECAPEEK natural, dolgusuz PEEK üretici tipik değeri.'],
 'ss-301':[7.9,SOURCES.stainlessPhysical,'Outokumpu fiziksel özellikler tablosu; oda sıcaklığında tipik değer.'],
 'ss-303':[7.9,SOURCES.stainlessPhysical,'Outokumpu fiziksel özellikler tablosu; oda sıcaklığında tipik değer.'],
 'ss-304':[7.9,SOURCES.stainlessPhysical,'Outokumpu fiziksel özellikler tablosu; oda sıcaklığında tipik değer.'],
 'ss-304l':[7.9,SOURCES.stainlessPhysical,'Outokumpu 1.4307 için oda sıcaklığında tipik değer.'],
 'ss-305':[7.9,SOURCES.stainlessPhysical,'Outokumpu fiziksel özellikler tablosu; oda sıcaklığında tipik değer.'],
 'ss-316':[8,SOURCES.stainlessPhysical,'Outokumpu fiziksel özellikler tablosu; oda sıcaklığında tipik değer.'],
 'ss-316l':[8,SOURCES.stainlessPhysical,'Outokumpu 1.4404 için oda sıcaklığında tipik değer.'],
 'ss-316ti':[8,SOURCES.stainlessPhysical,'Outokumpu fiziksel özellikler tablosu; oda sıcaklığında tipik değer.'],
 'ss-317l':[8,SOURCES.stainlessPhysical,'Outokumpu fiziksel özellikler tablosu; oda sıcaklığında tipik değer.'],
 'ss-321':[7.9,SOURCES.stainlessPhysical,'Outokumpu fiziksel özellikler tablosu; oda sıcaklığında tipik değer.'],
 'ss-347':[7.9,SOURCES.stainlessPhysical,'Outokumpu fiziksel özellikler tablosu; oda sıcaklığında tipik değer.'],
 'ss-430':[7.7,SOURCES.stainlessPhysical,'Outokumpu fiziksel özellikler tablosu; oda sıcaklığında tipik değer.'],
 'ss-904l':[8,SOURCES.stainlessPhysical,'Outokumpu fiziksel özellikler tablosu; oda sıcaklığında tipik değer.'],
 'ss-254smo':[8,SOURCES.stainlessPhysical,'Outokumpu fiziksel özellikler tablosu; oda sıcaklığında tipik değer.'],
 'duplex-2101':[7.8,SOURCES.stainlessPhysical,'Outokumpu fiziksel özellikler tablosu; oda sıcaklığında tipik değer.'],
 'duplex-2304':[7.8,SOURCES.stainlessPhysical,'Outokumpu fiziksel özellikler tablosu; oda sıcaklığında tipik değer.'],
 'duplex-2205':[7.8,SOURCES.stainlessPhysical,'Outokumpu fiziksel özellikler tablosu; oda sıcaklığında tipik değer.'],
 'duplex-2507':[7.8,SOURCES.stainlessPhysical,'Outokumpu fiziksel özellikler tablosu; oda sıcaklığında tipik değer.'],
 'ss-17-4ph':[7.8,SOURCES.stainlessPhysical,'Outokumpu 1.4542 için oda sıcaklığında tipik değer.'],
 'ss-310s':[7.8,SOURCES.stainlessPhysical,'Outokumpu 1.4845 için oda sıcaklığında tipik değer.'],
};
export function engineeringProfile(materialId:string):EngineeringProfile|undefined{
 const m=materialById(materialId);if(!m)return undefined;const specific=materialKnowledge(materialId);const key=familyKey(m),family={...FAMILIES[key]};
 if(m.id==='ss-303'){family.corrosion=2;family.ductility=3;family.toughness=3;}
 if(['ss-316','ss-316l','ss-316ti','ss-317l'].includes(m.id))family.corrosion=4;
 if(['ss-904l','ss-254smo','duplex-2507'].includes(m.id))family.corrosion=5;
 if(key==='aluminium'){
  if(['al-1050a','al-5083','al-5086','al-5754'].includes(m.id)){family.heat=1;family.ductility=m.id==='al-1050a'?5:4;}
  if(['al-2014a','al-2017a','al-2024','al-7020','al-7050','al-7075'].includes(m.id)){family.heat=5;family.corrosion=2;family.ductility=2;family.toughness=2;}
 }
 if(m.id==='ti-grade2'){family.heat=1;family.ductility=4;}if(m.id==='ti-grade5'){family.heat=4;family.ductility=2;}
 if(m.id==='inconel-718')family.heat=5;
 if(m.id==='100cr6'){family.wear=5;family.toughness=2;family.brittleness=4;}
 if(['12343','12344'].includes(m.id)){family.toughness=3;family.wear=4;family.brittleness=3;}
 if(['pom-c','pom-h','pa6','pa6c','pa66','pe-uhmw','peek'].includes(m.id))family.wear=4;
 if(m.id==='peek')family.stability=2;
 if(m.id==='pc'){family.ductility=4;family.toughness=4;family.corrosion=2;}
 if(m.id==='ptfe'){family.wear=2;family.recycle=null;}
 const machineStars:Stars=m.factor<=.6?5:m.factor<=.85?4:m.factor<=1.3?3:m.factor<=2.2?2:1;
 if(['structural','carbon','freecut','titanium','polymer'].includes(key))family.source=m.sources[0];
 if(m.id==='pom-c')family.source=SOURCES.pom;if(m.id==='peek')family.source=SOURCES.peek;
 const ratings:Record<CriterionId,Rating>={
  machinability:rating(machineStars,`Başlangıç kesme süresi katsayısı ×${m.factor.toLocaleString('tr-TR')}; yıldız kolaylık yönündedir. Katsayı ve yıldız bu aracın tahminidir.`),
  heatTreatment:rating(family.heat,family.heat===1?'Su verme/yaşlandırma ile belirgin hacimsel sertleşme potansiyeli varsayılmaz. Tavlama/gerilim giderme yapılabilmesi bundan farklıdır.':'Uygun kaliteye özgü sertleştirme/yaşlandırma veya yüzey sertleştirme ile özellik geliştirme potansiyeli; reçete ve kondisyon üreticiye göre seçilir.'),
  ductility:rating(family.ductility,'Aile düzeyinde, oda sıcaklığına yakın genel eğilim. Tav/temper, kesit ve deformasyon yönü sonucu değiştirir.'),
  brittleness:rating(family.brittleness,'Yüksek yıldız daha fazla kırılganlık eğilimi gösterir; bir avantaj puanı değildir. Düşük sıcaklık ve çentik etkisi bu özetten çıkarılamaz.'),
  toughness:rating(family.toughness,'Aile düzeyindeki enerji yutma davranışının nitel ön elemesi. Hedef sıcaklıkta Charpy/KIC sonuçlarıyla teyit edilir.'),
  fatigue:rating(null,'S–N/ε–N eğrisi, gerilme oranı, yüzey/çentik ve hedef çevrim bilinmediği için puanlanmadı.'),
  creep:rating(null,m.id==='inconel-718'?'718 için üretici sürünme ve kopma eğrileri yayımlar; sıcaklık/gerilme/ömür seçilmeden evrensel yıldız verilmez.':m.id==='peek'?'PEEK, polimerler içinde sürünme kararlılığıyla öne çıkar; sıcaklık, yük ve süreye özel eğri gerekir.':'Sıcaklık, gerilme ve hedef süre belirtilmediği için puanlanmadı.'),
  wear:rating(family.wear,key==='tool'||key==='alloy'?'Uygun sertleştirilmiş servis durumu için genel potansiyel; tavlı hammadde bu performansta sayılmaz.':'Genel kaymalı/aşınmalı temas ön elemesi; karşı yüzey, yağlama ve aşınma mekanizmasıyla teyit edilir.'),
  corrosion:rating(family.corrosion,key==='polymer'?'Kimyasal uyumluluk için aile özeti; solvent, UV, sıcak su ve kimyasal derişim için üretici tablosu gerekir.':'Genel atmosferik/kimyasal dayanım eğilimi. Deniz suyu, klorür ve asit için yıldız tek başına seçim ölçütü değildir.'),
  oxidation:rating(null,'Yüksek sıcaklık gazı, sıcaklık çevrimi ve izin verilen oksitlenme hızı bilinmediği için puanlanmadı.'),
  thermalConductivity:rating(family.thermal,'Yaklaşık oda sıcaklığında aileler arası ısı iletimi eğilimi. Dolgu, temper ve sıcaklık sayısal değeri değiştirir.'),
  electricalConductivity:rating(family.electrical,key==='polymer'?'Dolgusuz stok çoğunlukla yalıtkandır; burada az yıldız düşük iletkenlik demektir. Antistatik/iletken dolgular ayrı kalitedir.':'Aile düzeyinde elektrik iletimi; temas yüzeyi, alaşım ve sıcaklık ayrıca incelenir.'),
  thermalStability:rating(family.stability,'Genelde daha az termal genleşme yönünde puan. Nem alma, gerilim giderme ve mekanik ölçü kararlılığını kapsamaz.'),
  lightness:rating(family.lightness,'Aynı hacimde kütle karşılaştırması; mukavemet/ağırlık puanı değildir.'),
  affordability:rating(null,'Güncel ebat, sertifika, miktar, kur ve tedarikçi fiyatı olmadan puanlanmadı.'),
  supply:rating(null,'Türkiye’deki güncel stok/termin ve istenen ürün biçimi bilinmediği için puanlanmadı.'),
  recyclability:rating(family.recycle,family.recycle===null?'Özel alaşım/polimer için geri kazanım yolu ve yerel kabul şartları teyit edilmeden puanlanmadı.':'Ayrıştırılmış temiz hurdanın teknik geri kazanım potansiyeli. Gerçek geri kazanım, toplama altyapısı ve hurda değeri ayrıca teyit edilir.'),
 };
 if(m.id==='ss-310s')ratings.oxidation=rating(4,'310S/1.4845 yüksek sıcaklık oksidasyonuna yönelik ailede yer alır; sınır sıcaklığı ve gaz bileşimi için üretici tablosu gerekir.');
 if(key==='titanium')family.source=m.sources[0];
 const densityData=DENSITIES[m.id];const density={value:densityData?.[0]??null,unit:'g/cm³' as const,note:densityData?.[2]??'Bu kalite/ürün için kaynakla doğrulanmış sayısal yoğunluk bu kayıtta bulunmuyor. Aile hafiflik yıldızı hassas kütle hesabında kullanılmaz.',source:densityData?.[1]??null};
 const physicalValues:PhysicalValue[]=[];
 if(density.value!==null)physicalValues.push({label:'Tipik yoğunluk',value:density.value,unit:'g/cm³',condition:'Üreticinin belirtilen ürün/koşul için tipik değeri; sertifika değeri değildir.',source:density.source!});
 if(['ss-304','ss-304l','ss-316','ss-316l'].includes(m.id)){
  physicalValues.push({label:'Isıl iletkenlik',value:15,unit:'W/(m·K)',condition:'Oda sıcaklığı, Outokumpu tipik değer.',source:SOURCES.stainlessPhysical},{label:'Doğrusal genleşme katsayısı α',value:16,unit:'10⁻⁶/K',condition:'20–100 °C aralığı, Outokumpu tipik değer.',source:SOURCES.stainlessPhysical});
 }
 if(m.id==='al-6082')physicalValues.push({label:'Doğrusal genleşme katsayısı α',value:23.1,unit:'10⁻⁶/K',condition:'Hydro ekstrüzyon teknik veri sayfası; sıcaklık/temper ayrıntısını kaynaktan teyit edin.',source:SOURCES.aluminium});
 if(m.id==='cu-etp')physicalValues.push({label:'Isıl iletkenlik',value:385,unit:'W/(m·K)',condition:'KEMPER üretici tipik değeri.',source:SOURCES.copper});
 if(m.id==='pom-c')physicalValues.push({label:'Isıl iletkenlik',value:.39,unit:'W/(m·K)',condition:'Dolgusuz TECAFORM AH natural, ISO 22007-4.',source:SOURCES.pom},{label:'Doğrusal genleşme katsayısı α',value:130,unit:'10⁻⁶/K',condition:'23–60 °C, boyuna, ISO 11359-1/2.',source:SOURCES.pom});
 if(m.id==='peek')physicalValues.push({label:'Isıl iletkenlik',value:.27,unit:'W/(m·K)',condition:'Dolgusuz TECAPEEK natural, ISO 22007-4.',source:SOURCES.peek},{label:'Doğrusal genleşme katsayısı α',value:50,unit:'10⁻⁶/K',condition:'23–60 °C, boyuna, ISO 11359-1/2.',source:SOURCES.peek});
 const recyclingSource=key==='polymer'?SOURCES.polymerRecycle:key==='aluminium'?SOURCES.alRecycle:['copper','brass','bronze'].includes(key)?SOURCES.copperRecycle:['structural','carbon','alloy','tool','freecut'].includes(key)?SOURCES.steelRecycle:['austenitic','ferritic','duplex','ph'].includes(key)?SOURCES.metalRecycle:null;
 return {materialId:m.id,family:family.name,basis:'Aile düzeyi ön eleme',summary:family.summary,condition:m.condition,ratings,density,physicalValues,limitations:[ENGINEERING_NOTE,'İşlenebilirlik stok durumuna aittir. Isıl işlem/aşınma yıldızları uygun servis kondisyonundaki potansiyeli gösterebilir; tavlı stok için bitmiş parça performansı varsayılmaz.','Aile genellemeleri aynı normdaki her ürün biçimine, kalınlığa, sertliğe veya üreticiye birebir uygulanamaz. Isıl işlem kondisyonu ve 3.1 sertifikası kontrol edilmelidir.','Yorulma, sürünme, korozyon ve tokluk için tasarım hesabında uygulamaya özgü test/standart verisi gerekir.'],sources:[...new Set([...m.sources,...(specific?[specific.source]:[]),family.source,...(['austenitic','ferritic','duplex','ph'].includes(key)?[SOURCES.stainlessPhysical,SOURCES.stainlessTypes]:[]),...(density.source?[density.source]:[]),...(recyclingSource?[recyclingSource]:[])])],checkedOn:ENGINEERING_CHECKED_ON};
}
