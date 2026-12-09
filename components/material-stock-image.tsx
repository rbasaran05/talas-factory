import {STOCK_IMAGE_CELLS,stockImageFamily} from '../lib/material-stock-image';
export default function MaterialStockImage({materialId,compact=false}:{materialId:string;compact?:boolean}){
 const family=stockImageFamily(materialId),cell=family?STOCK_IMAGE_CELLS[family]:null;
 return <figure className={`material-stock-figure${compact?' compact':''}${cell?'':' neutral'}`}>
  {cell?<div className="material-stock-photo" role="img" aria-label={`${cell.label} ailesini temsil eden yapay zekâ stok görseli; kalite veya teslim durumu belirlenemez.`} style={{backgroundPosition:cell.position}}/>:<div className="material-stock-unavailable"><span>GÖRSEL ARŞİVİ</span><strong>Bu aileye özel görsel hazırlanıyor</strong></div>}
  {!compact&&<figcaption>{cell?`${cell.label} · Temsili yapay zekâ stok görseli`:'Bu kalite için temsili stok görseli yok.'}<small>Görünümden malzeme kalitesi, bileşim veya teslim durumu belirlenemez.</small></figcaption>}
 </figure>;
}
