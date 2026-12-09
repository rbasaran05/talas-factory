import type {BrandLogo} from '../lib/branding';
export default function CompanyLogo({logo,name='',className=''}:{logo?:BrandLogo;name?:string;className?:string}){return logo?<img className={`company-logo ${className}`} src={logo.data} width={logo.width} height={logo.height} alt={name?`${name} logosu`:'Firma logosu'}/>:null;}
