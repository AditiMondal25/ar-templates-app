import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db, isEmulatorMode } from './firebase.js';
import {
  subscribeAuth,
  signInWithGoogle,
  signInEmulator,
  signOutUser,
  syncUserDirectoryEntry
} from './auth.js';
import { initTheme } from './theme.js';
import { TEMPLATES } from './templates.js';
import {
  subscribeClients,
  subscribeTeamUsers,
  saveClient,
  deleteClient,
  getSuggestedTemplateIds,
  getClientFillValues,
  exportClientsToJson,
  importClientsFromJson
} from './clients.js';
import {
  subscribePersonalLinks,
  addPersonalLink,
  deletePersonalLink,
  validateHttpsUrl
} from './links.js';
import {
  EXCEL_FIELDS,
  getDefaultMonthLabel,
  getRememberedSheetType,
  saveRememberedSheetType,
  saveMappingForType,
  parseSpreadsheetFile,
  autoDetectColumns,
  storeParsedSheet,
  listLoadedSheets,
  removeLoadedSheet,
  clearAllLoadedSheets
} from './excel.js';
import { createTemplateRenderer } from './render.js';

initTheme();

// DOM elements
const authGate = document.getElementById('auth-gate');
const appShell = document.getElementById('app-shell');
const googleSigninBtn = document.getElementById('google-signin-btn');
const authErrorEl = document.getElementById('auth-error');
const emulatorSigninBox = document.getElementById('emulator-signin-box');
const emuEmailInput = document.getElementById('emu-email');
const emuNameInput = document.getElementById('emu-name');
const emuSigninBtn = document.getElementById('emu-signin-btn');
const signoutBtn = document.getElementById('signout-btn');
const userEmailLabel = document.getElementById('user-email-label');

const senderNameInput = document.getElementById('sender-name');
const senderTitleInput = document.getElementById('sender-title');
const templateSearchInput = document.getElementById('template-search');
const toneChips = document.getElementById('tone-chips');

const scopeMyBtn = document.getElementById('scope-my');
const scopeAllBtn = document.getElementById('scope-all');
const clientSelect = document.getElementById('client-select');
const newClientBtn = document.getElementById('new-client-btn');
const editClientBtn = document.getElementById('edit-client-btn');
const clearClientBtn = document.getElementById('clear-client-btn');
const exportClientsBtn = document.getElementById('export-clients-btn');
const importClientsInput = document.getElementById('import-clients-input');
const selectedClientSummary = document.getElementById('selected-client-summary');
const suggestedBox = document.getElementById('suggested-templates-box');

const clientForm = document.getElementById('client-form');
const clientFormTitle = document.getElementById('client-form-title');
const cfName = document.getElementById('cf-name');
const cfContact = document.getElementById('cf-contact');
const cfEmail = document.getElementById('cf-email');
const cfCc = document.getElementById('cf-cc');
const cfStreet = document.getElementById('cf-street');
const cfCsz = document.getElementById('cf-csz');
const cfType = document.getElementById('cf-type');
const cfTone = document.getElementById('cf-tone');
const cfPaysby = document.getElementById('cf-paysby');
const cfAssigned = document.getElementById('cf-assigned');
const cfNotes = document.getElementById('cf-notes');
const cfAddLinkBtn = document.getElementById('cf-add-link-btn');
const cfLinksList = document.getElementById('cf-links-list');
const cfLinkErr = document.getElementById('cf-link-err');
const cfCancelBtn = document.getElementById('cf-cancel-btn');
const cfDeleteBtn = document.getElementById('cf-delete-btn');

const togglePersonalLinksBtn = document.getElementById('toggle-personal-links');
const personalLinksBody = document.getElementById('personal-links-body');
const personalLinkForm = document.getElementById('personal-link-form');
const plLabelInput = document.getElementById('pl-label');
const plUrlInput = document.getElementById('pl-url');
const plErrEl = document.getElementById('pl-err');
const personalLinksList = document.getElementById('personal-links-list');

