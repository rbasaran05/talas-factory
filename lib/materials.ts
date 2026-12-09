/**
 * Material names are cross-checked against the linked producer catalogues.
 * Factors are this estimator's editable starting assumptions, NOT published
 * manufacturer machinability ratings or guaranteed cutting parameters.
 */
export type Material = {
  id: string;
  name: string;
  group: string;
  aliases: string[];
  /** User-facing cross references; excluded from automatic drawing recognition. */
  searchNames?: string[];
  /** Multiplier applied to cutting time only; ST37 = 1.0. */
  factor: number;
  condition: string;
  aliasNote: string;
  /** Primary producer / manufacturer references for names and conditions. */
  sources: string[];
};

export const MATERIAL_FACTOR_NOTE =
  'ST37 = 1,00 referanslı, düzenlenebilir kesme süresi tahmin katsayısıdır. 1 üzeri daha uzun, 1 altı daha kısa süre varsayar. Üreticinin yayımladığı bir işlenebilirlik oranı değildir; hazırlık süresine uygulanmaz. Takım, tezgâh, soğutma, sertlik, ısıl işlem ve gerçek kesme verileriyle kalibre edilmelidir.';

export const MATERIAL_ALIAS_NOTE =
  'EN malzeme numarası ile kalite adı aynı standarda ait adlandırmalardır. AISI/SAE, UNS ve eski DIN karşılıkları kaynak katalogdaki çapraz referanslardır; her ürün biçimi ve teslim durumu için birebir ikame garantisi vermez. Siparişte standardı, teslim durumunu ve malzeme sertifikasını doğrulayın.';

const SOURCE = {
  structural: 'https://www.thyssenkrupp-steel.com/en/products/precision-steel-strip/product-details/general-structural-steel/',
  legacy: 'https://www.salzgitter-flachstahl.de/de/produkte/warmgewalzte-produkte/stahlsorten/unlegierte-baustaehle.html',
  ovako: 'https://steelnavigator.ovako.com/material-data-sheets/',
  crmo: 'https://www.thyssenkrupp-steel.com/en/products/hot-strip/c-steel/unalloyed-and-alloyed-quenched-and-tempered-steel/unlegierter-und-legierter-verguetungsstahl.html',
  freecut: 'https://swisssteel-group.com/content-media/documents/Data-Sheets/Engineering-Steel/E217_SwissCut_Technischesdatenblatt_0715.pdf',
  tools: 'https://www.bohler-edelstahl.com/app/uploads/sites/248/productdb/api/bl009e_tool-steels-high-speed-steels-10_2018.pdf',
  stainless: 'https://www.outokumpu.com/-/media/from-sharepoint/documents/product/outokumpu-steel-grades-properties-global-standards.pdf',
  aluminium: 'https://www.thyssenkrupp-materials.fr/en/products/non-ferrous-metals/aluminium',
  aerospaceAl: 'https://www.thyssenkrupp-aerospace.com/en/materials/warehousing/aluminium',
  copper: 'https://www.wieland.com/en/products/copper-and-copper-alloys',
  brass: 'https://www.wieland.com/en/products/brass-alloys',
  bronze: 'https://www.wieland.com/en/products/bronze-alloys',
  titanium: 'https://www.thyssenkrupp-aerospace.com/en/materials/warehousing/titanium',
  nickel: 'https://www.specialmetals.com/documents/special-metals-quick-reference-guide.pdf',
  pom: 'https://www.ensingerplastics.com/en-us/thermoplastic-materials/pom-acetal',
  pa: 'https://www.ensingerplastics.com/en-us/thermoplastic-materials/pa-polyamide',
  pe: 'https://www.ensingerplastics.com/en-us/thermoplastic-materials/pe-plastic',
  peek: 'https://www.ensingerplastics.com/en-us/thermoplastic-materials/peek-plastic',
  pet: 'https://www.ensingerplastics.com/en-us/thermoplastic-materials/pet-polyester',
  ptfe: 'https://www.ensingerplastics.com/en-us/thermoplastic-materials/ptfe-material',
  pps: 'https://www.ensingerplastics.com/en-us/thermoplastic-materials/pps-plastic',
  pei: 'https://www.ensingerplastics.com/en-us/thermoplastic-materials/pei-plastic',
  pc: 'https://www.ensingerplastics.com/en-us/thermoplastic-materials/pc-polycarbonate',
  registry: 'https://www.aluminum.org/sites/default/files/2025-10/Teal%20Sheets%202025.pdf',
  astmTi: 'https://store.astm.org/b0348_b0348m-25.html',
  astmTiSheet: 'https://store.astm.org/b0265-25.html',
  saarlo: 'https://en.saarstahl.com/app/uploads/2024/03/20160323103847-20NiCrMo2-2-21NiCrMo2-20NiCrMoS2-2-.pdf',
  saarc40: 'https://en.saarstahl.com/app/uploads/2024/03/20160401103826-1186_C40E.pdf',
  siqual18: 'https://steelselector.sij.si/data/pdf/ecn200.pdf',
  uni16: 'https://www.mtacciai.com/en/steels/case-hardening-steels-en-10084/16nicrmo12-14nicrmo13-3-1-6657-1-6660-a',
  polyGuide: 'https://www.ensingerplastics.com/en-us/thermoplastic-materials',
  catalogue: 'https://www.turkmaksan.com.tr/malzeme-kutuphanesi-turkmaksan/',
  pvdf: 'https://www.ensingerplastics.com/en-us/thermoplastic-materials/pvdf-plastic',
};

