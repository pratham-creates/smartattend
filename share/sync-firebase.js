// The Firebase adapter. Nothing in here runs until a project is configured.
//
// His condition, 22 Dec: free only, no billing account, and nothing that can turn itself up to a
// paid plan. This adapter therefore uses the Firebase JS SDK only, never the Admin SDK, never a
// service account, and never anything that could enable Blaze. On the Spark plan a project with
// no billing account simply stops serving when a daily limit is reached, which is exactly the
// behaviour he asked for: sync pauses, the app says so, and nothing is charged.
//
// The config is deliberately empty in the repository. Fill it only from the project he creates,
// and remember the API key in a web app config is a public identifier, not a secret: the rules
// file is what protects the data.

// Shown in the sync card so a phone can be asked which build it is actually running.
export const SYNC_BUILD = 'v322';

export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyB8Trig6Ic-v9auIxsn9lwfr8YXAx5so6E',
  authDomain: 'smartattend-719.firebaseapp.com',
  projectId: 'smartattend-719',
  storageBucket: 'smartattend-719.firebasestorage.app',
  messagingSenderId: '943506987896',
  appId: '1:943506987896:web:089bb05ccaff94a673868d',
  measurementId: 'G-F2WN3XTJJ2',
};
// Example of the shape, not to be filled in here:
// export const FIREBASE_CONFIG = {
//   apiKey: '...', authDomain: '<project>.firebaseapp.com', projectId: '<project>',
//   appId: '...',
// };

const SDK = 'https://www.gstatic.com/firebasejs/10.12.2';

let appP = null, authP = null, dbP = null, redirectP = null;
// The return leg from Google can fail without a sound: the SDK hands back no account and, until
// now, the error that said why was thrown away. Both are kept so the card can say what happened
// instead of looking untouched, which is what made every round of this look like nothing at all.
let redirectErr = null, returnEmpty = false;
// The auth module once it is in memory, so the token exchange does not have to load it first.
let readyAuth = null;

// Google's own button is the whole sign-in path now. The popup and the redirect are both gone: his
// recordings showed the popup reporting nothing back, and a live round trip proved the redirect's
// return leg cannot read its helper storage from this origin, so it came back with no session and no
// error. The button hands back an ID token, Firebase exchanges it on this origin, and nothing here
// touches a helper domain or cross-site storage.
//
// The OAuth Web client ID from the Cloud project behind the Firebase project. It is a public
// identifier, not a secret. Its Authorized JavaScript origins must list the app's own origin,
// https://pratham-creates.github.io, or Google refuses to draw the button.
export const GOOGLE_CLIENT_ID = '943506987896-8idf0c6v85oaveqqs48rihqv30as3v3b.apps.googleusercontent.com';

const GIS_SRC = 'https://accounts.google.com/gsi/client';
let gisP = null;

// Loads Google's client library once. A failure is a value, not a silence: the card shows the plain
// sentence and this code underneath it, which is the thing every earlier attempt failed to do.
export function loadGis(win = globalThis) {
  if (gisP) return gisP;
  gisP = new Promise((resolve, reject) => {
    const done = () => {
      const id = win.google && win.google.accounts && win.google.accounts.id;
      if (id) resolve(id);
      else reject(Object.assign(new Error('Google sign-in did not start'), { code: 'gis/unavailable' }));
    };
    try {
      const s = win.document.createElement('script');
      s.src = GIS_SRC;
      s.async = true;
      s.defer = true;
      s.onload = done;
      s.onerror = () => reject(Object.assign(new Error('Could not load Google sign-in'), { code: 'gis/load-failed' }));
      win.document.head.appendChild(s);
    } catch (e) {
      reject(Object.assign(new Error('Could not load Google sign-in'), { code: 'gis/load-failed' }));
    }
    win.setTimeout(() => reject(Object.assign(new Error('Google sign-in did not load in time'), { code: 'gis/timeout' })), 12000);
  }).catch((e) => { gisP = null; throw e; });
  return gisP;
}

// True on the page Google sends the browser back to: Firebase puts its own parameters on the URL
// (apiKey and authType are the two that are always there). Nothing in the new path navigates, but
// this stays so a stale redirect landing from an older build still says what went wrong.
export function isReturnLeg(win = globalThis) {
  try {
    const s = String((win.location && win.location.search) || '');
    return /[?&]apiKey=/.test(s) && /[?&]authType=/.test(s);
  } catch (e) { return false; }
}

