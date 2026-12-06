import {
  collection,
  addDoc,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp
} from 'firebase/firestore';
import { db } from './firebase.js';

export function validateHttpsUrl(rawUrl) {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed.toLowerCase().startsWith('https://')) {
    return { valid: false, error: 'URL must start with https://' };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' || !parsed.hostname) {
      return { valid: false, error: 'Enter a valid https:// URL.' };
    }
    return { valid: true, url: parsed.toString() };
  } catch {
    return { valid: false, error: 'Enter a valid https:// URL.' };
  }
}

export function subscribePersonalLinks(uid, onUpdate) {
  const q = query(collection(db, 'users', uid, 'links'), orderBy('createdAt', 'asc'));
  return onSnapshot(q, (snap) => {
    const links = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    onUpdate(links);
  });
}

export async function addPersonalLink(uid, label, url) {
  const cleanLabel = (label || '').trim();
  if (!cleanLabel) throw new Error('Link label is required.');
  const check = validateHttpsUrl(url);
  if (!check.valid) throw new Error(check.error);

  await addDoc(collection(db, 'users', uid, 'links'), {
    label: cleanLabel,
    url: check.url,
    createdAt: serverTimestamp()
  });
}

export async function deletePersonalLink(uid, linkId) {
  await deleteDoc(doc(db, 'users', uid, 'links', linkId));
}

export function insertLinksBeforeSignOff(bodyText, selectedLinks) {
  if (!selectedLinks || selectedLinks.length === 0) return bodyText;
  const lines = selectedLinks.map((l) => `${l.label}: ${l.url}`).join('\n');
  const signOffRegex = /\n\n(Sincerely,|Thank you,|Warm regards,|Best regards,|Kind Regards,)/;
  const match = bodyText.match(signOffRegex);
  if (match && match.index !== undefined) {
    return (
      bodyText.slice(0, match.index) +
      '\n\n' +
      lines +
      bodyText.slice(match.index)
    );
  }
  const lastParaIdx = bodyText.lastIndexOf('\n\n');
  if (lastParaIdx > 0) {
    return (
      bodyText.slice(0, lastParaIdx) +
      '\n\n' +
      lines +
      bodyText.slice(lastParaIdx)
    );
  }
  return `${bodyText}\n\n${lines}`;
}
