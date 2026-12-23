# Factory Deployment Guide (Windows PC + factory Wi-Fi)

This guide sets up the CMT factory app on one Windows PC (the **server PC**) so that
tablets and phones on the same factory Wi-Fi can use it in a browser.

All commands below are run in **PowerShell** or **Command Prompt**, inside the
`cmt-factory` folder unless stated otherwise.

---

## 1. One-time setup

### 1.1 Node.js
Either install Node.js (LTS) from nodejs.org, **or** keep the portable copy in the
`NodeJs\` folder next to `Start-Factory-App.bat`. The launcher uses `NodeJs\node.exe`
first when it exists.

### 1.2 Configuration file (`cmt-factory\.env.local`)
Create `cmt-factory\.env.local` (it is never committed to git). Start from `.env.example`:

```env
DATABASE_URL="./data/cmt.db"
# Long random secret. Generate one with:  node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
BETTER_AUTH_SECRET="<paste a long random value here>"
# The address people type on the tablets (see section 3 for HTTPS)
BETTER_AUTH_URL="http://192.168.1.100:3000"
# The server PC's fixed LAN IP (the address tablets use)
LAN_IP="192.168.1.100"
USE_HTTPS="true"
NEXT_TELEMETRY_DISABLED=1

# Owner account for the production reset (section 1.3). All three are required.
OWNER_NAME="Factory Owner"
OWNER_EMAIL="owner@yourfactory.com"
OWNER_PASSWORD="<a strong password>"
```

Replace `192.168.1.100` with the server PC's LAN IP (the launcher prints it; see section 2).

Notes:
- `LAN_IP` and the server PC's own LAN IPs are trusted for sign-in automatically. Add other
  addresses (for example a hostname) to `TRUSTED_LAN_IPS`, comma-separated.
- `USE_HTTPS` is decided by `server.js` when the app starts: HTTPS when
  `certs\key.pem` and `certs\cert.pem` exist, HTTP otherwise. This way Secure cookies are
  never used over plain HTTP, which would make sign-in impossible.
- After HTTPS is set up (section 3), change `BETTER_AUTH_URL` to `https://...`.
- After the first reset you may delete `OWNER_PASSWORD` from `.env.local`.

Then install the dependencies once:

```powershell
npm install
```

### 1.3 Clean production database
**This deletes all data.** Close the launcher window first.

```powershell
npm run db:reset-prod -- --confirm
```

Without `--confirm`, the script asks you to type `RESET PRODUCTION DATA`; anything else
stops it without changing anything. It then:

1. Stops with an error if `OWNER_NAME`, `OWNER_EMAIL` or `OWNER_PASSWORD` is missing
   (checked before anything is deleted).
2. Creates any missing tables (a brand-new PC has no database yet).
3. Saves a copy of the old data to `backups\pre-reset-<time>.db`.
4. Deletes every row from every table. The tables themselves are kept.
5. Loads the permission list and the default Supervisor permissions.
6. Creates **only** the Owner account from `.env.local` and prints its email.

Sign in with that account and add supervisors from **Settings**.

### 1.4 Allow tablets through Windows Firewall
Run **once**, in a PowerShell window opened with **Run as administrator**:

```powershell
New-NetFirewallRule -DisplayName "CMT Factory App" -Direction Inbound -Protocol TCP -LocalPort 3000 -Action Allow -Profile Private,Domain
```

Also make sure the factory Wi-Fi is set to **Private** network on the server PC
(Settings > Network & internet > Wi-Fi > the network > Network profile type: Private).

---

## 2. Starting the app every day

Double-click **`Start-Factory-App.bat`** (in the main folder). It:

