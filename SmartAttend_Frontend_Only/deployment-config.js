// Public configuration ONLY. Operator fills once before deploying; never include Gemini keys.
// A separate Firebase Spark project protects your friend's production database.
export const DEPLOYMENT = {
  siteUrl: 'https://krishnashukla074.github.io/smartattend-ai-beta/',
  workerUrl: 'https://smartattend-ai.krishnashukla61899.workers.dev',
  syncEnabled: false, // enable only after testing isolated Firestore rules and sync bugs
  firebase: null, // paste the NEW project's Firebase public web config object here
  googleClientId: '', // OAuth Web client ID, not OAuth client secret
};
