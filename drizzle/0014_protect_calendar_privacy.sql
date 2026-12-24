DELETE FROM inbox_notifications
WHERE calendar_id IN (SELECT id FROM calendars WHERE shared=0);
--> statement-breakpoint
DELETE FROM invitations
WHERE calendar_id IN (SELECT id FROM calendars WHERE shared=0);
--> statement-breakpoint
DELETE FROM members
WHERE EXISTS (
 SELECT 1 FROM calendars c
 WHERE c.id=members.calendar_id AND c.shared=0 AND c.owner<>members.user_id
);
--> statement-breakpoint
-- Previous change notifications did not record which snapshot the recipient could see.
UPDATE inbox_notifications
SET title='Événement modifié', body='Une modification a été enregistrée dans ce groupe.'
WHERE kind='changed' AND calendar_id IS NOT NULL;
--> statement-breakpoint
CREATE TRIGGER members_reject_private_calendar_insert BEFORE INSERT ON members
WHEN EXISTS (
 SELECT 1 FROM calendars c WHERE c.id=NEW.calendar_id AND c.shared=0 AND c.owner<>NEW.user_id
)
BEGIN
 SELECT RAISE(ABORT,'Calendrier privé');
END;
--> statement-breakpoint
CREATE TRIGGER members_reject_private_calendar_update BEFORE UPDATE OF calendar_id,user_id ON members
WHEN EXISTS (
 SELECT 1 FROM calendars c WHERE c.id=NEW.calendar_id AND c.shared=0 AND c.owner<>NEW.user_id
)
BEGIN
 SELECT RAISE(ABORT,'Calendrier privé');
END;
--> statement-breakpoint
CREATE TRIGGER invitations_reject_private_calendar_insert BEFORE INSERT ON invitations
WHEN EXISTS (SELECT 1 FROM calendars c WHERE c.id=NEW.calendar_id AND c.shared=0)
BEGIN
 SELECT RAISE(ABORT,'Calendrier privé');
END;
--> statement-breakpoint
CREATE TRIGGER invitations_reject_private_calendar_update BEFORE UPDATE OF calendar_id ON invitations
WHEN EXISTS (SELECT 1 FROM calendars c WHERE c.id=NEW.calendar_id AND c.shared=0)
BEGIN
 SELECT RAISE(ABORT,'Calendrier privé');
END;
--> statement-breakpoint
DROP TRIGGER items_notify_changed;
--> statement-breakpoint
CREATE TRIGGER items_notify_changed AFTER UPDATE OF data,calendar_id ON items
BEGIN
 INSERT INTO inbox_notifications(id,user_id,kind,title,body,calendar_id,item_id,created_at)
 SELECT lower(hex(randomblob(16))),m.user_id,'changed',
 CASE WHEN c.id=NEW.calendar_id THEN 'Événement modifié : '||COALESCE(json_extract(NEW.data,'$.title'),'Événement')
      ELSE 'Événement retiré : '||COALESCE(json_extract(OLD.data,'$.title'),'Événement') END,
 COALESCE((SELECT name FROM profiles WHERE id=NEW.updated_by),'Le leader')||' · Groupe '||c.name||' · '||
 COALESCE(CASE WHEN c.id=NEW.calendar_id THEN json_extract(NEW.data,'$.start')
               ELSE json_extract(OLD.data,'$.start') END,'Sans horaire'),
 c.id,NEW.id,strftime('%Y-%m-%dT%H:%M:%fZ','now')
 FROM members m JOIN calendars c ON c.id=m.calendar_id
 WHERE c.shared=1 AND m.user_id!=NEW.updated_by
 AND ((m.calendar_id=NEW.calendar_id AND (COALESCE(json_array_length(NEW.data,'$.assigneeIds'),0)=0 OR m.user_id IN (SELECT value FROM json_each(NEW.data,'$.assigneeIds'))))
   OR (m.calendar_id=OLD.calendar_id AND (COALESCE(json_array_length(OLD.data,'$.assigneeIds'),0)=0 OR m.user_id IN (SELECT value FROM json_each(OLD.data,'$.assigneeIds')))));
END;
