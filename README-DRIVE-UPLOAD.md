# How Photos Save to Google Drive (Complete Step-by-Step Guide)

This guide explains:
1. **Exactly what happens step-by-step** when field staff tap the button in the web app.
2. **All Google Drive, Apps Script, and Google Sheet/Form setup steps** required so every captured photo lands inside your Google Drive folder (`1cLqyQTtGvfZ0pGPG5GXTKtwWXFtbtaSU`).

---

## Part 1: What Happens When Staff Click in the Web App (End-to-End Flow)

When a staff member opens `https://storied-dango-9a0cac.netlify.app/` and taps **CAPTURE PHOTO & VERIFY LOCATION**, the app runs these steps automatically:

1. **Staff Identity Check (`ensureStaffIdentity`)**
   - Checks the **Staff ID / Name** box (pre-filled from `localStorage` or personalized URL `?staff=...&center=...`).
   - If blank, prompts once for their name and saves it permanently on their phone.
2. **Camera Opens (`#nativeCameraInput` / Live Viewfinder)**
   - Opens the rear camera (`capture="environment"`).
   - After taking the photo, `handleNativeCameraPhoto()` normalizes mobile EXIF rotation (`createImageBitmap(..., { imageOrientation: 'from-image' })`), resizes the image to max `1200px` width, and draws it onto an HTML5 `<canvas>`.
3. **High-Precision GPS Lock (`getInstantGpsFix`)**
   - Uses a converged satellite lock ($\le 15\text{m}$ across $\ge 3$ consecutive fixes, or a 4-second high-accuracy burst) while holding Screen Wake Lock so the phone's GPS chip is not throttled.
   - Reverse-geocodes the coordinates via OpenStreetMap Nominatim to get the village/town/district address and reads the device compass bearing (`🧭`).
4. **Tamper-Proof Watermark Stamp & Compression**
   - Burns a dark footer banner onto the `<canvas>` with Verka Red accent containing:
     - `VERKA FIELD AUDIT • <Staff> • <Center>`
     - `GPS: <lat>, <lon> (±<acc>m) • 🧭 <heading> • <timestamp>`
     - `LOC: <address>`
   - Compresses the stamped image into JPEG (`0.75` quality).
5. **Immediate Auto-Save & Backup (`finalizeAndUploadCapturedPhoto` → `confirmStagedPhoto(true)`)**
   - Skips extra confirmation clicks so staff don't have to tap twice.
   - Saves a local backup copy into browser IndexedDB (`VerkaFieldAuditDB` → `audit_photos`), and optionally downloads a copy to phone storage (`AUTO_SAVE_TO_DEVICE: true`).
6. **Automatic Upload to Google Apps Script (`uploadPhotoToGoogleDrive`)**
   - Sends an HTTPS `POST` request (`Content-Type: text/plain;charset=utf-8` to avoid CORS preflight failure) to:
     `https://script.google.com/macros/s/AKfycbwx3SnQtb6gRSLmQK8hYRjcEToAZgHhOSw0FA8KTlX3p5P6K86KFZjxQr5h_dJkvBHh/exec`
   - Sends JSON containing `base64Photo`, `photoBase64`, `image`, `fileName` (`<Shop>_Photo_<TIMESTAMP>.jpg`), `filename`, `mimeType`, `gpsAccuracy`, `accuracy`, `latitude`/`lat`, `longitude`/`lon`, `staffId`, `centerCode`, `shopName`, `address`, `rowNumber`, and `timestamp`.
7. **Google Apps Script Saves File to Google Drive (`doPost` in `google-drive-webhook.gs`)**
   - Decodes the Base64 JPEG (`Utilities.base64Decode`).
   - Opens Drive folder ID `1cLqyQTtGvfZ0pGPG5GXTKtwWXFtbtaSU` via `DriveApp.getFolderById(...)`.
   - Creates the `.jpg` file inside that folder (`folder.createFile(blob)`).
   - Sets sharing to `Anyone with link can view` and returns JSON with `status: "success"`, `photoUrl`, `fileUrl`, `fileId`, `fileName`, and `folderId`.
8. **Offline Protection & Immediate Redirect to Google Form**
   - **If upload succeeds:** Attaches the Google Drive URL (`confirmedPhotoAudit.driveUrl`), updates the WhatsApp report link, and immediately redirects (`~700ms`) back to the pre-filled Google Form (`AUTO_RETURN_TO_FORM: true`).
   - **If network is offline or exceeds the 25-second timeout:** Saves the photo in `verka_offline_sync_queue` (`localStorage`), shows the orange **Offline Sync Banner** (`#offlineSyncBanner`) with a **Sync Now** button, and automatically retries when the device fires the browser `online` event.

---

## Part 2: Admin Setup Steps (Required Once)

Follow every step below so Google Drive accepts uploads from every staff member's phone without login prompts or errors.

### Step 1: Verify Your Target Google Drive Folder
1. Open your Google Drive folder:
   `https://drive.google.com/drive/folders/1cLqyQTtGvfZ0pGPG5GXTKtwWXFtbtaSU`
2. Check which Gmail / Google Workspace account owns or has **Editor** access to this folder.
3. **Rule:** You **must** deploy the Google Apps Script (Step 2) using that **exact same Google account** (or share the folder as **Editor** with the account deploying the script).

