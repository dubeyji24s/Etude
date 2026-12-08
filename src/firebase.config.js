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
  apiKey: '', //            e.g. 'AIzaSyD…'
  authDomain: '', //        e.g. 'etude-maison.firebaseapp.com'
  projectId: '', //         e.g. 'etude-maison'
  storageBucket: '', //     e.g. 'etude-maison.firebasestorage.app'
  messagingSenderId: '', // e.g. '123456789012'
  appId: '', //             e.g. '1:123456789012:web:abc123…'
}

/*
 * After `firebase deploy --only functions` (see functions/README.md), paste the URL it prints for
 * findProduct here, e.g. 'https://us-central1-etude-maison.cloudfunctions.net/findProduct'.
 * Leave empty to hide the "Find this exact product" button.
 */
export const PRODUCT_FINDER_URL = ''