const excelSheetTypeInput = document.getElementById('excel-sheet-type');
const excelSheetMonthInput = document.getElementById('excel-sheet-month');
const excelFileInput = document.getElementById('excel-file-input');
const excelStatusEl = document.getElementById('excel-status');
const excelErrEl = document.getElementById('excel-err');
const excelSheetsList = document.getElementById('excel-sheets-list');
const clearAllSheetsBtn = document.getElementById('clear-all-sheets-btn');
const excelMappingBox = document.getElementById('excel-mapping-box');
const mappingSheetTypeEl = document.getElementById('mapping-sheet-type');
const mappingFieldsEl = document.getElementById('mapping-fields');
const mappingSaveBtn = document.getElementById('mapping-save-btn');
const mappingCancelBtn = document.getElementById('mapping-cancel-btn');

// App state
let currentUser = null;
let allClients = [];
let teamUsers = [];
let personalLinks = [];
let clientScope = 'all'; // 'my' | 'all'
let selectedClientId = '';
let editingClientId = null;
let draftClientLinks = [];
let toneFilter = 'All';
let searchQuery = '';
let pendingExcelImport = null;

let unsubClients = null;
let unsubTeam = null;
let unsubLinks = null;

function getSenderSig() {
  const name = senderNameInput.value.trim() || currentUser?.displayName || 'Accounts Receivable';
  const title = senderTitleInput.value.trim() || 'Accounts Receivable';
  return `${name}\n${title}\nSuburban Pest Control`;
}

function getSelectedClient() {
  return allClients.find((c) => c.id === selectedClientId) || null;
}

const renderer = createTemplateRenderer({
  navEl: document.getElementById('nav'),
  listEl: document.getElementById('list'),
  getSenderSig,
  getSelectedClient,
  getPersonalLinks: () => personalLinks,
  getClientFill: () => getClientFillValues(getSelectedClient()),
  getSuggestedIds: () => getSuggestedTemplateIds(getSelectedClient()),
  getSearchQuery: () => searchQuery,
  getToneFilter: () => toneFilter
});

// Auth handlers
if (isEmulatorMode) {
  emulatorSigninBox.hidden = false;
}

googleSigninBtn.addEventListener('click', async () => {
  authErrorEl.hidden = true;
  try {
    await signInWithGoogle();
  } catch (err) {
    authErrorEl.textContent = err.message || 'Sign-in failed.';
    authErrorEl.hidden = false;
  }
});

emuSigninBtn.addEventListener('click', async () => {
  authErrorEl.hidden = true;
  try {
    await signInEmulator(emuEmailInput.value, emuNameInput.value);
  } catch (err) {
    authErrorEl.textContent = err.message || 'Emulator sign-in failed.';
    authErrorEl.hidden = false;
  }
});

signoutBtn.addEventListener('click', () => signOutUser());

subscribeAuth(async (user, errMsg) => {
  if (unsubClients) { unsubClients(); unsubClients = null; }
  if (unsubTeam) { unsubTeam(); unsubTeam = null; }
  if (unsubLinks) { unsubLinks(); unsubLinks = null; }

  currentUser = user;
  if (!user) {
    authGate.hidden = false;
    appShell.hidden = true;
    if (errMsg) {
      authErrorEl.textContent = errMsg;
      authErrorEl.hidden = false;
    }
    return;
  }

  authGate.hidden = true;
  appShell.hidden = false;
  authErrorEl.hidden = true;
  userEmailLabel.textContent = user.email || '';
  initExcelPanel();

  await syncUserDirectoryEntry(user);
  await loadUserSenderProfile(user);

  unsubTeam = subscribeTeamUsers((users) => {
    teamUsers = users;
    renderAssignedDropdown();
  });

  unsubClients = subscribeClients((clients) => {
    allClients = clients;
    renderClientPicker();
    renderSelectedClientInfo();
    renderer.refreshAllPreviewsAndPickers();
    renderer.renderList();
  });

  unsubLinks = subscribePersonalLinks(user.uid, (links) => {
    personalLinks = links;
    renderPersonalLinksList();
    renderer.refreshAllPreviewsAndPickers();
  });
});