const ANNEALED = 'Yumuşak tavlı veya normalize stok varsayımı; sertleştirilmiş parça için katsayıyı yeniden belirleyin.';
const STAINLESS = 'Tavlı / çözelti tavlı stok varsayımı; soğuk pekleşmiş stok ayrıca değerlendirilmelidir.';
const POLYMER = 'Dolgusuz yarı mamul stok varsayımı; cam/karbon elyaf dolgusu ve ölçü kararlılığı için ayrıca süre ayırın.';
const ALUMINIUM_NOTE = 'EN AW kalite adı ile alaşım sembolü aynı alaşım adlandırmasıdır. AA ve diğer normlar çapraz referanstır; temper ve ürün standardı ayrıca teyit edilmelidir.';

function material(
  id: string,
  name: string,
  group: string,
  aliases: string[],
  factor: number,
  condition: string,
  sources: string[],
  aliasNote = MATERIAL_ALIAS_NOTE,
  searchNames?: string[],
): Material {
  return { id, name, group, aliases, factor, condition, aliasNote, sources, searchNames };
}

const AL = 'Alüminyum alaşımları', TI = 'Titanyum ve nikel alaşımları', POLY = 'Mühendislik polimerleri';
const CASE = 'Alaşımlı ve rulman çelikleri', CARBON = 'Yapı ve karbon çelikleri';
const PRE_CASE = 'Sementasyon öncesi stok varsayımı; sertleşmiş tabakaya aynı katsayı uygulanmaz.';
const TI_STOCK = 'Stok durumunu ve sertifikadaki ürün standardını doğrulayın; süre katsayısı aile düzeyinde ön tahmindir.';
const tiGrade = (grade: number, uns: string, factor: number, names: string[] = []) =>
  material('ti-grade' + grade, 'Titanyum Grade ' + grade + ' / UNS ' + uns, TI,
    ['Ti Grade ' + grade, 'Titanium Grade ' + grade, 'UNS ' + uns, ...names], factor, TI_STOCK,
    [SOURCE.astmTi], 'ASTM kalite adı ve UNS numarası aynı kaliteyi tanımlar; ürün biçimi ve teslim şartı ayrıca doğrulanır.',
    ['Grade ' + grade, 'Grade ' + grade + ' Titanyum']);

const ovako = (grade: string) => `https://steelnavigator.ovako.com/steel-grades/${grade}/`;

