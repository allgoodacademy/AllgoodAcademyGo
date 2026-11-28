// LOCAL TESTING ONLY. Insider imports this file only when the page is opened on localhost
// with ?emu=1 (see index.html); it is never loaded on allgoodacademy.com. It points the page
// at the Firebase emulators and adds a way to sign in there without a Google popup.
import { connectAuthEmulator, GoogleAuthProvider, signInWithCredential } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';
import { connectFirestoreEmulator } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';
import { connectFunctionsEmulator } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-functions.js';

export function connect({ auth, db, functions }) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
    if (functions) connectFunctionsEmulator(functions, '127.0.0.1', 5001);
    // The Auth emulator accepts an unsigned Google id token, so a test can be any account.
    window.__insiderSignIn = (email) => signInWithCredential(auth, GoogleAuthProvider.credential(JSON.stringify({ sub: 'emu-' + email, email, email_verified: true })));
}