async function load() {
  if (!appP) {
    appP = (async () => {
      const { initializeApp } = await import(`${SDK}/firebase-app.js`);
      return initializeApp(FIREBASE_CONFIG);
    })();
  }
  const app = await appP;
  if (!authP) authP = (async () => {
    const { getAuth, GoogleAuthProvider, signInWithCredential, getRedirectResult, signOut, onAuthStateChanged } = await import(`${SDK}/firebase-auth.js`);
    const auth = getAuth(app);
    // The return leg of a redirect sign-in only finishes when getRedirectResult is called on the
    // page that lands back from Google, so it runs as soon as the SDK loads. A rejection here is
    // not something the student needs to see: it only means there was no redirect to finish.
    redirectP = getRedirectResult(auth).then((res) => {
      if (res && res.user) globalThis.__saAuthUser = res.user;
      return res || null;
    }).catch((e) => {
      redirectErr = { code: String((e && e.code) || ''), message: String((e && e.message) || '') };
      return null;
    }).then((res) => {
      // Firebase's own parameters on the URL mean this page is the leg coming back from Google.
      // If no account came with it, that is the failure, and it has to be visible.
      if (!res && !globalThis.__saAuthUser && isReturnLeg()) returnEmpty = true;
      return res;
    });
    readyAuth = { auth, GoogleAuthProvider, signInWithCredential, getRedirectResult, signOut, onAuthStateChanged };
    return readyAuth;
  })();
  if (!dbP) dbP = (async () => {
    const { getFirestore, doc, runTransaction } = await import(`${SDK}/firebase-firestore.js`);
    return { db: getFirestore(app), doc, runTransaction };
  })();
  return { auth: await authP, db: await dbP };
}

// Reads the session Firebase keeps on this device, without loading the SDK and without the network.
// Its answer is provisional by design: the app shows it, but nothing is pushed to Firestore on the
// strength of it, and the SDK's own auth state replaces it the moment the SDK loads.
export function probeSession() {
  return new Promise((resolve) => {
    let settled = false;
    const done = (v) => { if (!settled) { settled = true; resolve(v); } };
    try {
      if (!FIREBASE_CONFIG || !FIREBASE_CONFIG.projectId) return done(null);
      if (typeof indexedDB === 'undefined') return done(null);
      // Never create the database just to look: a browser that has not signed in has none.
      const look = () => {
        let req;
        try { req = indexedDB.open('firebaseLocalStorageDb'); } catch (e) { return done(null); }
        req.onerror = () => done(null);
        req.onblocked = () => done(null);
        req.onsuccess = () => {
          const db = req.result;
          try {
            if (!db.objectStoreNames.contains('firebaseLocalStorage')) { db.close(); return done(null); }
            const tx = db.transaction('firebaseLocalStorage', 'readonly');
            const all = tx.objectStore('firebaseLocalStorage').getAll();
            all.onerror = () => { try { db.close(); } catch (e) {} done(null); };
            all.onsuccess = () => {
              const rows = all.result || [];
              try { db.close(); } catch (e) {}
              for (const r of rows) {
                const k = String((r && r.fbase_key) || '');
                const v = r && r.value;
                if (k.indexOf('firebase:authUser:') === 0 && v && v.uid) {
                  return done({ uid: v.uid, email: v.email || '', displayName: v.displayName || '' });
                }
              }
              done(null);
            };
          } catch (e) { try { db.close(); } catch (x) {} done(null); }
        };
      };
      if (indexedDB.databases) {
        indexedDB.databases().then((list) => {
          const has = (list || []).some((d) => d && d.name === 'firebaseLocalStorageDb');
          if (!has) return done(null);
          look();
        }).catch(() => look());
      } else { look(); }
      setTimeout(() => done(null), 2000);
    } catch (e) { done(null); }
  });
}