async function loadUserSenderProfile(user) {
  const ref = doc(db, 'users', user.uid);
  const snap = await getDoc(ref);
  const data = snap.exists() ? snap.data() : {};
  senderNameInput.value = data.displayName || user.displayName || '';
  senderTitleInput.value = data.title || 'Accounts Receivable';
  renderer.refreshAllPreviewsAndPickers();
}

let senderSaveTimer = null;
function handleSenderInput() {
  renderer.refreshAllPreviewsAndPickers();
  clearTimeout(senderSaveTimer);
  senderSaveTimer = setTimeout(async () => {
    if (!currentUser) return;
    await setDoc(
      doc(db, 'users', currentUser.uid),
      {
        displayName: senderNameInput.value.trim(),
        title: senderTitleInput.value.trim(),
        updatedAt: serverTimestamp()
      },
      { merge: true }
    );
  }, 400);
}

senderNameInput.addEventListener('input', handleSenderInput);
senderTitleInput.addEventListener('input', handleSenderInput);

// Search & Tone filter
templateSearchInput.addEventListener('input', () => {
  searchQuery = templateSearchInput.value;
  renderer.renderList();
});

toneChips.querySelectorAll('.chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    toneFilter = chip.dataset.tone;
    toneChips.querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', c === chip));
    renderer.renderList();
  });
});

// Client scope & picker
scopeMyBtn.addEventListener('click', () => {
  clientScope = 'my';
  scopeMyBtn.classList.add('active');
  scopeAllBtn.classList.remove('active');
  renderClientPicker();
});

scopeAllBtn.addEventListener('click', () => {
  clientScope = 'all';
  scopeAllBtn.classList.add('active');
  scopeMyBtn.classList.remove('active');
  renderClientPicker();
});

function getVisibleClients() {
  if (clientScope === 'my' && currentUser) {
    return allClients.filter((c) => c.assignedToUid === currentUser.uid);
  }
  return allClients;
}

function renderClientPicker() {
  const visible = getVisibleClients();
  clientSelect.textContent = '';
  const defOpt = document.createElement('option');
  defOpt.value = '';
  defOpt.textContent = visible.length
    ? `— Select a client (${visible.length}) —`
    : '— No clients in this view —';
  clientSelect.appendChild(defOpt);

  for (const c of visible) {
    const opt = document.createElement('option');
    opt.value = c.id;
    const meta = [c.accountType, c.tone].filter(Boolean).join(' · ');
    opt.textContent = meta ? `${c.name} (${meta})` : c.name;
    clientSelect.appendChild(opt);
  }

  if (visible.some((c) => c.id === selectedClientId)) {
    clientSelect.value = selectedClientId;
  } else {
    clientSelect.value = '';
  }

  const hasSelected = Boolean(getSelectedClient());
  editClientBtn.disabled = !hasSelected;
  clearClientBtn.disabled = !hasSelected;
}

clientSelect.addEventListener('change', () => {
  selectedClientId = clientSelect.value;
  const hasSelected = Boolean(getSelectedClient());
  editClientBtn.disabled = !hasSelected;
  clearClientBtn.disabled = !hasSelected;
  renderSelectedClientInfo();
  renderer.applyClientPrefillToAllCards();
  renderer.refreshAllPreviewsAndPickers();
  renderer.renderList();
});

clearClientBtn.addEventListener('click', () => {
  selectedClientId = '';
  clientSelect.value = '';
  editClientBtn.disabled = true;
  clearClientBtn.disabled = true;
  renderSelectedClientInfo();
  renderer.refreshAllPreviewsAndPickers();
  renderer.renderList();
});

