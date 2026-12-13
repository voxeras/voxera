# Run the backend on one machine

The whole backend (customer API, worker, admin and ops consoles, Redis, HTTPS) on one machine,
with Docker Compose. Two ways:

- **[Free: on your own computer](#free-run-it-on-your-computer)** with Cloudflare Tunnel. $0, no
  card, no open ports. Online only while the computer is on.
- **[On a server](#1-create-the-server-oracle-cloud)**: an Oracle Cloud Always Free ARM VM or any
  Ubuntu server with ~2 CPUs and 4 GB of memory (DigitalOcean, Vultr, Hetzner, about $4–6 a month).

The backend uses about 1 GB of memory in total.

## Free: run it on your computer

Needs Docker Desktop (Mac or Windows) or Docker (Linux). Everything runs in containers: the
backend, Redis, MongoDB, and `cloudflared`, which gives the API and consoles public HTTPS
addresses without opening any ports on your network.

```bash
bash deploy/vm/local.sh up         # first run builds the image (~5 min) and creates deploy/vm/.env
bash deploy/vm/local.sh keepawake  # Mac: don't sleep while plugged in
```

It prints three addresses (API, admin, ops). Then:

1. Create the first staff account:
   `docker compose -f deploy/vm/docker-compose.yml -f deploy/vm/docker-compose.tunnel.yml exec admin pnpm --filter @voxera/admin-api staff:create`
2. Point the web app at the API: set `NEXT_PUBLIC_API_URL` on Vercel to the API address and
   redeploy, or run the web app locally with that value.
3. Back up `deploy/vm/.env` somewhere safe. It holds the encryption keys; losing it makes the
   stored data unreadable.

| Task | Command |
|---|---|
| Show the addresses | `bash deploy/vm/local.sh urls` |
| Status / logs | `bash deploy/vm/local.sh status`, `bash deploy/vm/local.sh logs api` |
| Stop (data is kept) | `bash deploy/vm/local.sh down` |
| Update after `git pull` | `bash deploy/vm/local.sh up` |
| Back up the database | `bash deploy/vm/local.sh backup` (to `~/voxera-backups`, kept 7 days) |

**Keep it running and Vercel in sync (free quick tunnel).** A quick tunnel's address dies when
the computer sleeps or goes offline for a while, and the replacement has a new address. Two
things handle that automatically:

1. **Vercel sync.** Create a token at vercel.com/account/tokens (scope: your team), then in
   `deploy/vm/.env` set `VERCEL_TOKEN=<token>`, `VERCEL_PROJECT=voxera-web` and
   `VERCEL_TEAM=<team slug>`. From then on, whenever `local.sh` gets a new address it sets
   `NEXT_PUBLIC_API_URL` on Vercel and redeploys production (about 2–3 minutes until the site
   uses it). Run it by hand with `bash deploy/vm/local.sh vercel-sync`.
2. **Watcher (macOS).** `bash deploy/vm/local.sh watch-install` checks every 5 minutes, and
   right after the Mac wakes, whether the API answers; if not, it starts Docker if needed, gets
   new tunnel addresses and syncs Vercel. Log: `~/Library/Logs/voxera-local-backend.log`.
   Remove with `watch-remove`.

The web app is unreachable from the moment the old address dies until the redeploy finishes
(usually a few minutes after the Mac wakes). Network OAuth callbacks and webhooks registered with
the old address also stop working; those need a named tunnel.

**Quick tunnel vs named tunnel.** By default the addresses are random
`https://….trycloudflare.com` ones that change on every restart, with no account needed.
Cloudflare offers these for testing, without an uptime guarantee. For addresses that stay the
same (needed for OAuth callbacks and network webhooks, which you register once):

1. Create a free Cloudflare account and add a domain to it (registering one costs ~$10/year).
2. **Zero Trust → Networks → Tunnels → Create a tunnel** (Cloudflared), name it `voxera`, and
   copy the token.
3. Add three public hostnames: `api.<domain>` → `http://api:4000`, `admin.<domain>` →
   `http://admin:4100`, `ops.<domain>` → `http://ops:4200`.
4. In `deploy/vm/.env`: set `TUNNEL_TOKEN`, `API_URL=https://api.<domain>`,
   `ADMIN_WEB_ORIGIN` and `ADMIN_PUBLIC_URL=https://admin.<domain>`,
   `OPS_WEB_ORIGIN=https://ops.<domain>`. Then `bash deploy/vm/local.sh up` again.

**Limits.** It's only online while the computer is on, awake and connected, so scheduled posts
due while it's off go out when it's back. Home internet and a laptop aren't a production
setup; use this for development, demos and early testing, and move to a server (below) before
real customers depend on it. The same `.env` and data move over: dump with
`local.sh backup`, restore into Atlas, copy `.env`.

---

The rest of this guide is for running it on a server.

| Piece | Where it runs | Cost |
|---|---|---|
| API, worker, admin and ops consoles, Redis, Caddy (HTTPS) | This server, in Docker | $0 on Oracle Always Free |
| MongoDB | MongoDB Atlas free cluster (M0) | $0 |
| Customer web app | Vercel (`apps/web`) | $0 on Hobby; Pro needed once you charge customers |
| Media files | Any S3-compatible bucket | Oracle Object Storage has a free 20 GB |

**Good for:** staging, demos and pre-launch. **Not enough for paying customers:** no uptime
guarantee, you maintain the server yourself, and the free Atlas cluster has no continuous
backup (the nightly dump here gives a 24-hour recovery point, not the policy's 15 minutes).
See [business-continuity-policy.md](../../docs/compliance/policies/business-continuity-policy.md).

## 1. Create the server (Oracle Cloud)

1. Sign up at cloud.oracle.com (a card is needed for verification; free resources aren't charged).
2. **Compute → Instances → Create instance**
   - Image: **Canonical Ubuntu 24.04**
   - Shape: **Ampere → VM.Standard.A1.Flex**, 2 OCPUs and 12 GB memory (the Always Free
     allowance; Oracle reduced it from 4/24 in June 2026, so check the current limit)
   - Add your SSH public key, then create. If it says "out of capacity", try another
     availability domain or later.
3. **Networking → your VCN → Security list → Add ingress rules**: TCP 80 and TCP 443 (and
   UDP 443 for HTTP/3) from `0.0.0.0/0`.
4. Note the instance's public IP. Optionally reserve it (Networking → Reserved public IPs) so
   it doesn't change.

Oracle may reclaim Always Free instances that stay almost idle for 7 days. A running Voxera
backend normally does enough work not to count as idle; if Oracle warns you, upgrade the
account to Pay As You Go (Always Free resources stay free).

## 2. DNS

Point three A records at the server's IP, for example `api.example.com`,
`admin.example.com`, `ops.example.com`. Caddy needs them in place to get certificates.

## 3. Database

Create a free **M0** cluster on MongoDB Atlas, a database user, and allow the server's IP
under **Network Access**. Copy the connection string, including the database name
(`…mongodb.net/voxera?retryWrites=true&w=majority`).

## 4. Install and configure

```bash
ssh ubuntu@<server-ip>
git clone https://github.com/risingkinglalit/voxera.git && cd voxera
bash deploy/vm/setup-server.sh
```

Log out and back in, then fill in `deploy/vm/.env` (created from
[env.example](env.example); it stays on the server and is git-ignored):

```bash
nano deploy/vm/.env
```

- Domains and URLs: your three domains and the Vercel web app URL.
- `MONGODB_URI`: the Atlas connection string.
- Secrets: generate each with `openssl rand -hex 32`. `ENCRYPTION_KEYS` is
  `{"1":"<64 hex characters>"}`. **Keep these stable**: changing an encryption key makes
  existing encrypted data unreadable. If you're moving from Render, copy the values from there.
- Optional integrations (network apps, Stripe, Razorpay, AI, vendors): add the keys you use
  from the root [.env.example](../../.env.example).

## 5. Deploy

```bash
bash deploy/vm/deploy.sh
```

It pulls `main`, builds the image (the first build takes 10–15 minutes on the free ARM VM),
starts everything and waits until the API is healthy. Run it again to deploy updates.

Then:

- Create the first staff account: `docker compose -f deploy/vm/docker-compose.yml exec admin pnpm --filter @voxera/admin-api staff:create`
- Set `NEXT_PUBLIC_API_URL` on Vercel to `https://<API_DOMAIN>` and redeploy the web app.
- Check: `https://<API_DOMAIN>/health/live`, the admin console at `https://<ADMIN_DOMAIN>`.

## Day to day

| Task | Command (from `deploy/vm`) |
|---|---|
| Status | `docker compose ps` |
| Logs | `docker compose logs -f api` (or `worker`, `admin`, `ops`) |
| Restart one service | `docker compose restart worker` |
| Deploy an update | `bash deploy.sh` |
| Database dump now | `bash backup.sh` (runs nightly at 02:30; kept 7 days in `~/voxera-backups`) |
| Restore a dump | `docker run --rm -i -e MONGODB_URI mongo:7 sh -c 'mongorestore --uri="$MONGODB_URI" --gzip --archive' < ~/voxera-backups/<file>` (into a scratch database first; see [disaster-recovery.md](../../docs/disaster-recovery.md)) |
| OS updates | `sudo apt-get update && sudo apt-get upgrade -y`, then `sudo reboot` (containers restart on their own) |

Copy dumps off the server too (Oracle Object Storage is free up to 20 GB), or a lost VM means
lost backups.
