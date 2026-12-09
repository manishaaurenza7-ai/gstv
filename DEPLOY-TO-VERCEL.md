# Deploy GST Books to Vercel (browser-only steps)

This is a static website. It has no build step, no server, and no database.
It stores records in the browser's localStorage on each device.

## Deploy using GitHub and Vercel

1. Sign in to GitHub and create a new repository (for example `gst-books`).
2. Choose **Add file → Upload files**.
3. Extract this ZIP on your computer, then upload the contents of the extracted folder
   (the `index.html`, `css` folder, `js` folder, and `vercel.json`) to the repository root.
   Do not upload only the ZIP file.
4. Commit the uploaded files.
5. Open Vercel and choose **Add New → Project**.
6. Import the `gst-books` GitHub repository.
7. Set Framework Preset to **Other**.
8. Leave Build Command, Install Command, and Output Directory empty/default.
   The site is served directly from the repository root.
9. Click **Deploy**.
10. Open the generated Vercel URL.

## No Neon settings are needed

Do not add `DATABASE_URL`, Neon API keys, or authentication secrets for this version.
This app does not connect to Neon or any other database.

## Data and access limitations

- Data is saved in the browser profile on the device where it is entered.
- Different staff members, browsers, and devices do not share data.
- The optional app lock is a local convenience lock, not server authentication or encryption.
- Download regular JSON backups from **Settings → Data & security**.
- Anyone with the URL can open the app unless you separately enable Vercel access protection.
- This version is not suitable as a shared multi-user accounting system without a backend and server-side authentication.

## Local test (optional)

Open `index.html` in a modern browser, or serve this folder with any static file server.
