"use client";
import {translateBrowser} from '@/lib/i18n';
import {Select,SelectContent,SelectGroup,SelectItem,SelectLabel,SelectTrigger,SelectValue} from '@/components/ui/select';
export function Pick({value,onChange,options,label,disabled=false}:{value:string;onChange:(v:string)=>void;options:{value:string;label:string;color?:string}[];label:string;disabled?:boolean}){
 return <Select value={value} onValueChange={onChange} disabled={disabled}>
  <SelectTrigger aria-label={label} className="pick"><SelectValue placeholder={label}/></SelectTrigger>
  <SelectContent className="pick-menu"><SelectGroup><SelectLabel>{label}</SelectLabel>{options.map(o=><SelectItem value={o.value} textValue={o.label} key={o.value}>
   {o.color&&<span className="pick-color" style={{backgroundColor:o.color}} aria-hidden="true"/>}<span className="pick-label">{o.label}</span>
  </SelectItem>)}</SelectGroup></SelectContent>
 </Select>;
}
export async function api(path:string,body?:unknown,method='POST'):Promise<any>{const r=await fetch('/api/'+path,{method:body===undefined?'GET':method,headers:body===undefined?undefined:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});const d:any=await r.json();if(!r.ok){if(r.status===402)window.dispatchEvent(new Event('tymio:subscription-required'));throw Object.assign(new Error(translateBrowser(d.error||'Une erreur est survenue.')),{status:r.status});}return d;}
