/* =============================================================================
 * ✦ PASTE YOUR FIREBASE KEYS HERE ✦
 *
 * Firebase console → ⚙ Project settings → General → "Your apps" → Web app (</>) → SDK setup and
 * configuration → "Config". Copy each value between the quotes below.
 *
 * These web keys are safe to keep in your site's code: they only identify your project. What
 * protects your members is Firebase itself (Authentication settings + Authorized domains), and
 * the product finder checks every request comes from a signed-in member.
 * ========================================================================== */

export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyAJn7sRuqe0HK0I1x9B5VwVNjbWCiTN9is',
  authDomain: 'alpha-trend-22a9b.firebaseapp.com',
  projectId: 'alpha-trend-22a9b',
  storageBucket: 'alpha-trend-22a9b.firebasestorage.app',
  messagingSenderId: '672996199244',
  appId: '1:672996199244:web:b468d966d1a7869bb41de9',
}

/* The Étude website's own server finds products; this stays empty (the old Cloud Function is not used). */
export const PRODUCT_FINDER_URL = ''