export function firebaseAdapter() {
  const configured = () => !!FIREBASE_CONFIG && !!FIREBASE_CONFIG.projectId;
  // The SDK is fetched on demand now: on a sign-in tap, or when a session is already on the device
  // and a sync is about to start. See probeSession below for how that is decided without the SDK.
  return {
    isConfigured: configured,
    // Is this page the leg coming back from a Google redirect? Then the SDK has to load to finish it.
    isReturnLeg,
    // Answers "is a session already stored on this device?" from IndexedDB, which is the same store
    // the SDK reads. No network, no SDK, no writes. A browser that has never signed in has no
    // database at all, so the answer is null without creating one.
    probeSession,
    currentUser() {
      if (!configured()) return null;
      // The SDK keeps the signed-in user in IndexedDB; read it synchronously once loaded.
      try { return globalThis.__saAuthUser || null; } catch (e) { return null; }
    },
    // Resolves once the SDK has loaded and any redirect return has been handled, with the account
    // it found or null. The app calls this on start so a redirect sign-in finishes by itself.
    async ready() {
      try { await load(); if (redirectP) await redirectP; } catch (e) {}
      return globalThis.__saAuthUser || null;
    },
    // Did the leg back from Google land with no account? The card uses this to say so plainly.
    returnBroke() { return !!returnEmpty; },
    // What the SDK said about it, when it said anything.
    returnProblem() { return redirectErr; },
    // The one sign-in call the app makes now. Google's button already produced this token; Firebase
    // verifies it and keeps the session on this origin, in the same store the app has always used.
    async signInWithGoogleIdToken(idToken) {
      const auth = readyAuth || (await load(), readyAuth);
      const credential = auth.GoogleAuthProvider.credential(idToken);
      const res = await auth.signInWithCredential(auth.auth, credential);
      globalThis.__saAuthUser = res.user;
      return res.user;
    },
    // Draws Google's button into the card and hands each credential to onToken. FedCM is switched on
    // so the browser shows the account chooser itself, with no third-party cookies involved; where
    // FedCM is not supported Google's library falls back to its own flow.
    async mountGoogleButton(el, onToken, theme) {
      if (!el) return { ok: false, reason: 'no-slot' };
      if (!GOOGLE_CLIENT_ID) return { ok: false, reason: 'no-client-id' };
      try {
        const gis = await loadGis();
        gis.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: (res) => { try { onToken((res && res.credential) || ''); } catch (e) {} },
          ux_mode: 'popup',
          use_fedcm_for_button: true,
          auto_select: false,
          cancel_on_tap_outside: true,
          itp_support: true,
        });
        el.innerHTML = '';
        // One treatment in both themes: Google's white pill with its dark label. His call, 25 Dec: the
        // white button stays in night too. The white canvas around it is masked away in CSS instead.
        gis.renderButton(el, { type: 'standard', theme: 'outline', size: 'large', text: 'continue_with', shape: 'pill', logo_alignment: 'left', width: 260 });
        // A client ID Google will not accept for this origin leaves the slot empty, which would be
        // the one outcome this whole card exists to avoid. So the empty slot is a failure with a code.
        for (let i = 0; i < 15 && !el.firstChild; i++) await new Promise((r) => setTimeout(r, 100));
        if (!el.firstChild) return { ok: false, reason: 'load', code: 'gis/no-button', message: 'Google did not draw its button for this client ID or this origin' };
        return { ok: true };
      } catch (e) {
        return { ok: false, reason: 'load', code: String((e && e.code) || 'gis/error'), message: String((e && e.message) || '') };
      }
    },
    async signOut() {
      const { auth } = await load();
      await auth.signOut(auth.auth);
      globalThis.__saAuthUser = null;
    },
    async observe(cb) {
      const { auth } = await load();
      auth.onAuthStateChanged(auth.auth, (u) => { globalThis.__saAuthUser = u || null; try { cb(u || null); } catch (e) {} });
    },
    // One transaction: read the document, let the app decide what to write, write it atomically.
    // Firestore retries the whole callback if another phone wrote in between, so the decision is
    // always made against the revision that is actually current.
    async transact(uid, plan) {
      const { db } = await load();
      const ref = db.doc(db.db, 'users', uid);
      const tref = db.doc(db.db, 'tombstones', uid);
      let seen = null;
      await db.runTransaction(db.db, async (tx) => {
        const snap = await tx.get(ref);
        const tsnap = await tx.get(tref);
        seen = {
          remote: snap.exists()
            ? { exists: true, rev: Number((snap.data() || {}).rev) || 0, updatedAt: Number((snap.data() || {}).updatedAt) || 0, state: (snap.data() || {}).state || null }
            : { exists: false, rev: 0, updatedAt: 0, state: null },
          tombstone: tsnap.exists() ? { deletedAt: Number((tsnap.data() || {}).deletedAt) || 0 } : null,
        };
        const out = plan(seen) || {};
        if (out.tombstone === 'set') tx.set(tref, out.tombstoneData || { v: 1, deletedAt: Date.now() });
        else if (out.tombstone === 'clear') tx.delete(tref);
        if (out.deleteDoc) tx.delete(ref);
        else if (out.doc) tx.set(ref, out.doc);
      });
      return seen;
    },

  };
}
