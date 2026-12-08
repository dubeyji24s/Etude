# Étude on Firebase: step by step

You need: a Google account, Node 20+, and (for the product finder) Firebase's pay-as-you-go **Blaze** plan. Blaze has a free monthly allowance, so a small site usually pays $0; set a budget alert anyway.

## 1. Create the project (2 minutes, in the browser)
1. https://console.firebase.google.com → **Add project** → name it (e.g. `etude-maison`).
2. **Build → Authentication → Get started** → enable **Email/Password** and **Google**.
3. **⚙ Project settings → General → Your apps → Web (</>)** → register the app → copy the config.
4. Paste the values into **`src/firebase.config.js`**, and your project id into **`.firebaserc`**.

## 2. Install the Firebase tools (once, on your computer)
```
npm install -g firebase-tools
firebase login
```

## 3. Publish the site
```
npm install
npm run build
firebase deploy --only hosting
```
Your site is live at `https://<project-id>.web.app`. Its domain is already an authorized sign-in domain; add any custom domain under Authentication → Settings → Authorized domains.

## 4. Turn on the exact-product finder (optional)
1. Get a free key at https://serper.dev (2,500 free searches, no card).
2. Upgrade the Firebase project to **Blaze** (Cloud Functions need it).
3. Store the key as a secret and deploy:
```
firebase functions:secrets:set SERPER_KEY
cd functions && npm install && cd ..
firebase deploy --only functions
```
4. Copy the `findProduct` URL it prints into `PRODUCT_FINDER_URL` in `src/firebase.config.js`, then `npm run build && firebase deploy --only hosting`.

Members now see **Find this exact product** on every item card: real listings with brand and size, cheapest first, and the exact Amazon product (with your affiliate tag) when Google finds it. No prices are displayed.

## Claude artifact preview
`npm run build:artifact` builds the preview used for the Claude artifact: no Firebase code, preview sign-in only.
