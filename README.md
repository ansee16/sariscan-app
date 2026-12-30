# SariScan — Local-first MVP

**Tagline:** Scan Smart. Shop Better. Manage Easier.

This is a runnable, mobile-first Progressive Web App foundation. It prioritizes local persistence and honest feature boundaries rather than pretending that unconfigured cloud services are active.

## Included in this MVP

- Local workspace entry and profile name (not secure account authentication)
- IndexedDB persistence for product catalog, store profiles, shopping list, budgets, transactions and activity
- Household / Store mode switch
- Product registration, editing, deletion, barcode lookup and local product images
- Camera barcode scanning through the browser's native `BarcodeDetector` API where supported
- Manual barcode lookup fallback
- Store profiles, active store selection, basic checkout, payment/change calculation and stock deduction
- Shopping list and budget target storage
- Transaction history and dashboard totals based on saved transaction records
- English / Filipino language toggle for the main navigation and dashboard labels
- JSON data export
- Service worker and installable PWA manifest

## Not yet implemented (do not treat as production-ready)

1. **Real email/password authentication and password reset:** Firebase Authentication is not configured. The current “local workspace” is not an account and does not protect data from other people using the same browser profile.
2. **Cloud Firestore / Storage sync:** no Firebase project configuration or sync queue has been supplied. Data is device-local only.
3. **Online product lookup:** Open Food Facts integration is not included yet. The app never invents product facts; new barcodes must be registered manually.
4. **Full expense and purchase workflow, budget alerts, price comparison, advanced reports, inventory audit log, multi-user permissions and conflict resolution:** these are planned extensions, not completed features.
5. **Scanner compatibility:** `BarcodeDetector` support varies by browser/device. Manual barcode entry is always available. Camera access requires HTTPS or localhost.
6. **Store-specific product catalog:** this first MVP has a shared local product catalog with stock values, while transactions are associated with the active store. Separate per-store inventory tables are a next-stage requirement.

## Run locally

Because this app uses JavaScript modules and a service worker, do not open `index.html` directly as a `file://` URL.

### Option A — Python

1. Extract the ZIP.
2. Open a terminal in the `sariscan` folder.
3. Run:

   ```bash
   python -m http.server 8000
   ```

4. Open `http://localhost:8000` in a desktop browser.

### Option B — Node

```bash
npx serve .
```

Open the local URL printed by the command.

## Open on Android

For camera and PWA installation, deploy the folder to an HTTPS host (for example, a static hosting provider) or use a trusted HTTPS development tunnel. A phone opening a computer's `http://192.168...` address is not considered localhost and may be blocked from camera access.

1. Publish the project to an HTTPS host.
2. Open the HTTPS URL in Chrome on Android.
3. Allow camera permission when prompted.
4. Use the Scan tab. If the browser does not support `BarcodeDetector`, type the barcode manually.
5. To install, open Chrome's menu and choose **Install app** or **Add to Home screen** when offered.

## Firebase setup (future integration)

The current build intentionally does not pretend Firebase is connected. To add real accounts and cloud sync:

1. Create a Firebase project in the Firebase Console.
2. Register a Web App and copy its configuration.
3. Enable **Authentication → Email/Password**.
4. Enable **Cloud Firestore** and **Storage**.
5. Add the Firebase modular SDK and initialize it from environment-specific configuration (do not commit private service-account credentials).
6. Replace local workspace entry with `createUserWithEmailAndPassword`, `signInWithEmailAndPassword`, `sendPasswordResetEmail`, and `signOut`.
7. Scope every document and Storage path by `request.auth.uid`; write and test Firestore and Storage security rules before handling real user data.
8. Implement an explicit pending-write queue, server timestamps, record versioning, and conflict resolution. Do not overwrite newer server or local records silently.

A browser Firebase web config is not a secret, but security rules are mandatory. Never put service-account JSON or Admin SDK private keys in client-side code.

## Data and privacy

- Records and uploaded image data are stored in IndexedDB in the current browser profile.
- Clearing browser site data can delete the local records. Use **Settings → Export local data** for a JSON backup.
- This is an MVP for development and demonstration, not a validated accounting or inventory system.
- Use HTTPS in deployment.

## File structure

```text
sariscan/
├── index.html
├── style.css
├── app.js
├── database.js
├── scanner.js
├── manifest.json
├── service-worker.js
├── icons/
│   ├── icon-192.png
│   └── icon-512.png
└── README.md
```
