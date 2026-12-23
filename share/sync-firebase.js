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

export const FIREBASE_CONFIG = null;
// Example of the shape, not to be filled in here:
// export const FIREBASE_CONFIG = {
//   apiKey: '...', authDomain: '<project>.firebaseapp.com', projectId: '<project>',
//   appId: '...',
// };

const SDK = 'https://www.gstatic.com/firebasejs/10.12.2';

let appP = null, authP = null, dbP = null;

async function load() {
  if (!appP) {
    appP = (async () => {
      const { initializeApp } = await import(`${SDK}/firebase-app.js`);
      return initializeApp(FIREBASE_CONFIG);
    })();
  }
  const app = await appP;
  if (!authP) authP = (async () => {
    const { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } = await import(`${SDK}/firebase-auth.js`);
    const auth = getAuth(app);
    return { auth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged };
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
    async signIn() {
      const { auth } = await load();
      const { GoogleAuthProvider, signInWithPopup } = auth;
      const res = await signInWithPopup(auth.auth, new GoogleAuthProvider());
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
