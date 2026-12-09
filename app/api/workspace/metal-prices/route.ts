import {context,json,failure} from '../../../../lib/crm-server';
import {fetchMetalRates} from '../../../../lib/metal-price-feed';
export const dynamic='force-dynamic';
export async function GET(request:Request){try{await context(request);try{return json({rates:await fetchMetalRates(),warning:null});}catch{return json({rates:[],warning:'Canlı fiyat kaynağı doğrulanamadı. Tarihli kayıtlı referanslar gösteriliyor; tedarikçi fiyatıyla teyit edin.'});}}catch(e){return failure(e);}}
