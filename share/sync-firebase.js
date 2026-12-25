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

// Safari on iPhone blocks the popup, and an installed home-screen copy has no browser tab to come
// back to, so those get the redirect flow instead. Desktop keeps the popup, which signs in without
// reloading the app. When the device cannot be read, redirect is the safe answer: it is the flow
// that cannot be blocked.
export function preferRedirect(nav = globalThis.navigator, win = globalThis) {
  try {
    const ua = String((nav && nav.userAgent) || '');
    const iOS = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && (Number(nav.maxTouchPoints) || 0) > 1);
    const mobile = iOS || /Android|Mobile/.test(ua);
    const standalone = (nav && nav.standalone === true) || !!(win && win.matchMedia && win.matchMedia('(display-mode: standalone)').matches);
    return !!(mobile || standalone);
  } catch (e) { return true; }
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
    const { getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, signOut, onAuthStateChanged } = await import(`${SDK}/firebase-auth.js`);
    const auth = getAuth(app);
    // The return leg of a redirect sign-in only finishes when getRedirectResult is called on the
    // page that lands back from Google, so it runs as soon as the SDK loads. A rejection here is
    // not something the student needs to see: it only means there was no redirect to finish.
    redirectP = getRedirectResult(auth).then((res) => {
      if (res && res.user) globalThis.__saAuthUser = res.user;
      return res || null;
    }).catch(() => null);
    return { auth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, signOut, onAuthStateChanged };
  })();
  if (!dbP) dbP = (async () => {
    const { getFirestore, doc, runTransaction } = await import(`${SDK}/firebase-firestore.js`);
    return { db: getFirestore(app), doc, runTransaction };
  })();
  return { auth: await authP, db: await dbP };
}

export function firebaseAdapter() {
  const configured = () => !!FIREBASE_CONFIG && !!FIREBASE_CONFIG.projectId;
  return {
    isConfigured: configured,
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
    async signIn() {
      const { auth } = await load();
      const { GoogleAuthProvider, signInWithPopup, signInWithRedirect } = auth;
      const provider = new GoogleAuthProvider();
      if (preferRedirect()) {
        // The page leaves for Google here and comes back to a fresh load, so there is no account
        // to hand back yet; getRedirectResult picks it up on the way in.
        await signInWithRedirect(auth.auth, provider);
        return { redirect: true };
      }
      const res = await signInWithPopup(auth.auth, provider);
      globalThis.__saAuthUser = res.user;
      return res.user;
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