function renderSelectedClientInfo() {
  const client = getSelectedClient();
  if (!client) {
    selectedClientSummary.hidden = true;
    suggestedBox.hidden = true;
    return;
  }

  selectedClientSummary.hidden = false;
  selectedClientSummary.textContent = '';

  const details = [
    client.contact ? `Contact: ${client.contact}` : null,
    client.email ? `Email: ${client.email}` : null,
    client.cc ? `CC: ${client.cc}` : null,
    client.paysBy ? `Pays by: ${client.paysBy}` : null,
    client.assignedToName ? `Assigned to: ${client.assignedToName}` : null,
    client.notes ? `Notes: ${client.notes}` : null
  ].filter(Boolean);

  for (const line of details) {
    const span = document.createElement('span');
    span.className = 'summary-pill';
    span.textContent = line;
    selectedClientSummary.appendChild(span);
  }

  const suggestedIds = getSuggestedTemplateIds(client);
  suggestedBox.textContent = '';
  if (suggestedIds.length > 0) {
    suggestedBox.hidden = false;
    const lbl = document.createElement('strong');
    lbl.textContent = 'Suggested for this client: ';
    suggestedBox.appendChild(lbl);

    suggestedIds.forEach((id) => {
      const tpl = TEMPLATES.find((t) => t.id === id);
      if (!tpl) return;
      const a = document.createElement('a');
      a.href = `#t${tpl.id}`;
      a.className = 'suggest-pill';
      a.textContent = tpl.t;
      suggestedBox.appendChild(a);
    });
  } else {
    suggestedBox.hidden = true;
  }
}

// Client Form
function renderAssignedDropdown(selectedUid = '') {
  cfAssigned.textContent = '';
  const unOpt = document.createElement('option');
  unOpt.value = '';
  unOpt.textContent = '— Unassigned —';
  cfAssigned.appendChild(unOpt);

  for (const u of teamUsers) {
    const opt = document.createElement('option');
    opt.value = u.uid;
    opt.textContent = u.displayName ? `${u.displayName} (${u.email})` : u.email;
    cfAssigned.appendChild(opt);
  }
  cfAssigned.value = selectedUid || '';
}

function renderDraftClientLinks() {
  cfLinksList.textContent = '';
  draftClientLinks.forEach((link, idx) => {
    const row = document.createElement('div');
    row.className = 'row link-edit-row';

    const lblIn = document.createElement('input');
    lblIn.type = 'text';
    lblIn.placeholder = 'Label';
    lblIn.value = link.label;
    lblIn.addEventListener('input', () => { draftClientLinks[idx].label = lblIn.value; });

    const urlIn = document.createElement('input');
    urlIn.type = 'url';
    urlIn.placeholder = 'https://…';
    urlIn.value = link.url;
    urlIn.addEventListener('input', () => { draftClientLinks[idx].url = urlIn.value; });

    const rmBtn = document.createElement('button');
    rmBtn.type = 'button';
    rmBtn.className = 'alt';
    rmBtn.textContent = 'Remove';
    rmBtn.addEventListener('click', () => {
      draftClientLinks.splice(idx, 1);
      renderDraftClientLinks();
    });

    row.appendChild(lblIn);
    row.appendChild(urlIn);
    row.appendChild(rmBtn);
    cfLinksList.appendChild(row);
  });
}

cfAddLinkBtn.addEventListener('click', () => {
  draftClientLinks.push({ label: '', url: '' });
  renderDraftClientLinks();
});

function openClientForm(client = null) {
  editingClientId = client ? client.id : null;
  clientFormTitle.textContent = client ? `Edit ${client.name}` : 'New Client';
  cfName.value = client?.name || '';
  cfContact.value = client?.contact || '';
  cfEmail.value = client?.email || '';
  cfCc.value = client?.cc || '';
  cfStreet.value = client?.street || '';
  cfCsz.value = client?.cityStateZip || '';
  cfType.value = client?.accountType || 'Residential';
  cfTone.value = client?.tone || 'Standard';
  cfPaysby.value = client?.paysBy || '';
  cfNotes.value = client?.notes || '';
  renderAssignedDropdown(client?.assignedToUid || currentUser?.uid || '');
  draftClientLinks = Array.isArray(client?.links) ? client.links.map((l) => ({ ...l })) : [];
  renderDraftClientLinks();
  cfLinkErr.hidden = true;
  cfDeleteBtn.hidden = !client;
  clientForm.hidden = false;
}

