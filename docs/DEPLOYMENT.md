# Deployment architecture

**Status: set aside on 26 December 2026.** The app is used on its owner's computer, so none of this is needed. Kept in
case it is published one day.

What exists today is described in [Production](../README.md#production).

## Summary

One small VPS runs the whole app with Docker Compose. Caddy, a new container, handles HTTPS. GitHub Actions tests and
builds the images. An encrypted copy of the database leaves the server every night, to another provider.

This fits one person or a small group. It has no redundancy: if the server fails, the app is down until it is restored.

```mermaid
flowchart LR
  User["Phone or computer"] -->|"HTTPS 443"| Caddy
  subgraph VPS["VPS in the EU, Docker Compose"]
    Caddy["Caddy: certificates, HTTPS"] --> Nginx["Nginx: client, headers, /api proxy"]
    Nginx --> API["NestJS API"]
    API --> DB[("PostgreSQL 18")]
    Migrate["migrate job"] --> DB
    Backup["nightly backup"] --> DB
  end
  Backup -->|"encrypted"| Bucket[("Object storage, other provider")]
  GitHub["GitHub Actions"] -->|"images by commit"| Registry["GitHub Container Registry"]
  Registry -->|"pull"| VPS
  Monitor["External monitor"] -->|"/api/health"| Caddy
```

## Decisions

| Decision | Why | Rejected |
| --- | --- | --- |
| One VPS with Compose | Reuses the current production file. Fixed price | Kubernetes or several servers: more to maintain, no benefit at this size |
| PostgreSQL in the same server | The database takes about 10 MB. No network latency, no extra cost | Managed database: worth it when several people depend on the app |
| Caddy in front of Nginx | Obtains and renews certificates by itself. Nginx keeps its cache and security rules | Certbot: one more job, and a restart after each renewal |
| Images built in GitHub Actions | The server does not compile, and any version can be put back by its commit | Building on the server, as the README does today |
| Deployment started by hand | A push never changes the server unexpectedly, and GitHub holds no key to the server | Automatic deployment on every push |
| Backups at another provider | They survive the loss of the server or of its account | Only the copy of the VPS provider |

## Size

Measured with the production build on 25 December 2026, almost idle: API 62 MB, PostgreSQL 36 MB and Nginx 10 MB. A
server with 2 vCPU, 4 GB of memory and 40 GB of disk is more than enough.

## Network and security

- Only Caddy publishes ports: 80, which redirects, and 443. Nginx, the API and PostgreSQL stay in the Docker network.
  Docker bypasses `ufw` for published ports, so not publishing them is what protects them.
- SSH accepts keys only, without root login. Security updates install automatically.
- The `.env` of the server is new, not a copy of the local one: new passwords, mode 600, with a copy in a password
  manager.
- `ALLOW_REGISTRATION=false`.
- Publish only an A record at first. Without IPv6 in the Docker network, visits over IPv6 can reach Caddy with the
  address of the Docker gateway, and would share the login limit.

### Fix required before publishing

The API limits sign-in to 10 attempts a minute for each address. Behind another proxy, Nginx passes on the address of
that proxy, so **ten wrong passwords from anyone lock everyone out for a minute**. Tested on the production build: after
the limit was reached from one address, a different one also got `429`.

Nginx must take the address from the proxy in front:

```nginx
set_real_ip_from 172.16.0.0/12;
set_real_ip_from 192.168.0.0/16;
real_ip_header X-Forwarded-For;
```

With those lines the second address got `401`, as it should. They are only safe while Nginx is not published: otherwise
anyone on those networks could fake the address. Caddy discards the header sent by visitors.

## Deploying a version

1. A push to `main` runs lint, types, unit and integration tests, and both builds.
2. If they pass, GitHub publishes the `web`, `api` and `migrate` images, tagged with the commit.
3. `deploy.sh <commit>` on the server: dumps the database, pulls the images, runs the migrations, replaces the
   containers and checks `/api/health`.
4. If the check fails, it puts back the previous commit.

Expect a few seconds of downtime. Going back needs migrations that the previous version tolerates: add columns first and
remove old ones in a later version. Otherwise, restore the dump from step 3.

The repository is public, so the images are too. They contain the code and the sample questions, never `private/`.

## Backups

| Copy | When | Kept |
| --- | --- | --- |
| `pg_dump`, encrypted with restic, in object storage | Every night | 7 daily, 4 weekly, 6 monthly |
| `pg_dump` on the server | Before each deployment | Last 5 |

- **At most one day of answers is lost.** Target to be back online: one hour, still to be tested.
- The restic password lives outside the server too. Without it the copies are useless.
- Restore a copy into an empty database before going live, and then every three months.

## Monitoring

- An external monitor calls `/api/health` every 5 minutes. That route also checks the database.
- The nightly backup notifies a second monitor, which warns when the notice does not arrive.
- Docker rotates its logs: 10 MB, 3 files for each container.

## Cost

Prices seen on 25 December 2026. Check them before buying.

| Item | Cost |
| --- | --- |
| [Contabo Cloud VPS 4](https://contabo.com/en/vps/cloud-vps-core-4/), EU region, monthly: 4 vCPU, 8 GB, 100 GB | 7.74 € a month and 2.42 € of setup, with Spanish VAT |
| Domain | about 10 to 15 € a year (estimate) |
| [Cloudflare R2](https://developers.cloudflare.com/r2/pricing/): copies | 0 € up to 10 GB |
| [GitHub Actions](https://docs.github.com/en/billing/concepts/product-billing/github-actions) and [public images](https://docs.github.com/en/billing/concepts/product-billing/github-packages) | 0 € for a public repository |

About 9 € a month in total. Contabo is bigger than needed: it was chosen because the cheaper servers were sold out in
Europe. Its own daily copy, 2 € a month, is optional: the nightly one already covers the data.

### Alternatives

- **[OVHcloud](https://www.ovhcloud.com/es-es/vps/)** VPS-1, with 2 vCPU, 4 GB and 40 GB: 5.43 € a month with VAT, or
  4.61 € when a year is paid in advance. Sold out in every region on that date. The VPS-2, with 8 GB (10.27 €), was only
  available in Mumbai: too far, outside the EU and with limited traffic.
- **[Hetzner](https://www.hetzner.com/cloud/cost-optimized)** CX23, with 2 vCPU, 4 GB and 40 GB: 5.99 € a month without VAT, but shown as
  unavailable on that date.
- **[Render](https://render.com/pricing)**: nothing to administer, from 13 $ a month (7 $ service + 6 $ database). The
  [free plan](https://render.com/docs/free) does not work here: the database expires after 30 days and the service
  sleeps after 15 minutes without visits.
- **Oracle Cloud free tier**: no cost, but Oracle [can reclaim idle servers](https://docs.oracle.com/en-us/iaas/Content/FreeTier/resourceref.htm),
  and this one would be almost idle.

## Content

The imported exams are for personal study. With a single account they are not shared with anyone. Before giving access to
other people, review the rights over those questions and add a privacy notice, because the app would store their data.

## Work plan

| Phase | Work | Who |
| --- | --- | --- |
| 1. Prepare the repository | `docker-compose.caddy.yml`, `Caddyfile`, the Nginx fix, GitHub Actions, `deploy.sh`, `backup.sh` | Development |
| 2. Accounts | VPS, domain, object storage and monitor | Owner: they need payment and passwords |
| 3. Server | SSH, updates, firewall, Docker, `.env`, DNS | Together |
| 4. Data | Restore a dump of the local database and change the password of the administrator | Together |
| 5. Checks | HTTPS, sign-in, a full test on the phone, installation, a restored backup, a rollback | Together |

## When to change this design

- **Other people depend on it:** managed PostgreSQL with point-in-time recovery, and a test environment.
- **Load becomes a problem:** a bigger VPS first. The login limit is kept in memory, so running several copies of the API
  would need a shared store for it.
