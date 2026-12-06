import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp
} from 'firebase/firestore';
import { db } from './firebase.js';
import { validateHttpsUrl } from './links.js';

export function subscribeClients(onUpdate) {
  const q = query(collection(db, 'clients'), orderBy('name', 'asc'));
  return onSnapshot(q, (snap) => {
    const clients = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    onUpdate(clients);
  });
}

export function subscribeTeamUsers(onUpdate) {
  const q = query(collection(db, 'users'), orderBy('displayName', 'asc'));
  return onSnapshot(q, (snap) => {
    const users = snap.docs.map((d) => ({ uid: d.id, ...d.data() }));
    onUpdate(users);
  });
}

export function sanitizeClientLinks(links) {
  const clean = [];
  for (const item of links || []) {
    const label = (item.label || '').trim();
    const url = (item.url || '').trim();
    if (!label && !url) continue;
    if (!label) throw new Error('Every client link must have a label.');
    const check = validateHttpsUrl(url);
    if (!check.valid) throw new Error(`Client link "${label}": ${check.error}`);
    clean.push({ label, url: check.url });
  }
  return clean;
}

export async function saveClient(clientId, data, currentUser) {
  const name = (data.name || '').trim();
  if (!name) throw new Error('Client / Company Name is required.');

  const cleanLinks = sanitizeClientLinks(data.links);
  const payload = {
    name,
    contact: (data.contact || '').trim(),
    email: (data.email || '').trim(),
    cc: (data.cc || '').trim(),
    street: (data.street || '').trim(),
    cityStateZip: (data.cityStateZip || '').trim(),
    accountType: data.accountType || 'Residential',
    tone: data.tone || 'Standard',
    paysBy: (data.paysBy || '').trim(),
    notes: (data.notes || '').trim(),
    assignedToUid: data.assignedToUid || '',
    assignedToEmail: data.assignedToEmail || '',
    assignedToName: data.assignedToName || '',
    links: cleanLinks,
    updatedAt: serverTimestamp(),
    updatedBy: currentUser?.uid || ''
  };

  if (clientId) {
    await updateDoc(doc(db, 'clients', clientId), payload);
    return clientId;
  }
  const ref = await addDoc(collection(db, 'clients'), payload);
  return ref.id;
}

export async function deleteClient(clientId) {
  if (!clientId) return;
  await deleteDoc(doc(db, 'clients', clientId));
}

export function getSuggestedTemplateIds(client) {
  if (!client) return [];
  const ids = new Set();
  if (client.accountType === 'Commercial') {
    ids.add(8);  // Commercial accounts: past due invoices attached
    ids.add(16); // Commercial accounts: 60 days past due with balance
  }
  if (client.accountType === 'Termite') {
    ids.add(9);  // Termite (Sentricon): customer considering cancelling
    ids.add(10); // Termite renewal: friendly payment reminder
    ids.add(11); // Voicemail: termite renewal past due
  }
  if (client.tone === 'Firm') {
    ids.add(3);  // 60 days past due
    ids.add(17); // Credit card declined: firm notice
  }
  return Array.from(ids);
}

export function getClientFillValues(client) {
  if (!client) return {};
  const fullAddr = [client.street, client.cityStateZip].filter(Boolean).join(', ');
  const values = {};
  if (client.contact || client.name) values['Name'] = client.contact || client.name;
  if (client.name || client.contact) values['Customer name'] = client.name || client.contact;
  if (fullAddr) {
    values['Service address'] = fullAddr;
    values['Address'] = fullAddr;
  }
  if (client.street) values['Street address'] = client.street;
  if (client.cityStateZip) values['City, State ZIP'] = client.cityStateZip;
  return values;
}

export function exportClientsToJson(clients) {
  const exportable = clients.map((c) => ({
    name: c.name || '',
    contact: c.contact || '',
    email: c.email || '',
    cc: c.cc || '',
    street: c.street || '',
    cityStateZip: c.cityStateZip || '',
    accountType: c.accountType || 'Residential',
    tone: c.tone || 'Standard',
    paysBy: c.paysBy || '',
    notes: c.notes || '',
    assignedToUid: c.assignedToUid || '',
    assignedToEmail: c.assignedToEmail || '',
    assignedToName: c.assignedToName || '',
    links: Array.isArray(c.links) ? c.links : []
  }));
  const blob = new Blob([JSON.stringify(exportable, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ar-clients-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function importClientsFromJson(file, currentUser) {
  const text = await file.text();
  const parsed = JSON.parse(text);
  if (!Array.isArray(parsed)) {
    throw new Error('JSON must be an array of client objects.');
  }
  let count = 0;
  for (const item of parsed) {
    if (!item || !item.name) continue;
    await saveClient(null, item, currentUser);
    count += 1;
  }
  return count;
}
