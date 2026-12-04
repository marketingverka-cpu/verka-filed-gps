# Verka Pro Field GPS Tracker

A mobile-first, single-file field audit and geotagging web app built for Verka Dairy field staff. Staff can capture live field photos stamped with verified GPS coordinates, compass bearing, locality address, staff identity, and timestamp — then upload photos to Google Drive, pre-fill or submit directly to Google Forms, and share formatted audit reports via WhatsApp.

- **Live Site:** `https://storied-dango-9a0cac.netlify.app/`
- **Target Google Drive Folder ID:** `1cLqyQTtGvfZ0pGPG5GXTKtwWXFtbtaSU`
- **Google Apps Script Backend:** `https://script.google.com/macros/s/AKfycbwx3SnQtb6gRSLmQK8hYRjcEToAZgHhOSw0FA8KTlX3p5P6K86KFZjxQr5h_dJkvBHh/exec`
- **Google Form Base URL:** `https://docs.google.com/forms/d/e/1FAIpQLSdv2FijSI1VQ20bRFpcAUKSCy2qRx-U_o6-HuGt6F3lkFJu-A/viewform`

---

## 📁 Project Files

| File | Purpose |
| :--- | :--- |
| `verka-gps-tracker.html` | Primary self-contained application (HTML, CSS, and JavaScript in a single file). |
| `index.html` | Exact production mirror of `verka-gps-tracker.html` served by Netlify at `/`. |
| `google-drive-webhook.gs` | Google Apps Script backend (`doPost` / `doGet`) that saves uploaded photos to Google Drive and optionally logs rows to an attached Google Sheet. |
| `_redirects` | Netlify SPA/root rewrite rule (`/*    /index.html   200`). |
| `README.md` | Project documentation, configuration details, setup checklist, and deployment guide. |

> **Important:** Whenever you edit `verka-gps-tracker.html`, copy it to `index.html` before redeploying to Netlify so the root URL serves the latest version.

---

## ✨ Key Features

### 1. High-Precision GPS Engine & Convergence Gate
- **Automatic Acquisition:** Starts acquiring high-accuracy GPS (`enableHighAccuracy: true`) automatically on page load and offers a **🔄 Refresh GPS** button.
- **Screen Wake Lock:** Uses `navigator.wakeLock.request('screen')` while active so phones do not sleep or throttle the GPS antenna during an audit.
- **Satellite Convergence Gate:** Tracks consecutive high-precision readings ($\le 15\text{m}$) in `handleContinuousGpsUpdate()` and `getInstantGpsFix()` (requires $\ge 3$ readings for converged lock, or runs up to a 4-second search burst before using the best fix).
- **Weighted Centroid Averaging:** Averages up to 6 valid satellite samples (`computeWeightedCentroid`) and flags coarse cellular/indoor fixes ($> 45\text{m}$ on photo confirm, $> 50\text{m}$ on direct submit).
- **Interactive Map:** Embedded Leaflet (`1.9.4`) map with **Street** and **Satellite** layer toggles and reverse geocoding via OpenStreetMap Nominatim.

### 2. Tamper-Resistant Photo Capture & Watermarking
- **Native & Live Camera Modes:** Uses `<input type="file" id="nativeCameraInput" accept="image/*" capture="environment">` as the primary camera trigger, plus a **Use Live Viewfinder** fallback (`getUserMedia`).
- **Mobile EXIF Orientation Normalizer:** Uses `createImageBitmap(file, { imageOrientation: 'from-image' })` (with a `FileReader` + `Image` fallback) so portrait photos from Samsung, Xiaomi/Redmi, and iPhone render upright.
- **Resize & Compression:** Scales images to a maximum width of `1200px` (preserving aspect ratio) and exports as JPEG at `0.75` quality.
- **On-Photo Audit Watermark:** Draws a dark footer banner with a Verka Red (`#c8102e`) accent stripe containing:
  - Staff ID / Name and Center / Booth Code
  - Latitude, Longitude, GPS Accuracy (`±Xm`)
  - Compass Bearing (via `deviceorientationabsolute` / `deviceorientation`, e.g., `🧭 42° NE`)
  - Timestamp and Reverse-Geocoded Locality

