ALTER TABLE workshop_auth_policy ADD COLUMN policy_version integer DEFAULT 1 NOT NULL;
--> statement-breakpoint
CREATE TABLE workshop_orientation (
  owner text NOT NULL,
  member_id text NOT NULL,
  revision integer NOT NULL,
  data text NOT NULL,
  PRIMARY KEY (owner, member_id)
);
