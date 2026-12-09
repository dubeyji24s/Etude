/* =============================================================================
 * Membership (sign in / create account / Google) — Firebase Authentication.
 *
 * To go live:
 *   1. Firebase console → create a project → Authentication → enable "Email/Password" and "Google".
 *   2. Paste the web app config into src/firebase.config.js.
 *   3. Authentication → Settings → Authorized domains → add the domain you host the site on.
 *   4. `npm run build` and host `dist/` (Firebase Hosting: `firebase deploy --only hosting`).
 *
 * Without those keys the build contains no Firebase code and runs in PREVIEW mode: the sign-in
 * screens work, but a "membership" is only a local profile in this browser (no password is ever
 * stored). A published Claude artifact cannot reach Firebase's servers, so it always runs in
 * preview mode; the real login works on your own hosted site.
 *
 * Age: members must be 18+. Date of birth is asked at sign-up (and after a first Google sign-in,
 * since Google does not share it), and is kept in this browser only.
 * ========================================================================== */

import { FIREBASE_CONFIG } from './firebase.config.js'

const env = import.meta.env
/** Keys from src/firebase.config.js, or from a .env file (VITE_FIREBASE_*) if you prefer. */
const CFG = {
  apiKey: env.VITE_FIREBASE_API_KEY || FIREBASE_CONFIG.apiKey,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || FIREBASE_CONFIG.authDomain,
  projectId: env.VITE_FIREBASE_PROJECT_ID || FIREBASE_CONFIG.projectId,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || FIREBASE_CONFIG.storageBucket,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || FIREBASE_CONFIG.messagingSenderId,
  appId: env.VITE_FIREBASE_APP_ID || FIREBASE_CONFIG.appId,
}
/** `npm run build:artifact` sets VITE_ARTIFACT: the Claude artifact cannot reach Firebase, so it stays in preview. */
export const AUTH_LIVE = env.VITE_ARTIFACT ? false : !!CFG.apiKey

const LOCAL_KEY = 'etude.member'
const AGE_KEY = 'etude.member.dob'

export function ageFrom(dob) {
  const d = new Date(dob)
  if (Number.isNaN(d.getTime())) return -1
  const now = new Date()
  let a = now.getFullYear() - d.getFullYear()
  const m = now.getMonth() - d.getMonth()
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) a--
  return a
}
const store = {
  get: (k) => {
    try {
      return JSON.parse(localStorage.getItem(k) || 'null')
    } catch {
      return null
    }
  },
  set: (k, v) => {
    try {
      if (v == null) localStorage.removeItem(k)
      else localStorage.setItem(k, JSON.stringify(v))
    } catch {
      /* storage blocked: the session lasts until the tab closes */
    }
  },
}
const dobs = () => store.get(AGE_KEY) || {}
export const saveDob = (uid, dob) => store.set(AGE_KEY, { ...dobs(), [uid]: dob })
export const dobOf = (uid) => dobs()[uid] || null

const friendly = (e) => {
  const c = e?.code || ''
  if (c.includes('invalid-credential') || c.includes('wrong-password') || c.includes('user-not-found')) return 'That email and password do not match.'
  if (c.includes('email-already-in-use')) return 'An account with this email already exists. Sign in instead.'
  if (c.includes('weak-password')) return 'Choose a password of at least 8 characters.'
  if (c.includes('invalid-email')) return 'That email address does not look right.'
  if (c.includes('popup-closed')) return 'The Google window was closed before signing in.'
  if (c.includes('popup-blocked')) return 'Your browser blocked the Google window. Allow pop-ups and try again.'
  if (c.includes('too-many-requests')) return 'Too many attempts. Please wait a moment.'
  if (c.includes('network')) return 'No connection. Check your internet and try again.'
  return e?.message || 'Something went wrong. Please try again.'
}

let fb = null
async function firebase() {
  if (import.meta.env.VITE_ARTIFACT) return null // lets the artifact build drop the Firebase SDK entirely
  if (!AUTH_LIVE) return null
  if (!fb) {
    const [{ initializeApp }, auth] = await Promise.all([import('firebase/app'), import('firebase/auth')])
    const app = initializeApp(CFG)
    fb = { auth: auth.getAuth(app), m: auth }
    // Signed out on another page of the site (/edit): sign the studio out too.
    if (/[?&]signout=1\b/.test(location.search)) {
      await auth.signOut(fb.auth).catch(() => {})
      history.replaceState(null, '', location.pathname + location.hash)
    }
  }
  return fb
}
const toMember = (u) => (u ? { uid: u.uid, name: u.displayName || (u.email || '').split('@')[0], email: u.email || '', provider: u.providerData?.[0]?.providerId === 'google.com' ? 'google' : 'email' } : null)