1. Finds Node.js (`NodeJs\` folder or installed).
2. Sets production mode.
3. Builds the app the first time (or after you delete the `.next` folder).
4. Prints the address for tablets, for example:
   ```
   ACCESS URL: https://192.168.1.100:3000    [Wi-Fi]
   ```
5. Starts the server on port 3000 for the whole network. As it starts, it makes today's
   database backup (`cmt-factory\backups\cmt-YYYY-MM-DD.db`; the 30 most recent are kept).

Keep the window open. Closing it stops the app.

**After installing an update** of the app code, delete `cmt-factory\.next` so the
launcher rebuilds it.

**Tip:** give the server PC a fixed IP address (a DHCP reservation in the Wi-Fi router),
so the tablet address never changes.

---

## 3. HTTPS on the factory Wi-Fi (recommended)

HTTPS encrypts passwords and data on the Wi-Fi. It uses **mkcert** to create a
certificate that tablets trust once you install a small root certificate on them.

### 3.1 Install mkcert (server PC)
Either:
- `choco install mkcert` (Chocolatey, in an administrator PowerShell), **or**
- download `mkcert-vX.Y.Z-windows-amd64.exe` from
  https://github.com/FiloSottile/mkcert/releases, rename it to `mkcert.exe`
  and put it in `cmt-factory\scripts\`.

### 3.2 Create the local certificate authority
```powershell
mkcert -install
```
This creates a private root certificate on the server PC and trusts it there.
`scripts\setup-https.bat` also runs this step for you.

### 3.3 Create the certificates
From the `cmt-factory` folder:
```powershell
scripts\setup-https.bat
```
The script finds the PC's LAN IP(s) and runs, for example:
```bat
mkcert -cert-file certs/cert.pem -key-file certs/key.pem localhost 127.0.0.1 ::1 192.168.1.100
```
To use a specific IP instead: `scripts\setup-https.bat 192.168.1.100`.

Or run mkcert yourself from the `cmt-factory` folder (replace `192.168.1.100` with your
`LAN_IP`):
```powershell
mkcert -install
mkdir certs
mkcert -key-file certs/key.pem -cert-file certs/cert.pem localhost 127.0.0.1 192.168.1.100
```
In that case, the file to install on tablets (3.4) is `rootCA.pem` in the folder shown by
`mkcert -CAROOT`.

Result in `cmt-factory\certs\`:
| File | Purpose |
| --- | --- |
| `cert.pem`, `key.pem` | Used by the app server. Keep `key.pem` private. |
| `factory-rootCA.crt` | Copy of mkcert's public `rootCA.pem`. Install it on tablets. |

**Never copy `rootCA-key.pem`** (in the folder shown by `mkcert -CAROOT`) to any other device.

If the PC's IP address changes, run `scripts\setup-https.bat` again.

### 3.4 Install the root certificate on each tablet / phone
Send `factory-rootCA.crt` to the device (USB cable, email or shared folder), then:

- **Android:** Settings > Security (or Security & privacy) > More security settings >
  Encryption & credentials > Install a certificate > **CA certificate** > choose the file.
  (Menu names differ a little between brands.)
- **iPhone / iPad:** open the file and install the profile in Settings > General >
  VPN & Device Management. Then turn it on in Settings > General > About >
  **Certificate Trust Settings**.
- **Windows PC:** double-click the file > Install Certificate > Local Machine >
  Place in "Trusted Root Certification Authorities".

Without this step the browser shows a security warning.

### 3.5 Update `.env.local` and restart
```env
BETTER_AUTH_URL="https://192.168.1.100:3000"
```
Close the launcher window and start `Start-Factory-App.bat` again. It now prints
`https://...` addresses. Open `https://192.168.1.100:3000` on a tablet: the page loads
with a padlock and no warning.

To go back to plain HTTP, delete the `certs` folder, set `BETTER_AUTH_URL` back to
`http://...` and restart.

### 3.6 Employee clock-in needs HTTPS
Phones only share their GPS location with secure (`https://`) pages. Over plain `http://` the
Clock In button shows a message instead of working. Finish this section before giving
employees their accounts, then set the factory location in **Settings**.

---

## 4. Backups

- Automatic: one backup per day (`backups\cmt-YYYY-MM-DD.db`), made when the app starts.
  If today's backup already exists it is kept as it is. The 30 most recent are kept.
- Manual: `npm run db:backup` (safe while the app is running).
- Download: sign in as **Owner** > **Settings** > **Database Backup** >
  **Download Latest Backup**. Only the Owner can download backups; everyone else gets
  "403 Forbidden".
- Keep a copy of a recent backup off the PC (USB drive or cloud storage) every week.

### Restoring a backup
1. Close the launcher window (stops the app).
2. Rename `cmt-factory\data\cmt.db` to `cmt.db.old` and delete `cmt.db-wal` / `cmt.db-shm`
   if they exist.
3. Copy the backup file (for example `backups\cmt-2026-12-08.db`) to
   `cmt-factory\data\cmt.db`.
4. Start `Start-Factory-App.bat` again.

---

## 5. Troubleshooting

| Problem | Fix |
| --- | --- |
| Tablet cannot open the page | Same Wi-Fi as the PC? Firewall rule from 1.4 added? Network profile set to Private? Use the IP the launcher printed, with `:3000`. |
| "Port 3000 is already in use" | The app is already running in another window. Close it first. |
| Sign-in does nothing / "invalid origin" | The address used is not trusted. Add it to `TRUSTED_LAN_IPS` in `.env.local` and restart. |
| Sign-in fails on `https://` | Make sure `BETTER_AUTH_URL` uses `https://` and the tablet uses the `https://` address. |
| Browser security warning | Install `factory-rootCA.crt` on that device (3.4), or re-run `setup-https.bat` if the IP changed. |
| "No database found" | Run `npm run db:reset-prod -- --confirm` once (1.3). |
| `db:reset-prod` says `OWNER_...` is missing | Add `OWNER_NAME`, `OWNER_EMAIL` and `OWNER_PASSWORD` to `.env.local` (1.2). |
