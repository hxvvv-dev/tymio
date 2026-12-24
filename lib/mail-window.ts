/** Validated UTC boundaries for the first scan; the upper bound is exclusive. */
export function mailScanWindow(input:{months:unknown;since?:unknown;until?:unknown},now=new Date()){
 const end=new Date(now);let start=new Date(now);
 if(input.months==='custom'){
  const date=(value:unknown)=>{if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))throw new Error('Choisissez deux dates valides.');const d=new Date(value+'T00:00:00Z');if(Number.isNaN(d.getTime())||d.toISOString().slice(0,10)!==value)throw new Error('Cette date n’existe pas.');return d;};
  start=date(input.since);const until=date(input.until);until.setUTCDate(until.getUTCDate()+1);end.setTime(Math.min(until.getTime(),now.getTime()));
 }else{
  if(![0,3,6,12,24].includes(input.months as number))throw new Error('Choisissez une période proposée.');
  if(input.months===0)start=new Date('1980-01-01T00:00:00Z');else{const day=start.getUTCDate();start.setUTCDate(1);start.setUTCMonth(start.getUTCMonth()-Number(input.months));start.setUTCDate(Math.min(day,new Date(Date.UTC(start.getUTCFullYear(),start.getUTCMonth()+1,0)).getUTCDate()));}
 }
 if(start.getTime()>=end.getTime()||start.getUTCFullYear()<1980)throw new Error('La date de début doit précéder la fin, à partir de 1980.');
 return {since:start.toISOString(),until:end.toISOString()};
}
