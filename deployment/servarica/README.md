# Hinkle on the existing ServaRica VPS

This deployment uses the running Ubuntu VPS, local PostgreSQL and LibreTranslate,
and the two existing DuckDNS sites. A successful `main` CI run updates the live
test site. A successful same-repository PR CI run gets one of three fixed preview
slots. Each slot has its own Spring Boot container, PostgreSQL container and
database volume, plus its own customer and staff static files. The existing
translator is shared. A fourth PR queues until a slot is removed; merging or
closing a PR deletes its preview database and offers the slot to the next PR.

The preview Firebase project ID is fixed to `hinkle-pr-preview`. Its Admin key
must be separate from the production `hinkle-51fe0` key. No service-account JSON
or database password belongs in Git. Public web Firebase config goes into a
GitHub Actions variable, not a private key.

## Email configuration

Production reads `/etc/hinkle/backend.env` through `hinkle-backend.service`.
Email verification and password reset need `BREVO_API_KEY`,
`BREVO_SENDER_EMAIL` (a verified Brevo sender),
`HINKLE_CUSTOMER_BASE_URL=https://hinkle-customer.duckdns.org`,
`FIREBASE_WEB_API_KEY` for the production Firebase project, and a persistent
`HINKLE_EMAIL_VERIFICATION_ENCRYPTION_KEY`. `BREVO_SENDER_NAME` is optional.
The password reset endpoint is available in production only after the PR
containing it has merged and the backend JAR has deployed. Restart the backend
after changing the environment file and verify the health endpoint. Do not
print the API key or encryption key in logs or terminal output.

Password reset emails for employees and owners use the matching staff DuckDNS
site in production and each preview slot. For a deployment on custom domains,
set `HINKLE_STAFF_BASE_URL` to the staff site's HTTPS origin.

Preview containers read a **separate** root-owned file on the VPS. Before
deploying a preview with this configuration, create it with mode `0600`:

```bash
sudo touch /etc/hinkle/preview-mail.env
sudo chown root:root /etc/hinkle/preview-mail.env
sudo chmod 0600 /etc/hinkle/preview-mail.env
sudo nano /etc/hinkle/preview-mail.env
```

Set the following keys in that file using values for the **preview** Firebase
project and a verified Brevo test sender. Generate a persistent random
encryption key with `openssl rand -hex 32` and enter its value in the file:

```dotenv
PREVIEW_BREVO_API_KEY=<dedicated preview Brevo API key>
PREVIEW_BREVO_SENDER_EMAIL=<verified test sender address>
PREVIEW_BREVO_SENDER_NAME=Lave-Auto Kimber Test
PREVIEW_FIREBASE_WEB_API_KEY=<web API key from hinkle-pr-preview>
PREVIEW_EMAIL_VERIFICATION_ENCRYPTION_KEY=<persistent random key>
```

Keep preview users and recipient addresses in the preview Firebase project.
The preview control injects each slot's own customer URL, such as
`https://preview-1.hinkle-customer.duckdns.org`, so links return to the correct
preview. All three customer preview domains must be authorized in preview
Firebase Authentication. Existing preview containers need a redeploy to load
the new configuration. Do not put these values in GitHub PR artifacts or in
`/var/lib/hinkle-preview/slot-*.env`.

## Before enabling the workflow

1. Confirm `free -h` has headroom for three Java containers (900 MB maximum
   each), three PostgreSQL containers (512 MB maximum each), plus the live app.
   Three simultaneous builds may still tax shared CPU. Monitor actual usage.
2. On the VPS, install `rsync`, `flock` (util-linux), and Docker Compose if
   missing. Keep the existing `hinkle-backup.timer`; `production-control`
   requires a successful local backup before each production deploy.
3. Install the preview key that was uploaded to the deploy account. **On the
   VPS**, check the project ID before moving it; never print the full JSON:

   ```bash
   python3 -c 'import json,pathlib; p=pathlib.Path.home()/".config/hinkle/firebase-preview-admin.json"; print(json.loads(p.read_text())["project_id"])'
   sudo install -d -m 700 /etc/hinkle
   sudo install -o 10001 -g 10001 -m 0400 \
     /home/deploy/.config/hinkle/firebase-preview-admin.json \
     /etc/hinkle/firebase-preview-service-account.json
   ```

   The printed ID must be `hinkle-pr-preview`. Once the installed key is
   verified, remove the uploaded copy from the deploy home directory.

