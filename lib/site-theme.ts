export const SITE_THEME_KEY='talas-site-theme-v1';
export const LEGACY_THEME_KEY='talas-sidebar-theme';
export const SYSTEM_DARK_QUERY='(prefers-color-scheme: dark)';
export type SiteTheme='light'|'dark';
function themeValue(value:unknown):SiteTheme|null{return value==='light'||value==='dark'?value:null;}
export function resolveSiteTheme(saved:unknown,legacy:unknown,dark:boolean):SiteTheme{
 return themeValue(saved)??themeValue(legacy)??(dark?'dark':'light');
}
/** Fixed script in document head, before app hydration, preventing a flash of the wrong palette. */
export const SITE_THEME_BOOTSTRAP=`(()=>{let s,l;try{s=localStorage.getItem(${JSON.stringify(SITE_THEME_KEY)});l=localStorage.getItem(${JSON.stringify(LEGACY_THEME_KEY)})}catch{};document.documentElement.dataset.siteTheme=(s==='dark'||s==='light')?s:(l==='dark'||l==='light')?l:(window.matchMedia(${JSON.stringify(SYSTEM_DARK_QUERY)}).matches?'dark':'light')})()`;
