CREATE TABLE workshop_auth_policy (owner text PRIMARY KEY NOT NULL, login_required integer NOT NULL DEFAULT 0 CHECK(login_required IN (0,1)), updated_at integer NOT NULL);
