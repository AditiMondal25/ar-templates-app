import {
  GoogleAuthProvider,
  signInWithPopup,
  signInWithCredential,
  signOut,
  onAuthStateChanged
} from 'firebase/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db, isEmulatorMode } from './firebase.js';

export function getAllowedDomain() {
  return (import.meta.env.VITE_ALLOWED_EMAIL_DOMAIN || '').trim().toLowerCase();
}

export function isAllowedEmail(email) {
  if (!email) return false;
  const domain = getAllowedDomain();
  if (!domain) return false;
  return email.toLowerCase().endsWith(`@${domain}`);
}

export async function signInWithGoogle() {
  const provider = new GoogleAuthProvider();
  const domain = getAllowedDomain();
  if (domain) {
    provider.setCustomParameters({ hd: domain, prompt: 'select_account' });
  }
  const result = await signInWithPopup(auth, provider);
  if (!isAllowedEmail(result.user.email)) {
    await signOut(auth);
    throw new Error(`Only @${domain} Google accounts are permitted.`);
  }
  return result.user;
}

export async function signInEmulator(email, displayName) {
  if (!isEmulatorMode) {
    throw new Error('Emulator sign-in is only available in emulator mode.');
  }
  const cleanEmail = (email || '').trim();
  if (!cleanEmail) {
    throw new Error('Enter an email address for emulator sign-in.');
  }
  const tokenPayload = JSON.stringify({
    sub: cleanEmail.toLowerCase(),
    email: cleanEmail,
    email_verified: true,
    name: (displayName || '').trim() || cleanEmail.split('@')[0]
  });
  const cred = GoogleAuthProvider.credential(tokenPayload);
  const result = await signInWithCredential(auth, cred);
  if (!isAllowedEmail(result.user.email)) {
    await signOut(auth);
    throw new Error(`Only @${getAllowedDomain()} Google accounts are permitted.`);
  }
  return result.user;
}

export async function signOutUser() {
  await signOut(auth);
}

export async function syncUserDirectoryEntry(user) {
  if (!user) return;
  const ref = doc(db, 'users', user.uid);
  await setDoc(
    ref,
    {
      email: user.email || '',
      displayName: user.displayName || user.email?.split('@')[0] || '',
      updatedAt: serverTimestamp()
    },
    { merge: true }
  );
}

export function subscribeAuth(callback) {
  return onAuthStateChanged(auth, async (user) => {
    if (user && !isAllowedEmail(user.email)) {
      await signOut(auth);
      callback(null, `Only @${getAllowedDomain()} Google accounts are permitted.`);
      return;
    }
    callback(user, null);
  });
}