### 3. Google Drive Upload & Rural Offline Sync Queue
- **CORS-Safe Apps Script POST:** Sends `POST` requests with `Content-Type: text/plain;charset=utf-8` and a JSON string body containing `photoBase64`, `image`, `fileName`, `mimeType`, `gpsAccuracy`, `latitude`, `longitude`, `staffId`, `centerCode`, `shopName`, `address`, `rowNumber`, and `timestamp`.
- **12-Second Upload Timeout:** Wraps `fetch` in an `AbortController` (12,000 ms) so weak rural 2G/3G networks cannot freeze the screen.
- **Offline Store-and-Forward Queue:** Failed or timed-out uploads are saved locally in IndexedDB (`VerkaFieldAuditDB` → `audit_photos`) and queued in `localStorage` (`verka_offline_sync_queue`).
- **Auto-Sync & Manual Sync Banner:** Displays an `#offlineSyncBanner` below the header with a **Sync Now** button, and automatically triggers `syncOfflineQueue()` when `window` fires the `online` event.

### 4. Automatic Staff Identity ("Magic Links")
Staff names are preserved automatically across sessions using three mechanisms:
1. **Personalized Magic Links (Zero Typing):** Open with URL parameters:
   ```text
   https://storied-dango-9a0cac.netlify.app/?staff=Gurpreet+Singh&center=Milk+Booth+%2342
   ```
   Supported URL query keys: `staff` / `name` / `staffId` / `user`, and `center` / `booth` / `code` / `centerCode`. On load, `init()` saves them permanently to `localStorage` (`verka_staff_profile`).
2. **Supervisor Link Generator:** Inside **⚙️ Settings → SUPERVISOR: CREATE PRE-FILLED STAFF LINK**, enter a staff member's name and booth, then copy the link or send it directly via WhatsApp.
3. **One-Time Guardrail Prompt:** If a staff member taps capture or WhatsApp share with an empty name, `ensureStaffIdentity()` prompts once and saves it for future visits.

### 5. Google Form & WhatsApp Dispatch
- **Return to Google Form (Pre-filled):** Redirects to the configured Google Form with pre-filled query parameters.
- **Direct Background Submit:** Submits form entries silently via a hidden `<iframe>` (`gform_hidden_iframe`) with a `no-cors` `fetch` fallback.
- **Share Audit via WhatsApp (`#btnShareWhatsApp`):** Formats a summary containing Staff, Center/Booth, Coordinates, Accuracy, Compass Orientation, Address, Timestamp, Google Maps URL (`https://www.google.com/maps?q=<lat>,<lon>`), and Drive Photo URL (if uploaded).

---

## ⚙️ Pre-Configured Google Form Entry IDs

Configured in `DEFAULT_CONFIG` inside `verka-gps-tracker.html` (and editable in **⚙️ Settings**):

| Setting | Default Value |
| :--- | :--- |
| `GOOGLE_FORM_BASE_URL` | `https://docs.google.com/forms/d/e/1FAIpQLSdv2FijSI1VQ20bRFpcAUKSCy2qRx-U_o6-HuGt6F3lkFJu-A/viewform` |
| `LATITUDE_ENTRY_ID` | `entry.1254984385` |
| `LONGITUDE_ENTRY_ID` | `entry.1111338777` |
| `MAPS_ENTRY_ID` | `entry.1431659858` |
| `ACCURACY_ENTRY_ID` | `""` *(optional)* |
| `TIMESTAMP_ENTRY_ID` | `""` *(optional)* |
| `STAFF_ENTRY_ID` | `""` *(optional)* |
| `CENTER_ENTRY_ID` | `""` *(optional)* |
| `PHOTO_ENTRY_ID` | `""` *(optional)* |
| `DRIVE_WEBHOOK_URL` | `https://script.google.com/macros/s/AKfycbwx3SnQtb6gRSLmQK8hYRjcEToAZgHhOSw0FA8KTlX3p5P6K86KFZjxQr5h_dJkvBHh/exec` |