/** Subscribe to the signed-in member (null when signed out). Returns an unsubscribe function. */
export function watchMember(cb) {
  if (!AUTH_LIVE) {
    cb(store.get(LOCAL_KEY))
    return () => {}
  }
  let off = () => {}
  let live = true
  firebase().then((f) => {
    if (live)
      off = f.m.onAuthStateChanged(f.auth, (u) => {
        cb(toMember(u))
        if (u) siteSession(u)
      })
  })
  return () => {
    live = false
    off()
  }
}

export async function signUp({ name, email, password, dob }) {
  if (ageFrom(dob) < 18) throw new Error('You must be 18 or older to join Étude.')
  if (!AUTH_LIVE) {
    const m = { uid: `preview-${Date.now().toString(36)}`, name: name || email.split('@')[0], email, provider: 'preview' }
    store.set(LOCAL_KEY, m)
    saveDob(m.uid, dob)
    return m
  }
  const f = await firebase()
  try {
    const cred = await f.m.createUserWithEmailAndPassword(f.auth, email, password)
    if (name) await f.m.updateProfile(cred.user, { displayName: name })
    saveDob(cred.user.uid, dob)
    siteSession(cred.user, true)
    return { ...toMember(cred.user), name: name || toMember(cred.user).name }
  } catch (e) {
    throw new Error(friendly(e))
  }
}

export async function signIn({ email, password }) {
  if (!AUTH_LIVE) {
    const m = store.get(LOCAL_KEY)
    if (m && m.email.toLowerCase() === email.toLowerCase()) return m
    const n = { uid: `preview-${Date.now().toString(36)}`, name: email.split('@')[0], email, provider: 'preview' }
    store.set(LOCAL_KEY, n)
    return n
  }
  const f = await firebase()
  try {
    return toMember((await f.m.signInWithEmailAndPassword(f.auth, email, password)).user)
  } catch (e) {
    throw new Error(friendly(e))
  }
}

export async function signInWithGoogle() {
  if (!AUTH_LIVE) throw new Error('Google sign-in switches on once Firebase is connected. In this preview, continue with email.')
  const f = await firebase()
  try {
    return toMember((await f.m.signInWithPopup(f.auth, new f.m.GoogleAuthProvider())).user)
  } catch (e) {
    throw new Error(friendly(e))
  }
}

export async function resetPassword(email) {
  if (!AUTH_LIVE) throw new Error('Password emails switch on once Firebase is connected.')
  const f = await firebase()
  try {
    await f.m.sendPasswordResetEmail(f.auth, email)
  } catch (e) {
    throw new Error(friendly(e))
  }
}

/* On the Étude website: the same Firebase sign-in also opens the site's own member session, so Shorts, The Edit and
 * Louis (served by the site's server) know the member too. Silent when there is no server (artifact / local preview). */
const SITE_HEADERS = { 'Content-Type': 'application/json', 'X-Requested-With': 'Etude' }
let sessionFor = ''
async function siteSession(u, force) {
  if (sessionFor === u.uid && !force) return
  sessionFor = u.uid
  try {
    const me = force ? null : await fetch('/api/me', { headers: SITE_HEADERS, credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null))
    if (me?.authenticated) return
    const dob = dobOf(u.uid)
    const age = dob ? ageFrom(dob) : undefined
    await fetch('/api/auth/firebase', { method: 'POST', headers: SITE_HEADERS, credentials: 'same-origin', body: JSON.stringify({ idToken: await u.getIdToken(), name: u.displayName || '', age: age > 0 ? age : undefined }) })
  } catch {
    sessionFor = ''
  }
}

export async function signOut() {
  sessionFor = ''
  fetch('/api/auth/logout', { method: 'POST', headers: SITE_HEADERS, credentials: 'same-origin' }).catch(() => {})
  if (!AUTH_LIVE) return store.set(LOCAL_KEY, null)
  const f = await firebase()
  await f.m.signOut(f.auth)
}

/** A fresh ID token for the signed-in member (sent to the product finder), or null. */
export async function idToken() {
  if (!AUTH_LIVE) return null
  const f = await firebase()
  return f.auth.currentUser ? f.auth.currentUser.getIdToken() : null
}

/** Preview mode only: keep the local profile in sync after the age step. */
export const touchPreview = (m) => !AUTH_LIVE && store.set(LOCAL_KEY, m)