---

### Step 2: Paste the Backend Script into Google Apps Script
1. Choose **one** of these two ways to open Apps Script:
   - **Option A (Standalone — Drive only):** Go to [script.google.com](https://script.google.com/) → **New project** (or open your existing project).
   - **Option B (Sheet-Bound — Drive + Automatic Google Sheet Row Logging):** Open your Form's response Google Sheet → top menu **Extensions → Apps Script**. *(Recommended if you also want each photo URL written into a Sheet row automatically.)*
2. Delete any default starter code inside `Code.gs`.
3. Open [google-drive-webhook.gs](./google-drive-webhook.gs) from this project folder, copy all `118` lines, and paste them into `Code.gs`.
4. Confirm line 55 matches your folder ID:
   ```javascript
   var TARGET_FOLDER_ID = "1cLqyQTtGvfZ0pGPG5GXTKtwWXFtbtaSU";
   ```
5. Click **Save** (`Ctrl + S`).

---

### Step 3: Deploy as Web App ("Anyone" Access — Most Critical Step)
> ⚠️ Pressing **Save (`Ctrl + S`) alone does NOT update the live `/exec` link.** You must publish a deployment.

1. In Apps Script, click the blue **Deploy** button (top-right).
   - First time: click **New deployment**.
   - Updating an existing project: click **Manage deployments → Edit (✏️ icon)** → change **Version** to **New version**.
2. Click the gear icon next to "Select type" and choose **Web app**.
3. Set these exact options:
   - **Description:** `Verka Field Photos Webhook`
   - **Execute as:** **`Me (<your-gmail-account>)`**
     *(Do NOT select "User accessing the web app".)*
   - **Who has access:** **`Anyone`**
     *(Do NOT select "Only myself" or "Anyone with a Google account", otherwise field phones fail with a login/CORS block.)*
4. Click **Deploy**.
5. When prompted with **Authorization required**:
   - Click **Authorize access**.
   - Pick your Google account.
   - If you see *"Google hasn't verified this app"*, click **Advanced → Go to `<project name>` (unsafe) → Allow**.
6. Copy the generated **Web app URL** (ends with `/exec`).
   - If you created a brand-new project (different URL from `DEFAULT_CONFIG.DRIVE_WEBHOOK_URL`), update `DRIVE_WEBHOOK_URL` in `verka-gps-tracker.html` (and copy to `index.html`), then redeploy to Netlify.

---

### Step 4: Verify Connection Inside the Web App
1. Open `https://storied-dango-9a0cac.netlify.app/`.
2. Tap the **⚙️ Settings** icon (top-right).
3. Check the **Google Drive Webhook URL** box matches your `/exec` URL.
4. Tap **⚡ Test Connection**.
5. Confirm you see:
   > `✅ Connection Successful!`
   *(If you see `❌ Connection Failed`, re-check Step 3: `Execute as: Me` and `Who has access: Anyone`.)*

---

### Step 5: Optional — Save the Photo Link Inside Google Form / Google Sheet
Photos are saved into Drive in Step 3 regardless of Google Form settings. If you **also** want the Drive photo link recorded alongside Form responses:

- **Method A (Sheet-Bound Script):** If you opened Apps Script from your Google Sheet (**Extensions → Apps Script**), `google-drive-webhook.gs` automatically runs `sheet.appendRow([new Date(), staffId, centerCode, lat, lon, acc, address, fileUrl])` on every upload.
- **Method B (Pre-Fill Google Form Question):**
  1. Add a **Short answer** question named `Photo URL` to your Google Form.
  2. Click **⋮ → Get pre-filled link**, type a test value in `Photo URL`, click **Get link**, and copy its `entry.XXXXXX` ID from the URL.
  3. Open **⚙️ Settings** in the web app (or edit `PHOTO_ENTRY_ID` in `verka-gps-tracker.html`) and save that `entry.XXXXXX` ID.

---

## Part 3: Quick Troubleshooting Checklist

| Symptom | Most Likely Cause | Fix |
| :--- | :--- | :--- |
| **⚡ Test Connection** fails or returns login error | **Who has access** is not set to `Anyone` | Apps Script → **Deploy → Manage deployments → Edit (✏️)** → set **Who has access: Anyone** → **Deploy**. |
| Photo says uploaded / no error, but not in target folder | Wrong `TARGET_FOLDER_ID`, old script code still deployed, or no Editor access to folder | Redeploy with **Version: New version**; ensure deploying Gmail has **Editor** permission on folder `1cLqyQTtGvfZ0pGPG5GXTKtwWXFtbtaSU` (otherwise check `"Verka Field Photos"` fallback folder in My Drive). |
| Staff on slow mobile data sees upload queued offline (`📶`) | Upload took longer than the `12000` ms (`12s`) timeout | Wait for better signal and tap **Sync Now** in the orange banner at the top of the app. |
| App redirected to Google Form before Drive upload showed link | `AUTO_RETURN_TO_FORM` redirects 2s after `confirmStagedPhoto` finishes | Check Drive folder directly, or wait on the app if retrying **Sync Now** in the offline banner. |