---

## 🔧 Google Apps Script, Drive & Sheet Setup Checklist

If photos are not appearing in Google Drive, check these settings in order:

### 1. Test Connection in the Web App
1. Open the app → tap **⚙️ Settings** (top-right).
2. Next to **Google Drive Webhook URL**, tap **⚡ Test Connection**.
3. A working deployment returns `✅ Connection Successful!` (`status: "online"`).

### 2. Google Apps Script Deployment Settings
Open your script project at [script.google.com](https://script.google.com/) (or via your Google Sheet → **Extensions → Apps Script**):
- **Script Code:** Paste `google-drive-webhook.gs` into `Code.gs` (verify `TARGET_FOLDER_ID` matches `1cLqyQTtGvfZ0pGPG5GXTKtwWXFtbtaSU`).
- **Deploy Settings (`Deploy → Manage deployments → Edit`):**
  - **Execute as:** `Me (your Google account)`
  - **Who has access:** `Anyone` *(critical — otherwise mobile uploads are blocked by Google sign-in)*
- **Deploy a New Version:** Saving `Code.gs` (`Ctrl+S`) does **not** update the live `/exec` endpoint. Always select **Version: New version → Deploy** after editing code.
- **Authorize Permissions:** Accept the Google Drive (`DriveApp`) permission prompt (`Review Permissions → Advanced → Allow`).

### 3. Google Drive Folder Permissions
- Ensure the Google account that deployed the Apps Script is the **Owner** or has **Editor** permission on Drive folder `1cLqyQTtGvfZ0pGPG5GXTKtwWXFtbtaSU`.

### 4. Saving Photo Links into Google Sheet / Form *(Optional)*
- **Option A (Sheet-bound Apps Script):** Deploy `google-drive-webhook.gs` from inside the Form's linked Google Sheet (**Extensions → Apps Script**). It will automatically append `[Timestamp, staffId, centerCode, lat, lon, acc, address, fileUrl]` via `SpreadsheetApp.getActiveSpreadsheet()`.
- **Option B (Google Form field):** Add a Short Answer question for the Photo URL to your Google Form, copy its `entry.XXXXXX` ID, and save it under **⚙️ Settings → Photo URL / Proof Entry ID** (`PHOTO_ENTRY_ID`).

---

## 🧪 Test / Simulation Mode & Browser Storage

- **Test Mode:** Append `?test=1` to the URL (or enable **Enable Simulation / Test Mode** in **⚙️ Settings**) to simulate GPS fixes (`30.820585, 75.171372`, `±4.8m`) and a simulated camera feed on desktop browsers.
- **Local Storage Keys Used:**
  - `verka_staff_profile` — Saved `staffId` and `centerCode`
  - `verka_gps_config` — User-customized settings overriding `DEFAULT_CONFIG`
  - `verka_gps_history` — Up to 20 recent audit log entries
  - `verka_offline_sync_queue` — Pending offline Drive uploads
- **IndexedDB:**
  - Database `VerkaFieldAuditDB` (v1), object store `audit_photos`

---

## 🚀 Redeploying to Netlify

1. Make any required edits in `verka-gps-tracker.html`.
2. Mirror the file to `index.html`:
   ```powershell
   Copy-Item -Path "verka-gps-tracker.html" -Destination "index.html" -Force
   ```
3. Open your site in the [Netlify Dashboard](https://app.netlify.com/) → **Deploys**.
4. Drag and drop the entire `Field staff web app` project folder into Netlify's deploy area.
5. Verify the live deployment at `https://storied-dango-9a0cac.netlify.app/`.