4. Copy the files in this directory to the VPS using **Windows PowerShell**
   from the Windows repository after applying this change:

   ```powershell
   $repo = "C:\Users\arush\IdeaProjects\HinkleSystem"
   scp -i "$env:USERPROFILE\.ssh\hinkle_servarica" -r "$repo\deployment\servarica" deploy@38.9.100.221:/home/deploy/
   ```

   Then **on the VPS**, install the trusted controls as root-owned files:

   ```bash
   sudo install -d -m 700 /usr/local/share/hinkle-preview /var/lib/hinkle-preview
   sudo install -o root -g root -m 0600 ~/servarica/Dockerfile ~/servarica/preview.compose.yaml /usr/local/share/hinkle-preview/
   sudo install -o root -g root -m 0700 ~/servarica/preview-control /usr/local/sbin/hinkle-preview-control
   sudo install -o root -g root -m 0700 ~/servarica/production-control /usr/local/sbin/hinkle-production-control
   sudo adduser --disabled-password --gecos '' hinkle-ci
   sudo install -d -m 755 /home/deploy/hinkle-preview/sites
   sudo install -d -o hinkle-ci -g hinkle-ci -m 755 /home/deploy/hinkle-preview/incoming
   ```

5. The existing `hinkle-web` Caddy container must see the preview route files
   and static site parent directory. Install the two `.caddy` files into a
   root-owned directory:

   ```bash
   sudo install -d -m 755 /etc/hinkle/previews
   sudo install -o root -g root -m 0644 ~/servarica/preview-snippet.caddy ~/servarica/preview-routes.caddy /etc/hinkle/previews/
   ```

   Add these two imports **above the existing site
   blocks** in `/home/deploy/hinkle/Caddyfile`:

   ```caddyfile
   import /etc/caddy/previews/preview-snippet.caddy
   import /etc/caddy/previews/preview-routes.caddy
   ```

   Recreate `hinkle-web` with two additional read-only bind mounts:
   `/etc/hinkle/previews:/etc/caddy/previews:ro` and
   `/home/deploy/hinkle-preview/sites:/srv/previews:ro`. The exact recreation
   command depends on how this existing container was started; inspect its
   current image, network mode, mounts, ports and restart policy before
   changing it. Validate with `caddy validate` inside the container, then
   check that production still returns HTTP 200 before enabling deployment.
   Do not delete its Caddy data/config volumes: they hold TLS state.

6. Create a **new, unencrypted, dedicated CI SSH key** for this deployment;
   keep the personal passphrase-protected `hinkle_servarica` key private. Add
   only its public key to `/home/hinkle-ci/.ssh/authorized_keys`. Pin the verified
   VPS SSH host key in GitHub. The GitHub secret containing the new private key
   must be available only to the trusted deployment workflow.
7. Grant the `hinkle-ci` account passwordless access to only these two root-owned
   controls, not general `sudo` or the Docker socket. For example, create
   `/etc/sudoers.d/hinkle-ci` using `visudo -f /etc/sudoers.d/hinkle-ci` with:

   ```text
   hinkle-ci ALL=(root) NOPASSWD: /usr/local/sbin/hinkle-preview-control, /usr/local/sbin/hinkle-production-control
   ```

   Validate with `visudo -cf /etc/sudoers.d/hinkle-ci`. The root controls
   validate the PR number and the bundle path; they hold a lock to avoid slot
   collisions. A stolen CI key would still be sensitive; rotate it if exposed.
8. Configure GitHub Actions repository variables:

   | Variable | Value |
   | --- | --- |
   | `HINKLE_VPS_HOST` | `38.9.100.221` |
   | `PREVIEW_FIREBASE_WEB_CONFIG` | Web app `firebaseConfig` JSON for `hinkle-pr-preview` |
   | `HINKLE_DEPLOY_ENABLED` | `false` until all checks pass, then `true` |

   Create GitHub environments named `production` and `preview`. Restrict
   **both** environments to deployments from `main`. Add the same two
   **environment secrets** `HINKLE_CI_SSH_KEY` and `HINKLE_SSH_KNOWN_HOSTS`
   separately to each environment, not as repository-wide secrets. The
   privileged workflow runs from the default branch after CI; PR build jobs
   do not receive those environment secrets. Protect `main` with required CI
   checks and review.

## Checks before turning on deployment

- Both `preview-1`, `preview-2`, `preview-3` hostnames under both DuckDNS
  domains resolve to the VPS. All six exact hostnames must be authorized in
  preview Firebase Authentication.
- `sudo docker exec hinkle-web caddy validate --config /etc/caddy/Caddyfile`
  reports a valid configuration and both production DuckDNS sites still work.
- The Docker-mounted Admin key is readable by UID 10001 but not world-readable.
- `sudo -n /usr/local/sbin/hinkle-preview-control remove 99999999` works as
  `hinkle-ci` and reports that the preview was already removed. Other arbitrary
  sudo commands still require a password.
- A merged test change triggers `Deploy ServaRica` after `Build and deliver`
  succeeds. Open a PR and wait for the same checks; the bot posts both preview
  links. Each preview API reports UP and uses its own empty database. Closing
  the PR removes its DB volume. Verify the two production sites again.

Keep `HINKLE_DEPLOY_ENABLED=false` if any of those checks fail. The deployment
does not require Cloudflare or Oracle. A preview can sign in only to the preview
Firebase project. Preview users and roles must be set up there; production
users do not automatically exist in previews. Local backups stay on the VPS,
per the three-month test plan.