newClientBtn.addEventListener('click', () => openClientForm(null));
editClientBtn.addEventListener('click', () => {
  const c = getSelectedClient();
  if (c) openClientForm(c);
});
cfCancelBtn.addEventListener('click', () => { clientForm.hidden = true; });

clientForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  cfLinkErr.hidden = true;
  const assignedUser = teamUsers.find((u) => u.uid === cfAssigned.value);
  try {
    const savedId = await saveClient(
      editingClientId,
      {
        name: cfName.value,
        contact: cfContact.value,
        email: cfEmail.value,
        cc: cfCc.value,
        street: cfStreet.value,
        cityStateZip: cfCsz.value,
        accountType: cfType.value,
        tone: cfTone.value,
        paysBy: cfPaysby.value,
        notes: cfNotes.value,
        assignedToUid: assignedUser?.uid || '',
        assignedToEmail: assignedUser?.email || '',
        assignedToName: assignedUser?.displayName || assignedUser?.email || '',
        links: draftClientLinks
      },
      currentUser
    );
    selectedClientId = savedId;
    clientForm.hidden = true;
  } catch (err) {
    cfLinkErr.textContent = err.message || 'Could not save client.';
    cfLinkErr.hidden = false;
  }
});

cfDeleteBtn.addEventListener('click', async () => {
  if (!editingClientId) return;
  await deleteClient(editingClientId);
  if (selectedClientId === editingClientId) selectedClientId = '';
  clientForm.hidden = true;
});

// Export / Import JSON
exportClientsBtn.addEventListener('click', () => {
  exportClientsToJson(allClients);
});

importClientsInput.addEventListener('change', async () => {
  const file = importClientsInput.files?.[0];
  if (!file) return;
  try {
    await importClientsFromJson(file, currentUser);
  } catch (err) {
    alert(err.message || 'Failed to import JSON.');
  } finally {
    importClientsInput.value = '';
  }
});

// Personal Links
togglePersonalLinksBtn.addEventListener('click', () => {
  personalLinksBody.hidden = !personalLinksBody.hidden;
  togglePersonalLinksBtn.textContent = personalLinksBody.hidden ? 'Manage' : 'Hide';
});

personalLinkForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  plErrEl.hidden = true;
  const urlCheck = validateHttpsUrl(plUrlInput.value);
  if (!urlCheck.valid) {
    plErrEl.textContent = urlCheck.error;
    plErrEl.hidden = false;
    return;
  }
  try {
    await addPersonalLink(currentUser.uid, plLabelInput.value, urlCheck.url);
    plLabelInput.value = '';
    plUrlInput.value = '';
  } catch (err) {
    plErrEl.textContent = err.message || 'Could not add link.';
    plErrEl.hidden = false;
  }
});

function renderPersonalLinksList() {
  personalLinksList.textContent = '';
  for (const link of personalLinks) {
    const li = document.createElement('li');
    const info = document.createElement('span');
    info.textContent = `${link.label} — ${link.url}`;
    const rm = document.createElement('button');
    rm.type = 'button';
    rm.className = 'alt';
    rm.textContent = 'Remove';
    rm.addEventListener('click', () => deletePersonalLink(currentUser.uid, link.id));
    li.appendChild(info);
    li.appendChild(rm);
    personalLinksList.appendChild(li);
  }
}

// Excel Panel (local only)
function initExcelPanel() {
  excelSheetTypeInput.value = getRememberedSheetType();
  excelSheetMonthInput.value = getDefaultMonthLabel();
  refreshLoadedSheetsList();
}

async function refreshLoadedSheetsList() {
  const sheets = await listLoadedSheets();
  excelSheetsList.textContent = '';
  clearAllSheetsBtn.hidden = sheets.length === 0;

  for (const s of sheets) {
    const li = document.createElement('li');
    const info = document.createElement('span');
    const dt = s.loadedAt ? new Date(s.loadedAt).toLocaleDateString() : '';
    info.textContent = `${s.sheetType} · ${s.month} · ${s.rowCount} rows · loaded ${dt}`;
    const rm = document.createElement('button');
    rm.type = 'button';
    rm.className = 'alt';
    rm.textContent = 'Remove';
    rm.addEventListener('click', async () => {
      await removeLoadedSheet(s.id);
      await refreshLoadedSheetsList();
    });
    li.appendChild(info);
    li.appendChild(rm);
    excelSheetsList.appendChild(li);
  }
}

