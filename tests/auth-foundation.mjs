import assert from 'node:assert/strict';
const base=process.env.TEMPO_TEST_URL||'http://127.0.0.1:5173';
const config=await fetch(base+'/api/auth');assert.equal(config.status,200);assert.equal(config.headers.get('cache-control'),'no-store');const data=await config.json();assert.equal(data.ready,false,'Exécuter ces tests uniquement sur le pilote non configuré');assert.equal(data.google,false);assert.equal(data.apple,false);assert.ok(!('key' in data));
const rejected=await fetch(base+'/api/auth',{method:'POST',headers:{origin:'https://untrusted.example','content-type':'application/json'},body:JSON.stringify({action:'logout'})});assert.equal(rejected.status,403);
const disabled=await fetch(base+'/api/auth',{method:'POST',headers:{origin:base,'content-type':'application/json'},body:JSON.stringify({action:'logout'})});assert.equal(disabled.status,503);
const invalid=await fetch(base+'/api/auth',{method:'POST',headers:{origin:base,'content-type':'application/json'},body:JSON.stringify({action:'signup',email:'invalid',password:'short'})});assert.equal(invalid.status,400);
const redirect=await fetch(base+'/auth/callback?next=https://untrusted.example',{redirect:'manual'});assert.ok([302,307].includes(redirect.status));assert.equal(new URL(redirect.headers.get('location')).origin,base);
console.log('Auth : configuration publique minimale, origine refusée, activation requise, données invalides refusées, redirection externe refusée.');

const account=await fetch(base+'/api/account');assert.equal(account.status,503);assert.equal(account.headers.get('cache-control'),'private, no-store');assert.ok(account.headers.get('vary').split(',').map(v=>v.trim()).includes('Cookie'));assert.ok(!('account' in await account.json()));