export const MATERIALS: Material[] = [
  material('st37', 'ST37 / St37-2', 'Yapı ve karbon çelikleri', ['ST37', 'St37-2'], 1,
    'Sıcak haddelenmiş düşük karbonlu çelik; bu hesaplayıcının 1,00 referansı.', [SOURCE.legacy, SOURCE.structural],
    'St37-2 eski DIN 17100 adıdır. Üretici tablosu S235JR ile tarihî çapraz referans verir; S235JR / 1.0038 burada ayrı kayıttır. Eski belgelerdeki 1.0037 numarası otomatik olarak 1.0038 kabul edilmez; sertifika teyidi gerekir.', ['S235JR']),
  material('s235jr', 'S235JR / 1.0038', 'Yapı ve karbon çelikleri', ['S235JR', '1.0038'], 1, 'Sıcak haddelenmiş / normalize stok varsayımı.', [SOURCE.structural, SOURCE.legacy],
    'S235JR ve 1.0038 EN adlandırmasıdır. Eski St37-2 karşılığı tarihî çapraz referanstır; 1.0037 ile otomatik eşleştirilmez.', ['S235', 'S235 Çelik', 'ST37', 'St37-2']),
  material('s275jr', 'S275JR / 1.0044', 'Yapı ve karbon çelikleri', ['S275JR', '1.0044'], 1.05, 'Sıcak haddelenmiş / normalize stok varsayımı.', [SOURCE.structural]),
  material('s355j2', 'S355J2 / 1.0577', 'Yapı ve karbon çelikleri', ['S355J2', '1.0577', 'St52-3N'], 1.1, 'Sıcak haddelenmiş / normalize stok varsayımı.', [SOURCE.structural, SOURCE.legacy],
    'S355J2 ve 1.0577 EN adlandırmasıdır. St52-3N, geçersiz eski DIN standardından tarihî çapraz referanstır; teslim koşulu ayrıca teyit edilir. S355 tek başına JR/J0/J2 sınıfını belirtmez.', ['S355', 'S355 Çelik', 'ST52']),
  material('c35', 'C35', 'Yapı ve karbon çelikleri', ['C35'], 1.1, ANNEALED, [ovako('c35')]),
  material('c45', 'C45 / 1.0503', 'Yapı ve karbon çelikleri', ['C45', '1.0503', 'SAE 1045', 'AISI 1045'], 1.2, ANNEALED, [ovako('c45')],
    'C45 / 1.0503 esas adlandırmadır. SAE/AISI 1045 kaynakta benzer kalite olarak listelenir; birebir ikame değildir. C45E / 1.1191 bu kaydın eş adı değildir.'),
  material('sae-1040', 'SAE 1040 / AISI 1040', CARBON, ['SAE 1040', 'AISI 1040'], 1.17, ANNEALED, [SOURCE.saarc40, SOURCE.catalogue],
    'SAE/AISI 1040 ayrı kayıttır. C40E üretici çapraz referansıdır; sertifikasız ikame olarak kullanılmaz.', ['1040', '1040 Çelik']),
  material('c60e', 'C60E', 'Yapı ve karbon çelikleri', ['C60E'], 1.4, ANNEALED, [SOURCE.ovako]),
  material('11smn30', '11SMn30 / 1.0715', 'Otomat çelikleri', ['11SMn30', '1.0715'], 0.75, 'Soğuk çekilmiş (+C), standart kükürtlü otomat çeliği varsayımı.', [SOURCE.freecut]),
  material('11smn37', '11SMn37 / 1.0736', 'Otomat çelikleri', ['11SMn37', '1.0736'], 0.7, 'Soğuk çekilmiş (+C) stok varsayımı.', [SOURCE.freecut]),
  material('11smnpb30', '11SMnPb30 / 1.0718', 'Otomat çelikleri', ['11SMnPb30', '1.0718'], 0.65, 'Soğuk çekilmiş (+C), kurşunlu otomat çeliği varsayımı.', [SOURCE.freecut]),
  material('16mncr5', '16MnCr5 / 1.7131', 'Alaşımlı ve rulman çelikleri', ['16MnCr5', '1.7131'], 1.25, 'Sementasyon öncesi tavlı stok; sert kabuk işleme dahil değildir.', [ovako('16mncr5')]),
  material('20mncr5', '20MnCr5 / 1.7147', 'Alaşımlı ve rulman çelikleri', ['20MnCr5', '1.7147'], 1.3, 'Sementasyon öncesi tavlı stok; sert kabuk işleme dahil değildir.', [ovako('20mncr5')]),
  material('41cr4', '41Cr4 / 1.7035', 'Alaşımlı ve rulman çelikleri', ['41Cr4', '1.7035'], 1.4, 'Yumuşak tavlı (+A) stok; ıslahlı ve indüksiyon sertleştirilmiş koşul için düzeltin.', [ovako('41cr4')]),
  material('42crmo4', '42CrMo4 / 1.7225', 'Alaşımlı ve rulman çelikleri', ['42CrMo4', '1.7225', 'SAE 4140', 'AISI 4140'], 1.55, 'Yumuşak tavlı (+A) stok varsayımı; +QT / ıslahlı teslim için katsayıyı yükseltin.', [ovako('42crmo4'), SOURCE.crmo],
    '42CrMo4 / 1.7225 EN adlandırmasıdır. SAE/AISI 4140 benzer kalite çapraz referansıdır; Ovako yalnız belirli bir varyantının SAE 4140 şartlarını karşıladığını belirtir. 42CrMo624 ve 1.75525561 geçerli eş ad olarak kullanılmaz.', ['4140', '4140 Çelik']),
  material('34crnimo6', '34CrNiMo6 / 1.6582', 'Alaşımlı ve rulman çelikleri', ['34CrNiMo6', '1.6582', 'EN24', 'SAE 4340'], 1.75, ANNEALED, [ovako('34crnimo6')],
    '34CrNiMo6 / 1.6582 esas adlandırmadır. EN24 ve SAE 4340 üretici listesinde benzer adlandırmalardır; bileşim, mekanik özellik ve teslim koşulu birebir aynı varsayılmaz.', ['4340', 'AISI 4340', '4340 Çelik']),
  material('20nicrmo2-2', '20NiCrMo2-2 / 1.6523', CASE, ['20NiCrMo2-2', '1.6523'], 1.3, PRE_CASE, [SOURCE.saarlo],
    '21NiCrMo2 eski DIN adıdır. SAE/AISI 8620 üretici çapraz referansıdır; şartname ve teslim durumunu doğrulayın.', ['21NiCrMo2', '8620', 'SAE 8620', 'AISI 8620']),
  material('18crnimo7-6', '18CrNiMo7-6 / 1.6587', CASE, ['18CrNiMo7-6', '1.6587'], 1.55, PRE_CASE, [ovako('18crnimo7-6')],
    'Ovako, 17CrNiMo6 adını eski DIN çapraz referansı olarak listeler; malzeme sertifikasını doğrulayın.', ['17CrNiMo6']),
  material('c15', 'C15', CARBON, ['C15'], 1, PRE_CASE, [SOURCE.catalogue],
    'Sementasyon için listelenen düşük karbonlu kalite adı; C15E veya ürün standardı kendiliğinden varsayılmaz.'),
  material('c20', 'C20', CARBON, ['C20'], 1.05, PRE_CASE, [SOURCE.catalogue],
    'Karbon çeliği kalite adı; tam standart ve teslim durumunu doğrulayın.'),
  material('c22', 'C22', CARBON, ['C22'], 1.07, PRE_CASE, [SOURCE.catalogue],
    'Karbon çeliği kalite adı; C22E ile otomatik ikame edilmez.'),
  material('c25', 'C25', CARBON, ['C25'], 1.09, PRE_CASE, [SOURCE.catalogue],
    'Karbon çeliği kalite adı; ürün standardını ve teslim durumunu ayrıca doğrulayın.'),
  material('18crni8', '18CrNi8 / 1.5920', CASE, ['18CrNi8', '1.5920'], 1.55, PRE_CASE, [SOURCE.siqual18]),
  material('16nicrmo12', '16NiCrMo12 / 1.6657', CASE, ['16NiCrMo12','1.6657'], 1.55, PRE_CASE, [SOURCE.uni16],
    'UNI 7846 adlandırması. 14NiCrMo13-3 yaklaşık karşılıktır, otomatik eş ad değildir.'),
  material('100cr6', '100Cr6', 'Alaşımlı ve rulman çelikleri', ['100Cr6'], 1.65, 'Küreselleştirme tavlı rulman çeliği varsayımı; sertleştirilmiş rulman bileziği için geçerli değildir.', [ovako('100cr6')]),

  material('d2-12379', '1.2379 / X153CrMoV12 / D2', 'Takım ve kalıp çelikleri', ['1.2379', 'X153CrMoV12', 'D2', 'BÖHLER K110'], 2.2, ANNEALED, [SOURCE.tools, 'https://www.bohler-edelstahl.com/en/products/k110/']),
  material('12363', '1.2363 / X100CrMoV5-1 / A2', 'Takım ve kalıp çelikleri', ['1.2363', 'X100CrMoV5-1', 'A2', 'BÖHLER K305'], 2, ANNEALED, [SOURCE.tools]),
  material('12080', '1.2080 / X210Cr12', 'Takım ve kalıp çelikleri', ['1.2080', 'X210Cr12', 'BÖHLER K100'], 2.25, ANNEALED, [SOURCE.tools], 'BÖHLER K100 tablosu D3 için yaklaşık karşılık (~) verir; D3 birebir eş ad olarak eklenmemiştir. EN adı ve numarası esastır.'),
  material('12842', '1.2842 / 90MnCrV8', 'Takım ve kalıp çelikleri', ['1.2842', '90MnCrV8', 'BÖHLER K720'], 1.75, ANNEALED, [SOURCE.tools], 'BÖHLER kataloğundaki O2 eşleştirmesi yaklaşıktır (~); EN adı ve numarası esastır.'),
  material('12510', '1.2510 / 100MnCrW4 / O1', 'Takım ve kalıp çelikleri', ['1.2510', '100MnCrW4', 'O1', 'BÖHLER K460'], 1.85, ANNEALED, [SOURCE.tools]),
  material('12343', '1.2343 / X37CrMoV5-1 / H11', 'Takım ve kalıp çelikleri', ['1.2343', 'X37CrMoV5-1', 'H11', 'BÖHLER W300'], 1.9, ANNEALED, [SOURCE.tools]),
  material('12344', '1.2344 / X40CrMoV5-1 / H13', 'Takım ve kalıp çelikleri', ['1.2344', 'X40CrMoV5-1', 'H13', 'BÖHLER W302'], 2, ANNEALED, [SOURCE.tools]),
  material('12312', '1.2312 / 40CrMnMoS8-6', 'Takım ve kalıp çelikleri', ['1.2312', '40CrMnMoS8-6', 'BÖHLER M200'], 1.85, 'Ön sertleştirilmiş teslim stok varsayımı; gerçek sertlik ve kükürt içeriğiyle kalibre edin.', ['https://www.bohler-edelstahl.com/en/products/m200/'], 'Üretici M200 için P20 karşılığını yaklaşık (~) olarak verir. 1.2311 ve P20 otomatik eş ad değildir; bu kayıt 1.2312 içindir.'),
  material('12738', '1.2738 / 40CrMnNiMo8-6-4', 'Takım ve kalıp çelikleri', ['1.2738', '40CrMnNiMo8-6-4', 'BÖHLER M238'], 2.1, 'Ön sertleştirilmiş teslim stok varsayımı; büyük kesitte gerçek sertliği kontrol edin.', ['https://www.bohler-edelstahl.com/en/products/m238/']),
  material('13343', '1.3343 / HS6-5-2C', 'Takım ve kalıp çelikleri', ['1.3343', 'HS6-5-2C', 'BÖHLER S600'], 2.5, 'Yumuşak tavlı HSS stok varsayımı; sertleştirilmiş kesici takım taşlaması bu modelde değildir.', ['https://www.bohler-edelstahl.com/en/products/s600/', SOURCE.tools]),

  material('ss-301', '301 / 1.4310', 'Paslanmaz çelikler', ['301', '1.4310', 'UNS S30100'], 2.05, STAINLESS, [SOURCE.stainless]),
  material('ss-303', '303 / 1.4305', 'Paslanmaz çelikler', ['303', '1.4305', 'UNS S30300'], 1.5, 'Tavlı, kükürtle işlenebilirliği artırılmış stok varsayımı.', [SOURCE.stainless]),
  material('ss-304', '304 / 1.4301', 'Paslanmaz çelikler', ['304', '1.4301', 'UNS S30400', 'SUS304'], 2, STAINLESS, [SOURCE.stainless]),
  material('ss-304l', '304L / 1.4307', 'Paslanmaz çelikler', ['304L', '1.4307', 'UNS S30403'], 2.1, STAINLESS, [SOURCE.stainless], 'Bu kayıt EN 1.4307 içindir. 1.4306 da 304L ailesinde listelenir fakat ayrı EN kalitesidir; otomatik eş ad yapılmamıştır.'),
  material('ss-305', '305 / 1.4303', 'Paslanmaz çelikler', ['305', '1.4303', 'UNS S30500'], 2.1, STAINLESS, [SOURCE.stainless]),
  material('ss-316', '316 / 1.4401', 'Paslanmaz çelikler', ['316', '1.4401', 'UNS S31600', 'SUS316'], 2.25, STAINLESS, [SOURCE.stainless]),
  material('ss-316l', '316L / 1.4404', 'Paslanmaz çelikler', ['316L', '1.4404', 'UNS S31603'], 2.3, STAINLESS, [SOURCE.stainless]),
  material('ss-316ti', '316Ti / 1.4571', 'Paslanmaz çelikler', ['316Ti', '1.4571'], 2.4, STAINLESS, [SOURCE.stainless]),
  material('ss-317l', '317L / 1.4438', 'Paslanmaz çelikler', ['317L', '1.4438', 'UNS S31703'], 2.5, STAINLESS, [SOURCE.stainless]),
  material('ss-321', '321 / 1.4541', 'Paslanmaz çelikler', ['321', '1.4541', 'UNS S32100', 'SUS321'], 2.25, STAINLESS, [SOURCE.stainless]),
  material('ss-347', '347 / 1.4550', 'Paslanmaz çelikler', ['347', '1.4550', 'UNS S34700'], 2.3, STAINLESS, [SOURCE.stainless]),
  material('ss-430', '430 / 1.4016', 'Paslanmaz çelikler', ['430', '1.4016', 'UNS S43000'], 1.45, 'Ferritik, tavlı stok varsayımı.', [SOURCE.stainless]),
  material('ss-904l', '904L / 1.4539', 'Paslanmaz çelikler', ['904L', '1.4539', 'UNS N08904'], 3, STAINLESS, [SOURCE.stainless]),
  material('ss-254smo', '254 SMO / 1.4547', 'Paslanmaz çelikler', ['254 SMO', '1.4547', 'UNS S31254'], 3.4, STAINLESS, [SOURCE.stainless]),
  material('duplex-2101', 'LDX 2101 / 1.4162', 'Paslanmaz çelikler', ['LDX 2101', '1.4162', 'UNS S32101'], 2.6, STAINLESS, [SOURCE.stainless]),
  material('duplex-2304', 'Duplex 2304 / 1.4362', 'Paslanmaz çelikler', ['2304', '1.4362', 'UNS S32304'], 2.7, STAINLESS, [SOURCE.stainless]),
  material('duplex-2205', 'Duplex 2205 / 1.4462', 'Paslanmaz çelikler', ['2205', '1.4462', 'UNS S32205'], 3, STAINLESS, [SOURCE.stainless]),
  material('duplex-2507', 'Super Duplex 2507 / 1.4410', 'Paslanmaz çelikler', ['2507', '1.4410', 'UNS S32750'], 3.6, STAINLESS, [SOURCE.stainless]),
  material('ss-15-5ph', '15-5 PH / 1.4545', 'Paslanmaz çelikler', ['15-5 PH', '1.4545', 'X5CrNiCu15-5', 'UNS S15500', 'S15500'], 2.4, 'Çözelti tavlı stok varsayımı. H900 / H1025 / H1150 gibi yaşlandırma koşulları için katsayıyı ayrıca kalibre edin.', ['https://www.bohler-edelstahl.com/en/products/n701ams/']),
  material('ss-17-4ph', '17-4 PH / 1.4542 / AISI 630', 'Paslanmaz çelikler', ['17-4 PH', '1.4542', 'X5CrNiCuNb16-4', 'UNS S17400', 'S17400', 'AISI 630'], 2.3, 'Çözelti tavlı stok varsayımı. Yaşlandırılmış durum ve sertliğe göre katsayıyı artırın.', ['https://www.bohler-edelstahl.com/en/products/n700-2/']),
  material('ss-310s', '310S / 1.4845', 'Paslanmaz çelikler', ['310S', '1.4845'], 2.6, STAINLESS, [SOURCE.stainless]),

  material('al-1050a', 'EN AW-1050A / Al99.5', 'Alüminyum alaşımları', ['EN AW-1050A', '1050A', 'Al99.5'], 0.75, 'Yumuşak / haddelenmiş stok; sıvanma ve talaş tahliyesini değerlendirin.', [SOURCE.aluminium], ALUMINIUM_NOTE),
  material('al-2011', 'AA 2011 / EN AW-2011', AL, ['AA 2011', 'EN AW-2011'], 0.48, 'İşleme çubuğu varsayımı; temperi doğrulayın.', [SOURCE.registry, SOURCE.catalogue], ALUMINIUM_NOTE, ['2011', '2011 Alüminyum']),
  material('al-3003', 'AA 3003 / EN AW-3003', AL, ['AA 3003', 'EN AW-3003'], 0.7, 'Haddelenmiş stok varsayımı; temperi doğrulayın.', [SOURCE.registry, SOURCE.catalogue], ALUMINIUM_NOTE, ['3003', '3003 Alüminyum']),
  material('al-5052', 'AA 5052 / EN AW-5052', AL, ['AA 5052', 'EN AW-5052'], 0.68, 'Haddelenmiş stok varsayımı; temperi doğrulayın.', [SOURCE.registry, SOURCE.catalogue], ALUMINIUM_NOTE, ['5052', '5052 Alüminyum']),
  material('al-6063', 'AA 6063 / EN AW-6063', AL, ['AA 6063', 'EN AW-6063'], 0.6, 'Ekstrüzyon stok varsayımı; temperi doğrulayın.', [SOURCE.registry, SOURCE.catalogue], ALUMINIUM_NOTE, ['6063', '6063 Alüminyum']),
  material('al-2014a', 'EN AW-2014A', 'Alüminyum alaşımları', ['EN AW-2014A', '2014A'], 0.55, 'T351 / T651 benzeri ısıl işlemli stok varsayımı; temperi teyit edin.', [SOURCE.aerospaceAl], ALUMINIUM_NOTE),
  material('al-2017a', 'EN AW-2017A / AlCu4MgSi(A)', 'Alüminyum alaşımları', ['EN AW-2017A', '2017A', 'AlCu4MgSi(A)'], 0.55, 'Isıl işlemli stok varsayımı; gerçek temperi teyit edin.', [SOURCE.aluminium], ALUMINIUM_NOTE),
  material('al-2024', 'AA 2024 / EN AW-2024', 'Alüminyum alaşımları', ['AA 2024', 'EN AW-2024', '2024'], 0.55, 'T351 / T3 benzeri stok varsayımı; temperi teyit edin.', [SOURCE.aerospaceAl], ALUMINIUM_NOTE, ['2024 Alüminyum']),
  material('al-5083', 'EN AW-5083 / AlMg4.5Mn0.7', 'Alüminyum alaşımları', ['EN AW-5083', '5083', 'AlMg4.5Mn0.7'], 0.65, 'O / H111 benzeri stok varsayımı; gerçek temperi teyit edin.', [SOURCE.aluminium], ALUMINIUM_NOTE, ['5083 Alüminyum']),
  material('al-5086', 'EN AW-5086 / AlMg4', 'Alüminyum alaşımları', ['EN AW-5086', '5086', 'AlMg4'], 0.65, 'Haddelenmiş stok varsayımı; temperi teyit edin.', [SOURCE.aluminium], ALUMINIUM_NOTE),
  material('al-5754', 'EN AW-5754 / AlMg3', 'Alüminyum alaşımları', ['EN AW-5754', '5754', 'AlMg3'], 0.68, 'O / H111 benzeri stok varsayımı; gerçek temperi teyit edin.', [SOURCE.aluminium], ALUMINIUM_NOTE),
  material('al-6061', 'EN AW-6061 / AlMg1SiCu', 'Alüminyum alaşımları', ['EN AW-6061', '6061', 'AlMg1SiCu'], 0.55, 'T6 / T651 stok varsayımı; kaynaklı veya yumuşak stok için düzeltin.', [SOURCE.aluminium, SOURCE.aerospaceAl], ALUMINIUM_NOTE, ['6061 Alüminyum']),
  material('al-6082', 'EN AW-6082 / AlSi1MgMn', 'Alüminyum alaşımları', ['EN AW-6082', '6082', 'AlSi1MgMn', '3.2315', 'HE30'], 0.55, 'T6 / T651 stok varsayımı; gerçek temperi teyit edin.', [SOURCE.aluminium, 'https://www.thyssenkrupp-materials.co.uk/aluminium-6082.html'], ALUMINIUM_NOTE, ['6082 Alüminyum']),
  material('al-7020', 'EN AW-7020 / AlZn4.5Mg1', 'Alüminyum alaşımları', ['EN AW-7020', '7020', 'AlZn4.5Mg1'], 0.6, 'Isıl işlemli stok varsayımı; gerçek temperi teyit edin.', [SOURCE.aluminium], ALUMINIUM_NOTE),
  material('al-7050', 'AA 7050 / EN AW-7050', 'Alüminyum alaşımları', ['AA 7050', 'EN AW-7050', '7050'], 0.6, 'T7451 / T7651 stok varsayımı; gerçek temperi teyit edin.', [SOURCE.aerospaceAl], ALUMINIUM_NOTE),
  material('al-7075', 'EN AW-7075 / AlZn5.5MgCu', 'Alüminyum alaşımları', ['EN AW-7075', '7075', 'AlZn5.5MgCu'], 0.58, 'T6 / T651 stok varsayımı; gerçek temperi teyit edin.', [SOURCE.aluminium, SOURCE.aerospaceAl], ALUMINIUM_NOTE, ['7075 Alüminyum']),

  material('cu-etp', 'Cu-ETP / CW004A', 'Bakır, pirinç ve bronz', ['Cu-ETP', 'CW004A', 'C11000'], 1.05, 'Tavlı / yarı sert bakır stok varsayımı; sıvanma ve keskin takım ihtiyacını değerlendirin.', [SOURCE.copper]),
  material('cu-dhp', 'Cu-DHP / CW024A', 'Bakır, pirinç ve bronz', ['Cu-DHP', 'CW024A', 'C12200'], 1.05, 'Tavlı / yarı sert bakır stok varsayımı.', [SOURCE.copper]),
  material('cu-of', 'Cu-OF / CW008A', 'Bakır, pirinç ve bronz', ['Cu-OF', 'CW008A', 'C10200'], 1.1, 'Tavlı / yarı sert oksijensiz bakır stok varsayımı.', [SOURCE.copper]),
  material('brass-cw614n', 'CuZn39Pb3 / CW614N', 'Bakır, pirinç ve bronz', ['CuZn39Pb3', 'CW614N', 'C38500'], 0.45, 'Kurşunlu işleme pirinci çubuk stok varsayımı.', [SOURCE.brass], 'CW614N / CuZn39Pb3 için üretici UNS C38500 çapraz referansı verir. C36000 bu kaydın eş adı değildir; ayrı CuZn36Pb3 / CW603N kaydındadır.'),
  material('brass-cw617n', 'CuZn40Pb2 / CW617N', 'Bakır, pirinç ve bronz', ['CuZn40Pb2', 'CW617N', 'C38000'], 0.5, 'Kurşunlu pirinç stok varsayımı; dövme yüzey payını ayrıca girin.', [SOURCE.brass]),
  material('brass-cw603n', 'CuZn36Pb3 / CW603N', 'Bakır, pirinç ve bronz', ['CuZn36Pb3', 'CW603N', 'C36000'], 0.45, 'Kurşunlu işleme pirinci stok varsayımı.', [SOURCE.brass]),
  material('bronze-cusn6', 'CuSn6 / CW452K', 'Bakır, pirinç ve bronz', ['CuSn6', 'CW452K', 'C51900'], 0.9, 'Kalay bronzu yarı mamul stok varsayımı; soğuk şekillendirme sertliğini teyit edin.', [SOURCE.bronze]),
  material('bronze-cusn8', 'CuSn8 / CW453K', 'Bakır, pirinç ve bronz', ['CuSn8', 'CW453K', 'C52100'], 1, 'Kalay bronzu yarı mamul stok varsayımı; döküm bronz kaliteleriyle birleştirilmez.', [SOURCE.bronze]),

  tiGrade(1, 'R50250', 2.7),
  tiGrade(7, 'R52400', 2.8),
  tiGrade(9, 'R56320', 3.3, ['Ti-3Al-2.5V']),
  tiGrade(12, 'R53400', 3.1),
  tiGrade(19, 'R58640', 3.8),
  tiGrade(23, 'R56407', 3.8, ['Ti-6Al-4V ELI']),
  tiGrade(38, 'R54250', 3.7),
  material('ti-grade2', 'Titanyum Grade 2', 'Titanyum ve nikel alaşımları', ['Titanium Grade 2', 'Ti Grade 2', 'ASTM Grade 2', 'UNS R50400'], 2.8, 'Ticari saf titanyum, tavlı stok varsayımı.', [SOURCE.titanium], 'Grade 2 ticari saf titanyum sınıfıdır. Ürün standardı (levha/çubuk vb.) ayrıca belirtilmelidir.', ['Grade 2 Titanyum', 'Grade 2']),
  material('ti-grade5', 'Titanyum Grade 5 / Ti-6Al-4V', 'Titanyum ve nikel alaşımları', ['Titanium Grade 5', 'Ti Grade 5', 'Ti-6Al-4V', 'Ti6Al4V', 'UNS R56400'], 3.8, 'Tavlı Grade 5 stok varsayımı; yaşlandırılmış stok ve ELI Grade 23 ayrı değerlendirilmelidir.', [SOURCE.titanium], 'Grade 5 / Ti-6Al-4V esas adlandırmadır. Grade 23 ELI daha düşük arayer elementi şartı içerir; otomatik eş ad değildir.', ['Grade 5 Titanyum', 'Grade 5']),
  material('inconel-600', 'INCONEL 600 / UNS N06600', 'Titanyum ve nikel alaşımları', ['INCONEL 600', 'UNS N06600', '2.4816'], 3.8, 'Tavlı stok varsayımı; soğuk pekleşmiş stok için düzeltin.', [SOURCE.nickel]),
  material('inconel-625', 'INCONEL 625 / UNS N06625', 'Titanyum ve nikel alaşımları', ['INCONEL 625', 'UNS N06625', '2.4856'], 4.6, 'Tavlı / çözelti tavlı stok varsayımı.', [SOURCE.nickel]),
  material('inconel-718', 'INCONEL 718 / UNS N07718', 'Titanyum ve nikel alaşımları', ['INCONEL 718', 'UNS N07718', '2.4668'], 5, 'Çözelti tavlı stok varsayımı; yaşlandırılmış yüksek sertlikte stok için artırın.', [SOURCE.nickel]),
  material('incoloy-825', 'INCOLOY 825 / UNS N08825', 'Titanyum ve nikel alaşımları', ['INCOLOY 825', 'UNS N08825', '2.4858'], 3.7, 'Tavlı stok varsayımı.', [SOURCE.nickel]),
  material('monel-400', 'MONEL 400 / UNS N04400', 'Titanyum ve nikel alaşımları', ['MONEL 400', 'UNS N04400', '2.4360'], 3, 'Tavlı stok varsayımı; sert çekilmiş malzemede düzeltin.', [SOURCE.nickel]),

  material('abs', 'ABS / Akrilonitril bütadien stiren', POLY, ['ABS', 'Akrilonitril bütadien stiren'], 0.55, POLYMER, [SOURCE.polyGuide, SOURCE.catalogue]),
  material('pvc', 'PVC / Polivinil klorür', POLY, ['PVC', 'Polivinil klorür'], 0.6, 'Rijit, dolgusuz stok varsayımı; plastikleştiricili PVC için aynı değer kullanılmaz.', [SOURCE.polyGuide, SOURCE.catalogue]),
  material('pe-hd', 'PE-HD / HDPE', POLY, ['PE-HD', 'HDPE', 'PE 300'], 0.6, POLYMER, [SOURCE.pe], 'Yüksek yoğunluklu polietilen. PE-UHMW / PE 1000 ayrı kayıttır.', ['Yüksek yoğunluklu polietilen']),
  material('pp', 'PP / Polipropilen', POLY, ['PP', 'Polipropilen'], 0.6, POLYMER, [SOURCE.polyGuide, SOURCE.catalogue]),
  material('pom-c', 'POM-C / Asetal kopolimer', 'Mühendislik polimerleri', ['POM-C', 'POM C', 'Polyoxymethylene copolymer', 'TECAFORM AH'], 0.45, POLYMER, [SOURCE.pom], 'POM-C kopolimerdir; POM-H homopolimerden ayrı kayıttır. TECAFORM AH üretici ürün ailesidir, her renk ve katkı aynı özellikte değildir.', ['POM', 'Poliasetal', 'Asetal']),
  material('pom-h', 'POM-H / Asetal homopolimer', 'Mühendislik polimerleri', ['POM-H', 'POM H', 'Polyoxymethylene homopolymer', 'TECAFORM AD'], 0.48, POLYMER, [SOURCE.pom], 'POM-H homopolimerdir; POM-C ile otomatik olarak birleştirilmez. Ticari ürün katkıları ayrıca teyit edilir.', ['POM', 'Poliasetal', 'Asetal']),
  material('pa6', 'PA6 / Poliamid 6', 'Mühendislik polimerleri', ['PA6', 'PA 6', 'Nylon 6', 'TECAMID 6'], 0.55, 'Dolgusuz ekstrüde PA6 stok; nem ve iç gerilim ölçü kararlılığını etkiler.', [SOURCE.pa], MATERIAL_ALIAS_NOTE, ['Naylon 6', 'Naylon']),
  material('pa6c', 'PA6C / Döküm poliamid', 'Mühendislik polimerleri', ['PA6C', 'PA 6 C', 'Cast nylon 6', 'TECAST T'], 0.55, 'Dolgusuz döküm PA6 stok; nem ve iç gerilim payını değerlendirin.', [SOURCE.pa]),
  material('pa66', 'PA66 / Poliamid 66', 'Mühendislik polimerleri', ['PA66', 'PA 66', 'Nylon 66', 'TECAMID 66'], 0.6, POLYMER, [SOURCE.pa]),
  material('pa12', 'PA12 / Poliamid 12', 'Mühendislik polimerleri', ['PA12', 'PA 12', 'Nylon 12', 'TECAMID 12'], 0.6, POLYMER, [SOURCE.pa]),
  material('pe-uhmw', 'PE-UHMW / PE 1000', 'Mühendislik polimerleri', ['PE-UHMW', 'UHMWPE', 'PE 1000', 'TECAFINE PE 1000'], 0.65, 'Dolgusuz ultra yüksek molekül ağırlıklı PE stok; esneme ve çapak kontrolü için düzeltin.', [SOURCE.pe]),
  material('pet', 'PET / Polyester', 'Mühendislik polimerleri', ['PET', 'Polyethylene terephthalate', 'TECAPET'], 0.55, POLYMER, [SOURCE.pet]),
  material('peek', 'PEEK', 'Mühendislik polimerleri', ['PEEK', 'Polyetheretherketone', 'TECAPEEK'], 0.85, POLYMER, [SOURCE.peek]),
  material('ptfe', 'PTFE', 'Mühendislik polimerleri', ['PTFE', 'Polytetrafluoroethylene', 'TECAFLON PTFE', 'Politetrafloroetilen'], 0.65, 'Dolgusuz PTFE stok; esneme, bağlama ve ölçü kontrolü için ek pay gerekebilir.', [SOURCE.ptfe, SOURCE.catalogue], 'Teflon ticari adı PTFE için de kullanılır; tek başına ürün tipini veya katkıyı belirtmez.', ['Teflon']),
  material('pps', 'PPS', 'Mühendislik polimerleri', ['PPS', 'Polyphenylene sulfide', 'TECATRON'], 0.8, POLYMER, [SOURCE.pps]),
  material('pei', 'PEI', 'Mühendislik polimerleri', ['PEI', 'Polyetherimide', 'TECAPEI'], 0.8, POLYMER, [SOURCE.pei]),
  material('pc', 'PC / Polikarbonat', 'Mühendislik polimerleri', ['PC', 'Polycarbonate', 'Polikarbonat', 'TECANAT'], 0.7, POLYMER, [SOURCE.pc]),
  material('pvdf', 'PVDF', 'Mühendislik polimerleri', ['PVDF', 'Polyvinylidene fluoride', 'TECAFLON PVDF'], 0.7, POLYMER, [SOURCE.pvdf]),
];

