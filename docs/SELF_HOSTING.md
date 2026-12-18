# Self-hosting DB Studio

The supported default deployment is one Bun application container backed by an embedded local
libSQL database. A one-shot container applies the committed Drizzle migrations before the
application starts. No database port or unauthenticated libSQL server is exposed.

## PostgreSQL browsing and Entra sign-in

The default `AUTH_MODE=anonymous` is for diagrams only. Leave `POSTGRES_HOST` unset to keep
the browser off. `DATABASE_URL` always points at the diagram store, never PostgreSQL. The live
map is separate from saved diagrams. Dragging a table only moves it in the current browser view.
**New group** saves group names, colors and table IDs in browser storage, scoped to the
connection, schema and signed-in user. These preferences stay on the device after sign-out;
clearing site data removes them. They never change PostgreSQL.

Set `BROWSER_ONLY=true` on the application container for a stateless PostgreSQL browser.
Run the image directly without the Compose migration service, storage mount, `DATABASE_URL`
or `DATABASE_AUTH_TOKEN`. The root redirects to `/browse`. The diagram editor and API return
404, even for signed-in users. Existing diagrams are untouched. In this mode `/api/health`
returns `200 {"status":"ok"}` when the HTTP handler runs. It does not validate settings,
sign-in or database connectivity. Verify access separately with a signed-in read of `/browse`.

For local development only, use `bun run dev` on loopback, with `AUTH_MODE=local`,
`POSTGRES_AUTH_MODE=password`, `POSTGRES_HOST=127.0.0.1` or a local Unix socket directory,
`POSTGRES_DATABASE`, `POSTGRES_SCHEMA`, `POSTGRES_USER` and, when required, `POSTGRES_PASSWORD`.
The port defaults to 5432. Do not proxy or publish this development server. Local connections
do not use TLS. Production builds reject local mode.

For multiple schemas, leave `POSTGRES_SCHEMA` unset and set `POSTGRES_SCHEMAS=shop,reports`
to an ordered, comma-separated list of exact application schema names. Setting both variables,
listing a system schema or including an empty entry disables browsing. With the original
`POSTGRES_SCHEMA` setting, the browser stays on one schema.

The picker shows approved schemas where the reader has `USAGE`, in configured order. The first
is the default. Switching schemas opens a fresh map. Each map and row request also requires
`SELECT` on the table, view or materialized view. The picker cannot grant privileges or separate
users: everyone signed in sees the same permitted data. Relationships stay within one map.

For a hosted browser:

1. Register a single-tenant Microsoft Entra web application. Set `ORIGIN` to its exact public
   HTTPS origin without a trailing slash and register `<ORIGIN>/auth/callback` as the redirect URI.
   Require HTTPS all the way to trusted ingress. Keep the application port private.
2. Set `AUTH_MODE=entra`, `ENTRA_TENANT_ID`, `ENTRA_CLIENT_ID` and `ENTRA_CLIENT_SECRET`.
   Provide a random `SESSION_SECRET` of at least 32 bytes, consistent across replicas. Inject both
   secrets at runtime. Never put credentials in a build, source control or support logs.
3. Set `ENTRA_ALLOWED_USER_IDS` or `ENTRA_ALLOWED_GROUP_IDS` to comma-separated object IDs.
   Either match permits access. For groups, configure group claims in ID tokens. Missing or
   overage claims do not grant group access. Use a single user first. The app checks membership
   at sign-in. Sessions last at most 30 minutes. Rotate the session secret to revoke all sessions.
   Entra diagram ownership uses the tenant and user object IDs, independent of anonymous cookies.
   Switching modes does not migrate existing diagrams. With diagrams enabled, `/api/health` checks the diagram store.
4. Use `POSTGRES_AUTH_MODE=managed-identity` with an Azure managed identity, and optionally
   `POSTGRES_IDENTITY_CLIENT_ID` for a user-assigned identity. Supply the PostgreSQL server DNS
   name as `POSTGRES_HOST`, plus the database, schema and mapped role name as above. Hosted
   connections verify TLS certificates. Use a private network path and restrict outbound access.
5. Give the dedicated database role only the access needed for approved tables or curated views
   in each approved schema. No ownership, bypass-RLS, privileged memberships or write privileges. Check
   inherited privileges and view security. All allowed people share the same database access.
   Verify the effective permissions independently before exposing the app.

