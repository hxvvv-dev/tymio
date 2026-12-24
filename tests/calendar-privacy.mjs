import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';

const drizzle = new URL('../drizzle/',import.meta.url);
const migrations = readdirSync(drizzle).filter(name=>name.endsWith('.sql')).sort();
const fix = migrations.find(name=>name.endsWith('_protect_calendar_privacy.sql'));
assert.ok(fix);

test('calendar privacy migration removes legacy access and limits move notifications to visible data',()=>{
 const db = new DatabaseSync(':memory:');
 try {
  db.exec('PRAGMA foreign_keys=ON');
  for(const name of migrations.slice(0,migrations.indexOf(fix)))db.exec(readFileSync(new URL(name,drizzle),'utf8'));
  db.exec(`
   INSERT INTO profiles(id,name) VALUES ('owner','Parent'),('old-reader','Ancien lecteur'),('new-reader','Nouveau lecteur');
   INSERT INTO calendars(id,owner,name,color,shared)
   VALUES ('personal-owner','owner','Personnel','#000000',0),('old','owner','Ancien groupe','#000000',1),('new','owner','Nouveau groupe','#000000',1);
   INSERT INTO members VALUES ('personal-owner','owner','owner'),('personal-owner','old-reader','reader'),
    ('old','owner','owner'),('old','old-reader','reader'),('new','owner','owner'),('new','new-reader','reader');
   INSERT INTO invitations(token,calendar_id,role,expires_at)
   VALUES ('legacy-private','personal-owner','reader','2099-01-01'),('valid-group','old','reader','2099-01-01');
   INSERT INTO items(id,calendar_id,data,version,updated_at,updated_by)
   VALUES ('event','old',json_object('title','Visible dans le groupe','start','2030-01-01T12:00:00Z'),1,'2030-01-01','owner');
   UPDATE items SET calendar_id='personal-owner',
    data=json_object('title','Ancien titre privé','start','2030-01-01T17:00:00Z') WHERE id='event';
  `);
  const notices=(user,calendar,kind='changed')=>db.prepare(
   'SELECT title,body FROM inbox_notifications WHERE user_id=? AND calendar_id=? AND kind=?'
  ).all(user,calendar,kind).map(row=>[row.title,row.body]);
  assert.match(notices('old-reader','old')[0][0],/Ancien titre privé/);

  db.exec(readFileSync(new URL(fix,drizzle),'utf8'));

  assert.equal(db.prepare("SELECT count(*) n FROM members WHERE calendar_id='personal-owner' AND user_id='old-reader'").get().n,0);
  assert.equal(db.prepare("SELECT count(*) n FROM members WHERE calendar_id='personal-owner' AND user_id='owner'").get().n,1);
  assert.equal(db.prepare("SELECT count(*) n FROM invitations WHERE token='legacy-private'").get().n,0);
  assert.equal(db.prepare("SELECT count(*) n FROM invitations WHERE token='valid-group'").get().n,1);
  assert.deepEqual(notices('old-reader','old'),[['Événement modifié','Une modification a été enregistrée dans ce groupe.']]);
  assert.equal(notices('old-reader','old','created').length,1);
  assert.throws(()=>db.exec("INSERT INTO members VALUES ('personal-owner','new-reader','reader')"),/Calendrier privé/);
  assert.throws(()=>db.exec("UPDATE members SET calendar_id='personal-owner' WHERE calendar_id='old' AND user_id='old-reader'"),/Calendrier privé/);
  assert.throws(()=>db.exec("INSERT INTO invitations(token,calendar_id,role,expires_at) VALUES ('bad','personal-owner','reader','2099-01-01')"),/Calendrier privé/);
  assert.throws(()=>db.exec("UPDATE invitations SET calendar_id='personal-owner' WHERE token='valid-group'"),/Calendrier privé/);

  const move=db.prepare("UPDATE items SET calendar_id=?, data=json_object('title',?,'start',?) WHERE id='event'");
  move.run('old','Titre dans le groupe','2031-01-01T11:00:00Z');
  move.run('personal-owner','Nouveau titre privé','2031-01-01T16:00:00Z');
  assert.ok(notices('old-reader','old').some(([title,body])=>title==='Événement retiré : Titre dans le groupe'&&body.endsWith('2031-01-01T11:00:00Z')));
  assert.ok(notices('old-reader','old').flat().every(text=>!text.includes('Nouveau titre privé')&&!text.includes('T16:00:00Z')));

  move.run('old','Titre groupe de départ','2032-01-01T15:00:00Z');
  move.run('new','Titre groupe d’arrivée','2032-01-01T18:00:00Z');
  assert.ok(notices('old-reader','old').some(([title,body])=>title==='Événement retiré : Titre groupe de départ'&&body.endsWith('2032-01-01T15:00:00Z')));
  assert.ok(notices('old-reader','old').flat().every(text=>!text.includes('Titre groupe d’arrivée')));
  assert.deepEqual(notices('new-reader','new'),[['Événement modifié : Titre groupe d’arrivée','Parent · Groupe Nouveau groupe · 2032-01-01T18:00:00Z']]);
 } finally {
  db.close();
 }
});
