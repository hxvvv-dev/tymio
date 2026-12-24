// Only known local destinations can survive a sign-in or e-mail confirmation.
export function authReturnPath(value?:string|null){
 if(value==='/connexion?mode=password')return value;
 const match=/^\/entreprise\?seats=(\d{1,4})&interval=(month|year)$/.exec(value||'');
 if(match){const seats=Number(match[1]);if(seats>=2&&seats<=1000)return `/entreprise?seats=${seats}&interval=${match[2]}`;}
 return '/';
}