The browser uses read-only transactions, a five-second statement timeout and 25 rows per page.
Cells preview the first 1,024 characters. Tables without a primary key can have unstable page
boundaries. A person who can read data can also copy it. There is no raw SQL, PostgreSQL editing,
bulk export or AI endpoint. Hosted page-read logs contain the user identity, schema and table name;
protect these logs and exclude request bodies and callback query strings from ingress logs.

Search matches table and column names in the current schema. Rows supports case-insensitive
Contains, exact case-sensitive Equals, Is empty (zero-length text) and Is NULL. A linked key
opens the referenced table using exact matches on all key columns. NULL and values beyond the
200-character filter limit are not linked. The browser remembers applied filters, sorting and
pagination per table while browsing this schema. Back and Forward revisit previous views.
Filter values stay out of URLs and browser history storage. Reloading starts a fresh map.

## Local Docker deployment

Requirements: Docker Engine with the Compose v2 plugin.

```sh
cp .env.example .env
docker compose up --build -d
docker compose ps
```

The defaults publish <http://localhost:3000>, use `DATABASE_URL=file:/data/db-studio.db`, and keep
the database in the Compose-managed `db-data` named volume. The application runs as the
unprivileged `bun` user and has a restart policy. `docker compose down` retains the volume;
`docker compose down --volumes` permanently deletes it.

The `migrate` service must exit successfully before `app` starts. It is safe to run it again:

```sh
docker compose run --rm migrate
docker compose up -d app
```

The container and Compose health checks call `/api/health`, which verifies database access. View
status and logs with:

```sh
docker compose ps
docker compose logs migrate app
```

## Public URL and TLS

Set `ORIGIN` to the exact externally visible origin, including `https` and any nonstandard port:

```dotenv
ORIGIN=https://studio.example.com
APP_PORT=3000
```

The Bun adapter uses `ORIGIN` to construct the effective request URL. DB Studio marks its
anonymous-owner cookie `Secure` when that URL uses HTTPS. Plain HTTP therefore works for an
intentional localhost or private-network deployment, but an internet-facing deployment must
terminate TLS at a trusted reverse proxy.

Compose deliberately does not trust `X-Forwarded-*` headers. A fixed `ORIGIN` is safer. Only use
the adapter's `PROTOCOL_HEADER` and `HOST_HEADER` settings if every request passes through a
trusted proxy that removes client-supplied forwarding headers.

## Turso Cloud

The same image and migration service support a remote authenticated Turso database. Put the
values in the ignored `.env` file:

```dotenv
DATABASE_URL=libsql://your-database-your-org.turso.io
DATABASE_AUTH_TOKEN=replace-with-a-turso-token
ORIGIN=https://studio.example.com
APP_PORT=3000
```

Then deploy normally:

```sh
chmod 600 .env
docker compose up --build -d
```

No application code or Compose override is needed. The local named volume remains attached but is
unused while `DATABASE_URL` points to Turso. Protect `.env` and rotate the Turso token if it is
exposed. Use Turso's backup and recovery facilities for a remote database.

## Backup and restore

Stop the application before copying an embedded database so that its main file and any companion
files form a consistent set:

```sh
backup_dir="./backups/db-studio-$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p "$backup_dir"
docker compose stop app
docker compose cp app:/data/. "$backup_dir/"
docker compose start app
```

Store the backup outside the Docker host and test restores. To restore, stop `app`, copy the
complete saved directory back to `/data`, ensure it is owned by the image's `bun` user, and then
start `app`. Take a fresh backup before overwriting a volume.

If an older or manually created volume is not writable, repair its ownership once:

```sh
docker compose run --rm --no-deps --user root --entrypoint sh app \
  -c 'chown -R bun:bun /data'
```

## Upgrades

Pull the new source or image, back up the database, and recreate the stack:

```sh
docker compose up --build -d
docker compose ps
```

The migration gate applies only new committed migrations before the replacement app starts. Do
not run multiple independent migration jobs against the same database during an upgrade.

## Anonymous ownership

DB Studio has no user accounts. A browser owns its diagrams through the long-lived,
`httpOnly` `db-studio-owner` cookie:

- clearing site data, losing the browser profile, or changing hostnames makes existing diagrams
  inaccessible through the UI;
- a database backup does not back up browser cookies or provide account recovery;
- keep the same public hostname during upgrades, and preserve the browser profile when access to
  existing diagrams matters;
- HTTPS protects the ownership cookie on internet-facing deployments. Do not expose production
  data over plain HTTP.

Diagram IDs alone do not grant access; API operations are also scoped to the cookie's owner ID.