clearAllSheetsBtn.addEventListener('click', async () => {
  await clearAllLoadedSheets();
  excelStatusEl.hidden = true;
  await refreshLoadedSheetsList();
});

excelFileInput.addEventListener('change', async () => {
  const file = excelFileInput.files?.[0];
  if (!file) return;
  excelErrEl.hidden = true;
  excelStatusEl.hidden = true;

  const sheetType = excelSheetTypeInput.value.trim() || 'Aging report';
  const month = excelSheetMonthInput.value.trim() || getDefaultMonthLabel();
  saveRememberedSheetType(sheetType);

  try {
    const { headers, rawRows } = await parseSpreadsheetFile(file);
    const { mapping, needsConfirmation } = autoDetectColumns(headers, sheetType);
    if (needsConfirmation) {
      pendingExcelImport = { fileName: file.name, sheetType, month, headers, rawRows, mapping };
      showMappingStep(pendingExcelImport);
    } else {
      const meta = await storeParsedSheet({ fileName: file.name, sheetType, month, rawRows, mapping });
      excelStatusEl.textContent = `Loaded ${meta.rowCount} rows from ${meta.sheetType} (${meta.month}) on this computer.`;
      excelStatusEl.hidden = false;
      await refreshLoadedSheetsList();
    }
  } catch (err) {
    excelErrEl.textContent = err.message || 'Could not read spreadsheet.';
    excelErrEl.hidden = false;
  } finally {
    excelFileInput.value = '';
  }
});

function showMappingStep(pending) {
  mappingSheetTypeEl.textContent = pending.sheetType;
  mappingFieldsEl.textContent = '';

  for (const field of EXCEL_FIELDS) {
    const lbl = document.createElement('label');
    lbl.className = 'field';
    const sp = document.createElement('span');
    sp.textContent = field.label;
    const sel = document.createElement('select');
    sel.dataset.fieldKey = field.key;

    const noneOpt = document.createElement('option');
    noneOpt.value = '';
    noneOpt.textContent = '— None —';
    sel.appendChild(noneOpt);

    for (const h of pending.headers) {
      const opt = document.createElement('option');
      opt.value = h;
      opt.textContent = h;
      sel.appendChild(opt);
    }
    sel.value = pending.mapping[field.key] || '';
    lbl.appendChild(sp);
    lbl.appendChild(sel);
    mappingFieldsEl.appendChild(lbl);
  }
  excelMappingBox.hidden = false;
}

mappingCancelBtn.addEventListener('click', () => {
  pendingExcelImport = null;
  excelMappingBox.hidden = true;
});

mappingSaveBtn.addEventListener('click', async () => {
  if (!pendingExcelImport) return;
  excelErrEl.hidden = true;
  const mapping = {};
  mappingFieldsEl.querySelectorAll('select').forEach((sel) => {
    if (sel.value) mapping[sel.dataset.fieldKey] = sel.value;
  });
  if (!mapping.accountNumber) {
    excelErrEl.textContent = 'Please select the Account # column.';
    excelErrEl.hidden = false;
    return;
  }
  saveMappingForType(pendingExcelImport.sheetType, mapping);
  const meta = await storeParsedSheet({
    fileName: pendingExcelImport.fileName,
    sheetType: pendingExcelImport.sheetType,
    month: pendingExcelImport.month,
    rawRows: pendingExcelImport.rawRows,
    mapping
  });
  pendingExcelImport = null;
  excelMappingBox.hidden = true;
  excelStatusEl.textContent = `Loaded ${meta.rowCount} rows from ${meta.sheetType} (${meta.month}) on this computer.`;
  excelStatusEl.hidden = false;
  await refreshLoadedSheetsList();
});
