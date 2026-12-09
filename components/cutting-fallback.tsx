import {useId} from 'react';
import {isHorizontal, isLathe, isSideMilling, isUndercut} from '../lib/cutting-motion';

export function CuttingFallback({id, name}: {id: string; name: string}) {
  const uid = useId();
  const lathe = isLathe(id);
  return <svg className="cutting-fallback" viewBox="0 0 640 350" role="img" aria-label={`Sabit izometrik görünüm · ${name}`}>
    <defs>
      <linearGradient id={`${uid}-steel`} x2="0" y2="1">
        <stop stopColor="#75899b"/><stop offset=".26" stopColor="#ccd8e1"/><stop offset=".55" stopColor="#697d91"/><stop offset="1" stopColor="#35475a"/>
      </linearGradient>
      <linearGradient id={`${uid}-plate`} x2="0.6" y2="1">
        <stop stopColor="#8b9dad"/><stop offset="1" stopColor="#446078"/>
      </linearGradient>
    </defs>
    <path d="M89 273 413 310 563 229 239 195Z" fill="#0c1119"/>
    <g stroke="#3b4e61" strokeLinejoin="round" strokeWidth="1.3">
      <path d="M96 252 408 286 547 214 236 179Z" fill="#324355"/>
      <path d="M96 252v16l312 36v-18Z" fill="#1c2836"/>
      <path d="M408 286v18l139-73v-17Z" fill="#223040"/>
      {lathe ? <>
        <path d="M125 225V134l62-33 105 12v89l-61 33Z" fill="#2c3d50"/>
        <path d="M125 134l105 13 62-34-105-12Z" fill="#566a7d"/>
        <ellipse cx="239" cy="169" rx="30" ry="50" fill={`url(#${uid}-steel)`}/>
        <path d="M250 144l208 22v55l-208-23c-18-5-18-43 0-54Z" fill={`url(#${uid}-steel)`}/>
        <ellipse cx="458" cy="193" rx="12" ry="27" fill="#9aadb9"/>
        {id === 'part' && <path d="M344 154q-14 10-13 31t13 23l15 2q-16-12-13-36t12-18Z" fill="#2e4254"/>}
        {id === 'thread' && <path d={Array.from({length: 8}, (_, i) => `M${337 + i * 14} ${153 + i * 1.5}q-17 22-4 55`).join(' ')} fill="none" stroke="#4c657b" strokeWidth="3"/>}
        <path d="M362 184l18 6-3 18-18-4-18 19-17-10Z" fill="#bfab78"/>
        <path d="M317 211l26 12-48 34-29-10Z" fill="#465c73"/>
      </> : <>
        <path d="M134 211 399 242 494 190 231 158Z" fill={`url(#${uid}-plate)`}/>
        <path d="M134 211v31l265 30v-30Z" fill={`url(#${uid}-steel)`}/>
        <path d="M399 242v30l95-52v-30Z" fill="#4b6075"/>
        <path d="M122 228l283 31 20-11-282-32Z" fill="#304359"/>
        {isSideMilling(id) ? <><path d="M161 206l260 29-23 13-263-30Z" fill="#536b82"/><path d="M161 206l260 29v8l-260-29Z" fill="#a9bfd2"/></> : isUndercut(id) || id === 'endmill' || id === 'ball' ? <path d="M168 195l255 29 19-10-255-29Z" fill="#304257"/> : id === 'drill' ? <ellipse cx="335" cy="203" rx="20" ry="10" fill="#263849"/> : <path d="M155 198l261 29 62-34-260-31Z" fill="#a1b0bc" opacity=".46"/>}
        {isHorizontal(id) ? <g transform="rotate(-27 325 143)">
          <rect x="252" y="125" width="155" height="27" rx="9" fill={`url(#${uid}-steel)`}/>
          <rect x="275" y="112" width="110" height="53" rx="10" fill={`url(#${uid}-steel)`}/>
          <path d="M282 156l20-41m-2 46 20-47m-2 48 20-48m-1 48 20-48m-1 48 20-47" strokeWidth="3"/>
        </g> : <g transform={isSideMilling(id)?'translate(8 32)':undefined}>
          <path d="M308 53h54v49l-10 23h-34l-10-23Z" fill={`url(#${uid}-steel)`}/>
          <ellipse cx="335" cy="53" rx="27" ry="8" fill="#889cac"/>
          {id === 'face' || id === 'shell' ? <>
            <path d="M326 122h18v36h-18Z" fill={`url(#${uid}-steel)`}/>
            <path d={id === 'face' ? 'M284 153h102v22q-51 21-102 0Z' : 'M299 152h72v26q-35 17-72 0Z'} fill={`url(#${uid}-steel)`}/>
            <path d="M321 174h9v12h-9Zm24-1h9v12h-9Z" fill="#bcaa76"/>
          </> : isUndercut(id) ? <>
            <path d="M327 123h16v57h-16Z" fill={`url(#${uid}-steel)`}/>
            <path d={id === 'tslot' ? 'M311 175h48v15q-24 12-48 0Z' : 'M323 170h24l12 26q-24 10-48 0Z'} fill={`url(#${uid}-steel)`}/>
          </> : <>
            <path d={`M322 122h26v67${id === 'ball' ? 'q-13 20-26 0' : id === 'drill' ? 'l-13 14-13-14' : 'h-26'}Z`} fill={`url(#${uid}-steel)`}/>
            <path d="M322 143l26-14m-26 31 26-14m-26 31 26-14m-26 29 26-12" strokeWidth="3"/>
          </>}
        </g>}
      </>}
    </g>
  </svg>;
}
