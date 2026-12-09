export type ToolMachine = 'turn' | 'mill';
export type ToolMaterialGroup = 'P' | 'M' | 'K' | 'AL' | 'CU' | 'S' | 'H' | 'POLY';
type MaterialInfo = {title:string;iso:'P'|'M'|'K'|'N'|'S'|'H'|null;context:string};
export const TOOL_MATERIAL_GROUPS:Record<ToolMaterialGroup,MaterialInfo> = {
 P:{title:'Çelik (sertleştirilmemiş)',iso:'P',context:'Sürekli kesim ile dövme kabuğu / kesintili kesim aynı uç tokluğunu gerektirmez.'},
 M:{title:'Östenitik / dubleks paslanmaz',iso:'M',context:'Pekleşme ve sıvanmayı kontrol edin. Ferritik, martenzitik ve yaşlandırılmış PH kalitelerini bu gruba otomatik atamayın.'},
 K:{title:'Gri / sfero dökme demir',iso:'K',context:'Gri döküm ve sfero farklıdır. Döküm kabuğu, sert bölgeler ve kesintiler ayrıca değerlendirilir.'},
 AL:{title:'Alüminyum alaşımları',iso:'N',context:'Düşük silisyumlu dövme/hadde alaşımı genel örnektir. Yüksek silisyumlu döküm için aşınma seçimi değişir.'},
 CU:{title:'Bakır, pirinç ve bronz',iso:'N',context:'Saf bakırın sıvanması ile kısa talaşlı otomat pirinci aynı geometriyi gerektirmez; bronz kaliteye göre ayrılır.'},
 S:{title:'Titanyum / ısıya dayanıklı süperalaşımlar',iso:'S',context:'Titanyum ve nikel alaşımlarının ısı ve talaş davranışı farklıdır. Alt grubu ve operasyonu ürüne göre teyit edin.'},
 H:{title:'Sertleştirilmiş çelik',iso:'H',context:'Ölçülen sertlik ve kesintiler bilinmeden CBN, karbür veya seramik arasında kesin seçim yapılmaz.'},
 POLY:{title:'Dolgusuz mühendislik plastiği',iso:null,context:'Bu uygulama kartı ISO metal grubuna atanmaz. Cam/karbon dolgulu ve ince cidarlı işler ayrı değerlendirilir.'},
};
export function selectionMaterial(material:{id:string;group:string}):ToolMaterialGroup|null{
 if(material.group==='Alüminyum alaşımları')return 'AL';
 if(material.group==='Bakır, pirinç ve bronz')return 'CU';
 if(material.group==='Titanyum ve nikel alaşımları')return 'S';
 if(material.group==='Mühendislik polimerleri')return 'POLY';
 if(material.group==='Paslanmaz çelikler')return ['ss-430','ss-15-5ph','ss-17-4ph'].includes(material.id)?null:'M';
 if(['Yapı ve karbon çelikleri','Otomat çelikleri','Alaşımlı ve rulman çelikleri','Takım ve kalıp çelikleri'].includes(material.group))return 'P';
 return null;
}
export type ToolSuggestion={name:string;geometry:string;coating:string;fit:number;edge:number;wear:number;condition:string};
type Recipe=readonly [string,string,string,number,number,number,string];
const GUIDE:Record<ToolMaterialGroup,Record<ToolMachine,readonly Recipe[]>>={
 P:{turn:[
 ['Genel dış çap · tok karbür','Rijit bağlamada güçlü CNMG/WNMG profili; uygun orta talaş kırıcı.','CVD kaplı ISO P karbür: kararlı sürekli kesimde ilk aday.',8,6,8,'İnce cidar, düşük kuvvet veya kesintili yüzeyde aynı uç ilk tercih olmayabilir.'],
 ['Düşük kuvvet · pozitif uç','CCMT gibi pozitif boşluklu form, keskin geometri; hafif finiş.','İnce PVD kaplı ISO P karbür değerlendirilebilir.',6,8,6,'Örnek ISO uç formu; yuva, burun radyüsü ve ürün kalitesini birlikte seçin.']],
 mill:[
 ['Kanal / omuz · karbür parmak freze','Rijit bağlamaya uygun çok ağızlı parmak freze; tam kanalda talaş hacmini kontrol edin.','Çelik için PVD AlTiN/TiAlN türü seçeneği.',8,6,8,'Ağız sayısını ve köşe hazırlığını kanal doluluğu, çıkıntı ve kesinti belirler.'],
 ['Geniş alın · değiştirilebilir uç','Rijitlik yeterliyse düz yüzeye uygun giriş açısı; düşük güçte pozitif geometri.','Kesinti için tok PVD; kararlı koşullarda çeliğe uygun CVD seçeneği.',6,6,8,'Gövde, uç yuvası ve tezgâh gücünü eşleştirin.']]},
 M:{turn:[
 ['Paslanmaz · keskin talaş kırıcı','Pozitif kesme geometrisi; uzun talaş için paso/ilerleme bandına uygun kırıcı.','Keskin kenarı koruyan, paslanmaza özel ince PVD karbür adaydır.',8,8,6,'Yüzeyde sürtmeden kaçının; sürekli kesimde uygun CVD kaliteleri de vardır.'],
 ['Kararlı kesim · kaplı karbür','Dış çap ve sağlam bağlamada kenar desteği daha yüksek form.','Paslanmaz için tasarlanmış CVD karbür değerlendirilebilir.',6,6,8,'Yapışma, çentik aşınması ve uzayan talaş için uç geometrisini yeniden kontrol edin.']],
 mill:[
 ['Omuz ve kontur · pozitif parmak freze','Düşük yük için pozitif kesici, talaş boşluğu ve kısa çıkıntı.','Paslanmaza uygun ince PVD AlTiN/TiAlN ailesi.',8,8,6,'Dubleks veya sertlik değişiminde katalog alt grubu farklı olabilir.'],
 ['Alın · tok uçlu freze','Pozitif uç ve açık talaş hacmi; kesintiye uygun kenar.','ISO M uygulamasına özel tok PVD kalite adaydır.',6,6,8,'Sıvı uygulaması ve termal şok riski kesici/işleme koşuluna göre farklıdır.']]},
 K:{turn:[['Döküm dış çap · karbür','Yüzey ve kabuk durumuna uygun kenar desteği; güçlü form.','Döküm için CVD karbür, kararlı koşulda ön aday.',8,6,8,'Sert kabuk ve kesintide daha tok kalite gerekebilir.']],
 mill:[['Döküm alın · karbür uç','Döküm kabuğuna uygun kenar, düzgün bağlama ve sağlam gövde.','Kesintiye uygun PVD veya uygun CVD döküm kalitesi.',8,6,8,'Gri döküm ve sfero grafitli döküm için ürün alt grubunu ayrı kontrol edin.']]},
 AL:{turn:[
 ['Alüminyum · polisajlı keskin uç','Pozitif, geniş talaş alanlı, polisajlı geometri.','Kaplamasız parlatılmış karbür; alüminyuma özel düşük yapışmalı kaplama alternatif olabilir.',10,10,6,'Yapışma önceliklidir. Aşındırıcı yüksek silisyum ve uzun seri için ayrı değerlendirin.'],
 ['Aşındırıcı Al · elmas seçeneği','Rijit bağlamada finişe uygun PCD geometri.','PCD kesici malzemedir; kaplama değildir.',6,8,10,'Ekonomik uygunluk, kesinti, silisyum oranı ve seri büyüklüğüne bağlıdır.']],
 mill:[
 ['Alüminyum · geniş kanallı freze','Keskin polisajlı, geniş talaş boşluklu 2–3 ağız yaygın başlangıçtır; çap/kanal doluluğuna bakın.','Kaplamasız karbür veya alüminyuma özel düşük yapışmalı kaplama.',10,10,6,'Kör cep ve tam kanalda talaş tahliyesi önceliklidir. Ağız sayısı evrensel değildir.'],
 ['Yüksek Si Al · aşınma seçeneği','Kararlı bağlamada PCD uçlu alın takımı veya uygulamaya özel elmas kaplı karbür.','PCD kesici malzeme; CVD elmas ise ayrı bir kaplamadır.',6,8,10,'Düşük silisyumlu küçük seri için ilk tercih olmak zorunda değildir.']]},
 CU:{turn:[['Demir dışı · keskin uç','Saf bakırda polisajlı pozitif geometri; otomat pirincinde talaşa göre daha nötr form.','Kaplamasız karbür yaygın ön aday; aşındırıcı bronzda kaliteyi ayırın.',8,8,6,'Üç alaşımın talaş karakteri aynı değildir.']],
 mill:[['Demir dışı · açık talaş kanalları','Sıvanan alaşımda keskin ve polisajlı kenar, rahat talaş boşluğu.','Kaplamasız veya alaşıma onaylı düşük yapışmalı kaplama.',8,8,6,'Bakır saflığı ve bronz sertliği aracılığıyla takım geometrisini daraltın.']]},
 S:{turn:[['Isıya dayanıklı alaşım · tok karbür','Pozitif talaş geometrisi, kontrollü keskinlik ve çentik direnci.','ISO S için amaçlanmış ince PVD karbür bir adaydır.',8,8,6,'Titanyum ve nikel için alt grup ayrılır; kaplama adı tek başına yeterli değildir.']],
 mill:[['Isıya dayanıklı alaşım · karbür freze','Tok, pozitif kesici; kısa çıkıntı ve kontrollü kavrama.','Malzemeye özel kaplamalı karbür; ince PVD seçenekleri değerlendirilebilir.',8,8,6,'Uzun takım veya profil işleminde titreşim ve ısı için proses doğrulaması gerekir.']]},
 H:{turn:[['Sert çelik finişi · CBN adayı','Ölçülen sertliğe uygun pah/kenar hazırlığı; rijit ve mümkünse sürekli kesim.','CBN kesici malzemedir; kaplamalı/kaplamasız ürün ayrı seçilir.',8,4,10,'Sertlik ve kesinti bilinmeden CBN genellenmez; tok karbür veya farklı proses gerekebilir.']],
 mill:[['Sert frezeleme · özel karbür','Köşe dayanımı yüksek geometri ve düşük çıkıntı; gerçek sertliği doğrulayın.','Sert çelik için üreticinin önerdiği yüksek sıcaklık dayanımlı PVD kaplama.',8,6,8,'Uç çapı, soğutma rejimi ve izin verilen sertlik aralığı ürün bazında seçilir.']]},
 POLY:{turn:[['Plastik · çok keskin geometri','Pozitif keskin bulaşmasız kenar; küçük çap ve ince cidar için düşük kesme kuvveti.','Dolgusuz plastikte kaplamasız keskin karbür veya uygun HSS.',8,10,6,'Kenar yuvarlatması ve ısı birikimi erime/boyut hatası yapabilir.']],
 mill:[['Plastik · talaş tahliyeli freze','Keskin, geniş talaş kanallı az ağızlı takım; parçanın bağlamasını kontrol edin.','Dolgusuz plastikte kaplamasız, polisajlı takım ilk aday.',8,10,6,'Fazla ısı ve kesici altında sıkışan talaşı azaltacak geometriyi seçin.']]},
};
export const TOOL_RATING_NOTE='Yıldızlar bu senaryoda nitel ön elemedir; üretici puanı, ölçüm, imalat parametresi veya takım ömrü garantisi değildir. Her kriterde çok yıldız, o özellik için daha güçlü aday demektir.';
export function toolSuggestions(group:ToolMaterialGroup,machine:ToolMachine):ToolSuggestion[]{
 return GUIDE[group][machine].map(([name,geometry,coating,fit,edge,wear,condition])=>({name,geometry,coating,fit,edge,wear,condition}));
}
