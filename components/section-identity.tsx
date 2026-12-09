import {Anvil,Bell,CalendarDays,ChartNoAxesCombined,ClipboardCheck,Factory,FileStack,Layers3,LibraryBig,Settings2,Wallet} from 'lucide-react';
export const SECTION_ICONS:Record<string,typeof FileStack>={dashboard:Bell,sales:FileStack,manufacturing:Factory,forming:Anvil,planning:CalendarDays,quality:ClipboardCheck,reports:ChartNoAxesCombined,finance:Wallet,knowledge:LibraryBig,management:Settings2};
const sectionDetail:Record<string,string>={
 dashboard:'Özet ve günlük işler',sales:'Müşteri, teklif ve sipariş',manufacturing:'Tezgâh ve iş emri',forming:'Sac kesim ve büküm',planning:'Sıra, kapasite ve hazırlık',
 quality:'Kontrol ve uygunluk',reports:'İş yükü ve sonuçlar',finance:'Fatura, tahsilat ve kasa',knowledge:'Parça, malzeme ve takım',management:'Ayarlar, yetkiler ve kayıtlar'
};
export function SectionIdentity({section,label,title,mode}:{section:string;label:string;title:string;mode:string}){
 const Icon=SECTION_ICONS[section]??Layers3;
 return <div className="section-identity no-print" data-section={section}>
  <div className="section-emblem"><Icon size={26} aria-hidden="true"/></div>
  <div className="section-labels"><span>{label}</span><strong>{title}</strong><small>{sectionDetail[section]}</small></div>
  <span className="section-mode">{mode}</span>
  <div className="section-blueprint" aria-hidden="true"><i/><i/><i/></div>
 </div>;
}
