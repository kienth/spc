# Water Vendo Google Apps Script Backend (`clasp`)

This folder contains the Google Apps Script Web App backend that connects directly to the Water Vendo Google Sheet (`1EegDYeVXwDKzxnYz1DZzAxCQbRO7sGQYsbe7AG-ig5k`).

## Setup & Deploy with `clasp`

1. **Authenticate with Google:**
   ```bash
   npx clasp login
   ```
   *(Make sure the Apps Script API is enabled at https://script.google.com/home/usersettings)*

2. **Create a new Apps Script project bound to the Google Sheet** (run from `backend/appscript`):
   ```bash
   cd backend/appscript
   clasp create --type sheets --title "SPC Water Vendo API" --parentId 1EegDYeVXwDKzxnYz1DZzAxCQbRO7sGQYsbe7AG-ig5k
   ```
   Or if you already have a Script ID, paste it into `backend/appscript/.clasp.json`.

3. **Push code to Apps Script:**
   ```bash
   npm run clasp:push
   ```

4. **Deploy as a Web App:**
   ```bash
   npm run clasp:deploy
   ```
   Or open the script editor with `npm run clasp:open` -> **Deploy** -> **New deployment** -> **Web app** -> Execute as **Me**, Who has access **Anyone**.

5. **Connect to the Next.js Frontend:**
   - Copy the deployed Web App URL (`https://script.google.com/macros/s/.../exec`).
   - Either paste it in the app's **Settings** tab (saved in browser localStorage) or set `NEXT_PUBLIC_APPS_SCRIPT_URL` in `.env.local` and GitHub Actions repository variables/secrets.