/** Informational references are searchable in the library but never selectable for costing or OCR. */
export const MATERIAL_REFERENCE_NOTICES = [
  { name: 'AA 7070 / 7070 Alüminyum', group: AL, terms: ['7070'], note: 'Tarihî alaşım kodu. Aluminum Association kaydında pasif; 7075 veya 7050 karşılığı değildir. Teklif hesabına eklenmedi.', source: SOURCE.registry },
  { name: 'Titanyum Grade 48', group: TI, terms: ['Grade 48', '48'], note: 'Kaynak listede geçiyor ancak kontrol edilen ASTM titanyum standartlarında doğrulanamadı. Standart veya üretici sertifikası gelene kadar teklif hesabına eklenmedi.', source: SOURCE.astmTiSheet },
];

export const MATERIAL_GROUPS = [...new Set(MATERIALS.map((entry) => entry.group))];

/** Exact stable ID lookup. Unknown input must never silently become ST37. */
export function materialById(id: string): Material | undefined {
  return MATERIALS.find((entry) => entry.id === id);
}

function normalize(value: string): string {
  return value.toLocaleLowerCase('tr-TR').replace(/ı/g, 'i')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

/** Literal normalized search; no fuzzy grade substitution or guessed equivalence. */
export function searchMaterials(query: string): Material[] {
  if (!query.trim()) return [...MATERIALS];
  const needle = normalize(query);
  if (!needle) return [];
  return MATERIALS.map((entry, index) => {
    const names = [entry.id, entry.name, ...entry.aliases].map(normalize);
    const related = (entry.searchNames ?? []).map(normalize);
    const rank = names.includes(needle) ? 2 : related.includes(needle) ? 1 : 0;
    const matches = rank > 0 || [...names, ...related, normalize(entry.group)].some((name) => name.includes(needle));
    return { entry, index, rank, matches };
  }).filter((result) => result.matches)
    .sort((a, b) => b.rank - a.rank || a.index - b.index)
    .map((result) => result.entry);
}

export function searchMaterialReferences(query: string) {
  const needle = normalize(query);
  return query.trim() && !needle ? [] : MATERIAL_REFERENCE_NOTICES.filter(entry =>
    !needle || [entry.name, ...entry.terms].some(name => normalize(name).includes(needle)));
}
