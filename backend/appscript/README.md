# Water Vendo Google Apps Script Backend (`clasp`)

This folder contains the Google Apps Script Web App backend for the Water Vendo Google Sheet.

## Setup & Deploy with `clasp`

1. **Authenticate with Google:**
   ```bash
   npm run clasp:login
   ```
   *(Make sure the Apps Script API is enabled at https://script.google.com/home/usersettings)*

2. **Configure `backend/appscript/.clasp.json`** (ignored by Git):
   ```json
   {
     "scriptId": "YOUR_APPS_SCRIPT_ID",
     "rootDir": "."
   }
   ```

3. **Push code to Apps Script:**
   ```bash
   npm run clasp:push
   ```

4. **Set your secret PIN (recommended for public GitHub Pages):**
   - Open the script editor (`npm run clasp:open`) → **Project Settings** → **Script Properties**.
   - Add `API_PIN` with your chosen passcode.

5. **Deploy as a Web App:**
   - **Deploy** → **New deployment** (or **Manage deployments → Edit → New version**) → **Web app** → Execute as **Me**, Who has access **Anyone**.

6. **Connect to the Next.js Frontend:**
   - Paste your `/exec` Web App URL and `API_PIN` in the app's **Sheet Sync & Clasp** tab.
