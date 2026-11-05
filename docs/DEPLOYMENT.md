# Production deployment — Ubuntu 24.04 + Docker + Nginx (+ Cloudflare)

Architecture: **Cloudflare (optional) → Nginx (TLS, gzip, 12 MB body limit) → app container (Express API + built React site) → PostgreSQL container.**
Only Nginx is published on the host. Uploads and the database live in Docker volumes.

## 1. Server preparation

```bash
# as root on a fresh Ubuntu 24.04 VPS
adduser deploy && usermod -aG sudo deploy
apt update && apt upgrade -y
apt install -y ca-certificates curl git ufw fail2ban unattended-upgrades
dpkg-reconfigure -plow unattended-upgrades     # automatic security updates

# firewall: SSH + web only
ufw allow OpenSSH && ufw allow 80/tcp && ufw allow 443/tcp && ufw enable

# Docker Engine + Compose plugin (official repository)
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo $VERSION_CODENAME) stable" > /etc/apt/sources.list.d/docker.list
apt update && apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
usermod -aG docker deploy
```

Harden SSH (`/etc/ssh/sshd_config`): `PasswordAuthentication no`, `PermitRootLogin no`, then `systemctl restart ssh`.

## 2. Get the code and configure

```bash
sudo mkdir -p /opt/bidaaye && sudo chown deploy: /opt/bidaaye
git clone <your-repo-url> /opt/bidaaye      # or copy the folder with rsync/scp
cd /opt/bidaaye
cp .env.example .env
openssl rand -hex 32    # → SESSION_SECRET
openssl rand -hex 16    # → ANALYTICS_SALT
openssl rand -base64 24 # → POSTGRES_PASSWORD
nano .env               # replace every CHANGE value; set ADMIN_* for the first start
chmod 600 .env
```

## 3. TLS certificates (choose one)

Put the files at `deploy/certs/fullchain.pem` and `deploy/certs/privkey.pem`.

**A. Cloudflare Origin Certificate (recommended when using Cloudflare)**
1. Cloudflare → SSL/TLS → Origin Server → *Create certificate* (15 years, `bidaaye.com, *.bidaaye.com`).
2. Save the certificate as `fullchain.pem` and the key as `privkey.pem`.
3. Cloudflare → SSL/TLS → Overview → set mode to **Full (strict)**.

**B. Let's Encrypt (without Cloudflare proxying)**
```bash
sudo apt install -y certbot
docker compose stop nginx 2>/dev/null || true
sudo certbot certonly --standalone -d bidaaye.com -d www.bidaaye.com
sudo cp /etc/letsencrypt/live/bidaaye.com/{fullchain,privkey}.pem deploy/certs/
sudo chown deploy: deploy/certs/*.pem
# renewal: add a cron job that runs certbot renew with --pre-hook "docker compose -f /opt/bidaaye/docker-compose.yml stop nginx"
#          and --post-hook that copies the files again and starts nginx
```
If you are **not** behind Cloudflare, empty `deploy/nginx/cloudflare-realip.conf` (otherwise rate limits would see the wrong IP).

## 4. Start

```bash
docker compose up -d --build
docker compose logs -f app      # expect: "Applying database migrations…", "Seed complete.", "BIDAAYE API listening on :4000"
curl -sk https://bidaaye.com/api/health    # {"ok":true,"db":"up"}
```

Then:
1. Sign in at `https://bidaaye.com/admin` with `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
2. Change the password in **Admin → My account**.
3. Edit `.env`: set `SEED_ON_START=false` and delete the `ADMIN_PASSWORD` line → `docker compose up -d`.
4. Admin → **Homepage & profile → SEO** → confirm *Site URL* is `https://bidaaye.com` (used in the sitemap and canonical links).

## 5. Cloudflare settings

| Setting | Value |
|---|---|
| DNS | `A bidaaye.com → server IP` (proxied), `CNAME www → bidaaye.com` (proxied) |
| SSL/TLS mode | Full (strict) |
| Always Use HTTPS | On |
| Minimum TLS | 1.2 |
| Caching | Standard. Assets under `/assets/` are already `immutable`. Bypass cache for `/api/*` and `/admin*` (Cache Rules) |
| Security | Bot Fight Mode on. Optionally a WAF rate-limit rule on `/api/auth/login` |

## 6. Updates

```bash
cd /opt/bidaaye
./scripts/backup.sh            # always back up first
git pull
docker compose up -d --build   # migrations run automatically on start
docker image prune -f
```

## 7. Backups

```bash
mkdir -p backups && ./scripts/backup.sh       # db-*.dump + uploads-*.tar.gz, keeps 14 days
crontab -e
# 15 2 * * * cd /opt/bidaaye && ./scripts/backup.sh >> backups/backup.log 2>&1
```
Copy `backups/` off the server (e.g. `rclone` to Google Drive or S3), because a backup on the same disk doesn't protect against server loss.
Restore: `./scripts/restore.sh backups/db-YYYYMMDD-HHMMSS.dump backups/uploads-YYYYMMDD-HHMMSS.tar.gz`.
**Test a restore at least once** on a spare machine.

## 8. Operations cheat sheet

| Task | Command |
|---|---|
| Status / health | `docker compose ps` · `curl -s https://bidaaye.com/api/health` |
| Logs | `docker compose logs -f app` · `docker compose logs nginx` |
| Restart app | `docker compose restart app` |
| New admin | `docker compose exec app npm run admin:create -- --email you@example.com --name "Name"` |
| Reset password | `docker compose exec -it app npm run admin:reset-password -- --email you@example.com` |
| Migration status | `docker compose exec app npx prisma migrate status` |
| DB shell | `docker compose exec db psql -U bidaaye bidaaye` |

## 9. Hosting without Docker (alternative)

Node 22 + PostgreSQL 16 + Nginx installed directly on Ubuntu:
```bash
npm ci && npm run build
cd server && npx prisma migrate deploy && npm run db:seed
NODE_ENV=production CLIENT_DIST=../client/dist node dist/index.js    # run under systemd or pm2
```
Use `deploy/nginx/bidaaye.conf` with `server app:4000` changed to `server 127.0.0.1:4000`.

## 10. Security checklist

- [ ] `.env` has unique secrets, `chmod 600`, never committed
- [ ] `SEED_ON_START=false` and no `ADMIN_PASSWORD` in `.env` after first start
- [ ] Admin password changed. Each person has their own account (Editors for content-only helpers)
- [ ] Cloudflare Full (strict) or a valid Let's Encrypt certificate
- [ ] UFW: only 22/80/443 open. PostgreSQL is **not** published
- [ ] Daily backups running and copied off-server. Restore tested
- [ ] Unattended security upgrades enabled
- [ ] No patient data, credentials, internal IPs or private source code in any project, article or upload
