# Go Live on Railway: Checklist

This puts the KSG Factory app on the internet so the Owner and Supervisors can use it from
any phone, tablet or laptop, and install it like a normal app. Allow about 20 minutes.

The factory-PC setup in `DEPLOY-FACTORY.md` keeps working as before. This is a separate,
cloud copy of the app.

> **Important:** the cloud app starts with an **empty database** (only your Owner account).
> Data on your laptop is not copied over.

---

## Before you start

- [ ] A **GitHub** account with this project uploaded to a repository (private is fine).
- [ ] A **Railway** account (railway.com), signed in with GitHub, on a paid plan
      (volumes, which store the data permanently, need one).
- [ ] A **secret key** for sign-in. Run this once in PowerShell, inside this project
      folder, and keep the line it prints:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

---

## Step 1: Create the app on Railway

- [ ] In Railway, click **New Project**, then **Deploy from GitHub repo**, and pick this repository.
- [ ] Open the new service, go to **Settings**, then **Source**, then **Root Directory**.
      Type: `cmt-factory`
- [ ] Still in **Settings**, under **Deploy**, make sure **Replicas** is **1**.
      The database is a single file, so only one copy of the app may run at a time.

## Step 2: Add permanent storage (the volume)

Without this step, all data is **erased on every update**.

- [ ] Right-click the service (or press `Ctrl + K`) and choose **Add Volume**.
- [ ] Set **Mount path** to exactly: `/data`

## Step 3: Get the web address

- [ ] Open **Settings**, then **Networking**, then **Generate Domain**. If Railway asks for a
      port, accept the one it suggests.
- [ ] Copy the address it shows, for example `ksg-factory.up.railway.app`.

## Step 4: Paste the settings (variables)

- [ ] Open the **Variables** tab, then **Raw Editor**, and paste the block below.
- [ ] Replace the parts in `<angle brackets>` with your own values (and remove the brackets).

```
DATABASE_PATH=/data/factory.db
BACKUP_DIR=/data/backups
APP_URL=https://<your-address-from-step-3>
BETTER_AUTH_SECRET=<the secret key from "Before you start">
OWNER_NAME=<Your Name>
OWNER_EMAIL=<you@example.com>
OWNER_PASSWORD=<a strong password, at least 10 characters>
TZ=Asia/Jakarta
NEXT_TELEMETRY_DISABLED=1
```

| Setting | What it means |
| --- | --- |
| `DATABASE_PATH` | Where all factory data is saved: on the permanent volume. |
| `BACKUP_DIR` | Where daily backups are saved: also on the volume. |
| `APP_URL` | The app's web address. Sign-in only works from this address. Must start with `https://`. |
| `BETTER_AUTH_SECRET` | Keeps sign-ins secure. Never share it. If you change it later, everyone is signed out. |
| `OWNER_NAME` / `OWNER_EMAIL` / `OWNER_PASSWORD` | Your Owner login. Created once, on the very first start, while the database has no accounts. |
| `TZ` | Factory time zone, used for backup file dates. |

- [ ] Click **Update Variables**, then **Deploy**.

## Step 5: Check it started

- [ ] Open **Deployments**, then the latest deployment, then **Deploy Logs**. Within a few
      minutes you should see:
  - `Database ready: /data/factory.db`
  - `Owner account created: <your email>` (first start only)
  - `Factory app ready on http://0.0.0.0:...`
- [ ] Open your web address and sign in with the Owner email and password.
- [ ] Optional, after the first sign-in: delete the `OWNER_PASSWORD` variable. It is only
      used while the database has no accounts, and removing it keeps it out of Railway.
- [ ] Add Supervisors from **Settings** inside the app, as usual.

---

## Install the app on each device

Open your web address in the browser, sign in, then:

| Device | How to install |
| --- | --- |
| **Android** (Chrome) | Menu (⋮), then **Install app** or **Add to Home screen**. |
| **iPhone / iPad** (Safari) | Share button, then **Add to Home Screen**. |
| **Windows** (Chrome or Edge) | Click the install icon at the right of the address bar, or Menu, then **Install KSG Factory**. |
| **Mac** (Chrome or Edge) | Same as Windows. In Safari: **File**, then **Add to Dock**. |

The KSG icon appears on the home screen or desktop and opens in its own window.

## Employee clock-in

- [ ] Stand inside the factory with a phone, sign in as Owner, open **Settings**, then
      **Factory Location & Shift Rules**, and select **Set Using My Current Location**.
- [ ] Check the allowed radius, shift start time and late grace period, then **Save**.
- [ ] For each worker who should clock in: **Settings**, **Add User**, role **Employee**, and pick
      the worker. Employees only ever see **My Portal**.

Clock-ins, clock-outs and approved leave appear under **Timesheet** (Owner and Admin only) and
are used by Payroll automatically.

## Languages (English and Bahasa Indonesia)

- The **EN | ID** switch is at the top of every page, on the sign-in page and in **My Portal**.
- Until someone picks a language, the **Owner** sees English and everyone else (Admin,
  Supervisor, Employee) sees Bahasa Indonesia. The sign-in page starts in Bahasa Indonesia on a
  new device.
- A choice is saved on the person's own account, so it follows them to every device and does not
  change the language for the next person on a shared tablet.
- Prints (work orders, line balance charts, payslips, invoices, timesheets) come out in the
  language of the person who prints them. To print an invoice in English, switch to **EN** first.
- Names, notes and operation names are shown exactly as they were typed.

## What "live" means

**Dashboard**, **Orders** and **Production** update by themselves every 10 seconds, and
straight away when you come back to the app. Output a Supervisor logs on a phone shows up on
the Owner's laptop without pressing reload. The small green **Live** dot shows it is working.
Updates pause while a form or menu is open, so nothing moves while you type.

## Backups

- One backup is made automatically each day, when the app starts (the 30 most recent are kept on the volume).
- Owner: **Settings**, then **Download Latest Backup**, to keep a copy on your own computer.
  Do this regularly.

## Updating the app later

Upload the new code to the same GitHub repository. Railway rebuilds and restarts the app by
itself, and any database changes are applied automatically on start. Your data on the volume
is kept. Expect about a minute of downtime during each update.

## If something goes wrong

| Problem | Fix |
| --- | --- |
| Sign-in fails or loops back to the login page | `APP_URL` must match the address in the browser exactly, starting with `https://`. Redeploy after changing it. |
| Data disappeared after an update | The volume is missing or not at `/data`. Check Step 2. |
| Log says "No user accounts exist yet" | Add `OWNER_NAME`, `OWNER_EMAIL` and `OWNER_PASSWORD` (Step 4), then redeploy. |
| Log says "Database setup failed" | The app stops on purpose so it never runs on a half-updated database. Send the deploy log to your developer. |
| No install option on a phone | Use Chrome on Android or Safari on iPhone, and open the `https://` address (not a LAN address). |
