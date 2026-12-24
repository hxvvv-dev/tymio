CREATE TABLE `inbox_notifications` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`kind` text NOT NULL,
	`title` text NOT NULL,
	`body` text NOT NULL,
	`calendar_id` text,
	`item_id` text,
	`invitation_token` text,
	`read_at` text,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `inbox_user_date` ON `inbox_notifications` (`user_id`,`created_at`);--> statement-breakpoint
ALTER TABLE `calendars` ADD `kind` text DEFAULT 'personal' NOT NULL;--> statement-breakpoint
ALTER TABLE `invitations` ADD `revoked` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `invitations` ADD `target_user_id` text;--> statement-breakpoint
ALTER TABLE `items` ADD `updated_by` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `profiles` ADD `email` text;
--> statement-breakpoint
UPDATE calendars SET kind='group' WHERE shared=1;
--> statement-breakpoint
UPDATE members SET role='reader' WHERE role!='owner' AND calendar_id IN (SELECT id FROM calendars WHERE shared=1);
--> statement-breakpoint
UPDATE invitations SET role='reader';
--> statement-breakpoint
CREATE TRIGGER items_notify_created AFTER INSERT ON items
BEGIN
 INSERT INTO inbox_notifications(id,user_id,kind,title,body,calendar_id,item_id,created_at)
 SELECT lower(hex(randomblob(16))),m.user_id,'created','Nouvel événement : '||COALESCE(json_extract(NEW.data,'$.title'),'Événement'),
 COALESCE((SELECT name FROM profiles WHERE id=NEW.updated_by),'Le leader')||' · Groupe '||c.name||' · '||COALESCE(json_extract(NEW.data,'$.start'),'Sans horaire'),c.id,NEW.id,strftime('%Y-%m-%dT%H:%M:%fZ','now')
 FROM members m JOIN calendars c ON c.id=m.calendar_id WHERE m.calendar_id=NEW.calendar_id AND c.shared=1 AND m.user_id!=NEW.updated_by AND (COALESCE(json_array_length(NEW.data,'$.assigneeIds'),0)=0 OR m.user_id IN (SELECT value FROM json_each(NEW.data,'$.assigneeIds')));
END;
--> statement-breakpoint
CREATE TRIGGER items_notify_changed AFTER UPDATE OF data,calendar_id ON items
BEGIN
 INSERT INTO inbox_notifications(id,user_id,kind,title,body,calendar_id,item_id,created_at)
 SELECT lower(hex(randomblob(16))),m.user_id,'changed','Événement modifié : '||COALESCE(json_extract(NEW.data,'$.title'),'Événement'),
 COALESCE((SELECT name FROM profiles WHERE id=NEW.updated_by),'Le leader')||' · Groupe '||c.name||' · '||COALESCE(json_extract(NEW.data,'$.start'),'Sans horaire'),c.id,NEW.id,strftime('%Y-%m-%dT%H:%M:%fZ','now')
 FROM members m JOIN calendars c ON c.id=m.calendar_id WHERE (m.calendar_id=NEW.calendar_id OR m.calendar_id=OLD.calendar_id) AND c.shared=1 AND m.user_id!=NEW.updated_by AND ((m.calendar_id=NEW.calendar_id AND (COALESCE(json_array_length(NEW.data,'$.assigneeIds'),0)=0 OR m.user_id IN (SELECT value FROM json_each(NEW.data,'$.assigneeIds')))) OR (m.calendar_id=OLD.calendar_id AND (COALESCE(json_array_length(OLD.data,'$.assigneeIds'),0)=0 OR m.user_id IN (SELECT value FROM json_each(OLD.data,'$.assigneeIds')))));
END;
--> statement-breakpoint
CREATE TRIGGER items_notify_deleted AFTER DELETE ON items
BEGIN
 INSERT INTO inbox_notifications(id,user_id,kind,title,body,calendar_id,item_id,created_at)
 SELECT lower(hex(randomblob(16))),m.user_id,'deleted','Événement supprimé : '||COALESCE(json_extract(OLD.data,'$.title'),'Événement'),
 COALESCE((SELECT name FROM profiles WHERE id=OLD.updated_by),'Le leader')||' · Groupe '||c.name||' · '||COALESCE(json_extract(OLD.data,'$.start'),'Sans horaire'),c.id,OLD.id,strftime('%Y-%m-%dT%H:%M:%fZ','now')
 FROM members m JOIN calendars c ON c.id=m.calendar_id WHERE m.calendar_id=OLD.calendar_id AND c.shared=1 AND m.user_id!=OLD.updated_by AND (COALESCE(json_array_length(OLD.data,'$.assigneeIds'),0)=0 OR m.user_id IN (SELECT value FROM json_each(OLD.data,'$.assigneeIds')));
END;
