import { TEMPLATES, SECTIONS, STAR_IDS, PORTAL, PHONE } from './templates.js';
import { insertLinksBeforeSignOff } from './links.js';
import { lookupAccountInLocalSheets } from './excel.js';

/**
 * Mask 13-19 digit card-like numbers (with optional spaces or dashes),
 * never masking shorter customer account numbers.
 */
export function maskCardNumbers(text) {
  if (!text) return text;
  return text.replace(/\b(?:\d[ -]?){12,18}\d\b/g, (match) => {
    const digits = match.replace(/\D/g, '');
    if (digits.length < 13 || digits.length > 19) return match;
    const last4 = digits.slice(-4);
    return `•••• •••• •••• ${last4}`;
  });
}

function copyText(text, onDone) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(onDone, () => fallbackCopy(text, onDone));
  } else {
    fallbackCopy(text, onDone);
  }
}

function fallbackCopy(text, onDone) {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    onDone();
  } catch {
    // ignore
  }
}

/**
 * Extract bracket placeholders. For Template 1 (aging breakdown),
 * disambiguate repeated [Number], [Amount], [Date] by line prefix (Current / 30 Days / 60 Days / 90 Days).
 */
function extractFields(template) {
  const combined = (template.s ? template.s + '\n' : '') + template.b;
  const fields = [];
  const seen = new Set();

  if (template.id === 1) {
    const lines = combined.split('\n');
    for (const line of lines) {
      const agingMatch = line.match(/^(Current|30 Days|60 Days|90 Days):/);
      const prefix = agingMatch ? agingMatch[1] : null;
      const rx = /\[([^\]]+)\]/g;
      let m;
      while ((m = rx.exec(line)) !== null) {
        const token = m[1];
        const key = prefix ? `${prefix}:${token}` : token;
        const label = prefix ? `${prefix} – ${token}` : token;
        if (!seen.has(key)) {
          seen.add(key);
          fields.push({ key, token, label, prefix });
        }
      }
    }
    return fields;
  }

  const rx = /\[([^\]]+)\]/g;
  let m;
  while ((m = rx.exec(combined)) !== null) {
    const token = m[1];
    if (!seen.has(token)) {
      seen.add(token);
      fields.push({ key: token, token, label: token, prefix: null });
    }
  }
  return fields;
}

function applyTemplateValues(template, rawText, values, senderSig) {
  let out = rawText.replace(/\{\{SIG\}\}/g, senderSig);

  if (template.id === 1) {
    const lines = out.split('\n').map((line) => {
      const agingMatch = line.match(/^(Current|30 Days|60 Days|90 Days):/);
      const prefix = agingMatch ? agingMatch[1] : null;
      return line.replace(/\[([^\]]+)\]/g, (full, token) => {
        const key = prefix ? `${prefix}:${token}` : token;
        const val = (values[key] || '').trim();
        return val ? val : full;
      });
    });
    return lines.join('\n');
  }

  return out.replace(/\[([^\]]+)\]/g, (full, token) => {
    const val = (values[token] || '').trim();
    return val ? val : full;
  });
}

function countRemainingBlanks(text) {
  const matches = text.match(/\[[^\]]+\]/g);
  return matches ? matches.length : 0;
}

/**
 * Safely render text into a container using only textContent and DOM elements
 * (highlighting [brackets], PORTAL, PHONE, and key phrases without innerHTML).
 */
function renderSafeHighlightedText(container, text) {
  container.textContent = '';
  const highlightRegex = new RegExp(
    `(#?\\$?\\[[^\\]]+\\]|${PORTAL.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}|suburbanpestcontrol\\.myserviceaccount\\.com|${PHONE}|60 days past due|past due unpaid invoices|past-due balance|outstanding balance|was unable to be processed|unable to be processed|was declined|has expired|past due)`,
    'gi'
  );

  let lastIdx = 0;
  let match;
  while ((match = highlightRegex.exec(text)) !== null) {
    if (match.index > lastIdx) {
      container.appendChild(document.createTextNode(text.slice(lastIdx, match.index)));
    }
    const token = match[0];
    if (/^#?\$?\[[^\]]+\]$/.test(token)) {
      const span = document.createElement('span');
      span.className = 'blank-pill';
      span.textContent = token;
      container.appendChild(span);
    } else {
      const strong = document.createElement('strong');
      strong.textContent = token;
      container.appendChild(strong);
    }
    lastIdx = match.index + token.length;
  }
  if (lastIdx < text.length) {
    container.appendChild(document.createTextNode(text.slice(lastIdx)));
  }
}

export function createTemplateRenderer({
  navEl,
  listEl,
  getSenderSig,
  getSelectedClient,
  getPersonalLinks,
  getClientFill,
  getSuggestedIds,
  getSearchQuery,
  getToneFilter
}) {
  // Per-template state: { values: {}, links: [], accountQuery: '', lookupStatus: '' }
  const cardState = new Map();
  for (const tpl of TEMPLATES) {
    cardState.set(tpl.id, {
      values: {},
      links: [],
      accountQuery: '',
      lookupStatus: '',
      lookupFound: null
    });
  }

  const cardControllers = new Map();

  function applyClientPrefillToAllCards() {
    const fill = getClientFill();
    for (const tpl of TEMPLATES) {
      const st = cardState.get(tpl.id);
      for (const [k, v] of Object.entries(fill)) {
        if (v) st.values[k] = v;
      }
      const ctrl = cardControllers.get(tpl.id);
      if (ctrl) ctrl.syncInputsAndPreview();
    }
  }

  function refreshAllPreviewsAndPickers() {
    for (const tpl of TEMPLATES) {
      const ctrl = cardControllers.get(tpl.id);
      if (ctrl) {
        ctrl.refreshLinkPicker();
        ctrl.updatePreview();
      }
    }
  }

  function renderNav() {
    navEl.textContent = '';
    const starLabel = document.createElement('span');
    starLabel.className = 'lab';
    starLabel.textContent = '★ Most important:';
    navEl.appendChild(starLabel);

    for (const id of STAR_IDS) {
      const tpl = TEMPLATES.find((t) => t.id === id);
      if (!tpl) continue;
      const a = document.createElement('a');
      a.href = `#t${tpl.id}`;
      a.className = 'key';
      a.textContent = tpl.t;
      navEl.appendChild(a);
    }

    const secLabel = document.createElement('span');
    secLabel.className = 'lab';
    secLabel.textContent = 'Sections:';
    navEl.appendChild(secLabel);

    for (const sec of SECTIONS) {
      const a = document.createElement('a');
      a.href = `#${sec.id}`;
      a.textContent = sec.name;
      navEl.appendChild(a);
    }
  }

  function buildCard(tpl) {
    const st = cardState.get(tpl.id);
    const fields = extractFields(tpl);
    const isStar = STAR_IDS.includes(tpl.id);

    const card = document.createElement('article');
    card.className = `card${isStar ? ' key' : ''}`;
    card.id = `t${tpl.id}`;

    // Header
    const head = document.createElement('div');
    head.className = 'head';
    const titleWrap = document.createElement('div');
    titleWrap.className = 'card-title-wrap';
    const h2 = document.createElement('h2');
    h2.textContent = `${isStar ? '★ ' : ''}${tpl.t}`;
    const toneBadge = document.createElement('span');
    toneBadge.className = `tone-badge tone-${tpl.tone.toLowerCase()}`;
    toneBadge.textContent = tpl.tone;
    titleWrap.appendChild(h2);
    titleWrap.appendChild(toneBadge);

    const actions = document.createElement('div');
    actions.className = 'row';
    const copyBodyBtn = document.createElement('button');
    copyBodyBtn.type = 'button';
    copyBodyBtn.textContent = 'Copy body';
    const mailtoBtn = document.createElement('button');
    mailtoBtn.type = 'button';
    mailtoBtn.className = 'alt';
    mailtoBtn.textContent = 'Open in email';
    actions.appendChild(copyBodyBtn);
    actions.appendChild(mailtoBtn);

    head.appendChild(titleWrap);
    head.appendChild(actions);
    card.appendChild(head);

    const whenP = document.createElement('p');
    whenP.className = 'when';
    whenP.textContent = tpl.w;
    card.appendChild(whenP);

    // Account # lookup row (local Excel sheets)
    const lookupRow = document.createElement('div');
    lookupRow.className = 'lookup-row';
    const acctLabel = document.createElement('label');
    acctLabel.className = 'lookup-field';
    const acctSpan = document.createElement('span');
    acctSpan.textContent = 'Account #';
    const acctInput = document.createElement('input');
    acctInput.type = 'text';
    acctInput.placeholder = 'Look up from local Excel…';
    acctInput.value = st.accountQuery;
    acctLabel.appendChild(acctSpan);
    acctLabel.appendChild(acctInput);

    const lookupStatusEl = document.createElement('span');
    lookupStatusEl.className = 'lookup-status';
    lookupRow.appendChild(acctLabel);
    lookupRow.appendChild(lookupStatusEl);
    card.appendChild(lookupRow);

    // Fill-in boxes for [brackets]
    const inputMap = new Map();
    if (fields.length > 0) {
      const fillGrid = document.createElement('div');
      fillGrid.className = 'fill-grid';
      for (const f of fields) {
        const lbl = document.createElement('label');
        lbl.className = 'fill-field';
        const sp = document.createElement('span');
        sp.textContent = f.label;
        const inp = document.createElement('input');
        inp.type = 'text';
        inp.placeholder = `[${f.token}]`;
        inp.value = st.values[f.key] || '';
        inp.addEventListener('input', () => {
          st.values[f.key] = inp.value;
          updatePreview();
        });
        lbl.appendChild(sp);
        lbl.appendChild(inp);
        fillGrid.appendChild(lbl);
        inputMap.set(f.key, inp);
      }
      card.appendChild(fillGrid);
    }

    // Add link picker
    const linkRow = document.createElement('div');
    linkRow.className = 'link-picker-row';
    const linkSelect = document.createElement('select');
    linkSelect.setAttribute('aria-label', `Add link to ${tpl.t}`);
    const addLinkBtn = document.createElement('button');
    addLinkBtn.type = 'button';
    addLinkBtn.className = 'alt';
    addLinkBtn.textContent = 'Add link';
    const chosenLinksWrap = document.createElement('div');
    chosenLinksWrap.className = 'chosen-links';
    linkRow.appendChild(linkSelect);
    linkRow.appendChild(addLinkBtn);
    card.appendChild(linkRow);
    card.appendChild(chosenLinksWrap);

    // Warning for empty blanks
    const warnEl = document.createElement('p');
    warnEl.className = 'blank-warning';
    warnEl.hidden = true;
    card.appendChild(warnEl);

    // Subject row
    let subjTextEl = null;
    if (tpl.s) {
      const sr = document.createElement('div');
      sr.className = 'subj';
      const left = document.createElement('span');
      const strong = document.createElement('strong');
      strong.textContent = 'Subject: ';
      subjTextEl = document.createElement('span');
      left.appendChild(strong);
      left.appendChild(subjTextEl);
      const copySubjBtn = document.createElement('button');
      copySubjBtn.type = 'button';
      copySubjBtn.textContent = 'Copy subject';
      copySubjBtn.addEventListener('click', () => {
        const finalSubj = getFinalSubject();
        copyText(finalSubj, () => {
          copySubjBtn.textContent = 'Copied';
          setTimeout(() => { copySubjBtn.textContent = 'Copy subject'; }, 1500);
        });
      });
      sr.appendChild(left);
      sr.appendChild(copySubjBtn);
      card.appendChild(sr);
    }

    // Body preview
    const bodyEl = document.createElement('div');
    bodyEl.className = 'body';
    card.appendChild(bodyEl);

    function getFinalSubject() {
      if (!tpl.s) return '';
      const filled = applyTemplateValues(tpl, tpl.s, st.values, getSenderSig());
      return maskCardNumbers(filled);
    }

    function getFinalBody() {
      const withValues = applyTemplateValues(tpl, tpl.b, st.values, getSenderSig());
      const withLinks = insertLinksBeforeSignOff(withValues, st.links);
      return maskCardNumbers(withLinks);
    }

    function refreshLinkPicker() {
      const client = getSelectedClient();
      const clientLinks = Array.isArray(client?.links) ? client.links : [];
      const personalLinks = getPersonalLinks() || [];

      linkSelect.textContent = '';
      const placeholder = document.createElement('option');
      placeholder.value = '';
      placeholder.textContent = '— Select a link to insert —';
      linkSelect.appendChild(placeholder);

      if (clientLinks.length > 0) {
        const og = document.createElement('optgroup');
        og.label = 'Client links';
        clientLinks.forEach((l, idx) => {
          const opt = document.createElement('option');
          opt.value = JSON.stringify({ src: 'client', idx, label: l.label, url: l.url });
          opt.textContent = l.label;
          og.appendChild(opt);
        });
        linkSelect.appendChild(og);
      }

      if (personalLinks.length > 0) {
        const og = document.createElement('optgroup');
        og.label = 'My personal links';
        personalLinks.forEach((l, idx) => {
          const opt = document.createElement('option');
          opt.value = JSON.stringify({ src: 'personal', idx, label: l.label, url: l.url });
          opt.textContent = l.label;
          og.appendChild(opt);
        });
        linkSelect.appendChild(og);
      }
    }

    function renderChosenLinks() {
      chosenLinksWrap.textContent = '';
      st.links.forEach((l, idx) => {
        const chip = document.createElement('span');
        chip.className = 'link-chip';
        chip.textContent = `${l.label}: ${l.url} `;
        const rm = document.createElement('button');
        rm.type = 'button';
        rm.className = 'chip-remove';
        rm.setAttribute('aria-label', `Remove ${l.label}`);
        rm.textContent = '×';
        rm.addEventListener('click', () => {
          st.links.splice(idx, 1);
          renderChosenLinks();
          updatePreview();
        });
        chip.appendChild(rm);
        chosenLinksWrap.appendChild(chip);
      });
    }

    addLinkBtn.addEventListener('click', () => {
      if (!linkSelect.value) return;
      try {
        const picked = JSON.parse(linkSelect.value);
        if (!picked.url || !picked.url.startsWith('https://')) return;
        st.links.push({ label: picked.label, url: picked.url });
        linkSelect.value = '';
        renderChosenLinks();
        updatePreview();
      } catch {
        // ignore
      }
    });

    function syncInputsAndPreview() {
      for (const [k, inp] of inputMap.entries()) {
        inp.value = st.values[k] || '';
      }
      updatePreview();
    }

    function updatePreview() {
      const bodyText = getFinalBody();
      const subjText = getFinalSubject();
      if (subjTextEl) {
        renderSafeHighlightedText(subjTextEl, subjText);
      }
      renderSafeHighlightedText(bodyEl, bodyText);

      const blanks = countRemainingBlanks(subjText + '\n' + bodyText);
      if (blanks > 0) {
        warnEl.hidden = false;
        warnEl.textContent = `⚠ ${blanks} blank${blanks === 1 ? '' : 's'} in [brackets] still need${blanks === 1 ? 's' : ''} to be filled in.`;
      } else {
        warnEl.hidden = true;
        warnEl.textContent = '';
      }
    }

    // Account # lookup handler
    let lookupTimer = null;
    acctInput.addEventListener('input', () => {
      st.accountQuery = acctInput.value;
      clearTimeout(lookupTimer);
      const q = acctInput.value.trim();
      if (!q) {
        st.lookupStatus = '';
        st.lookupFound = null;
        lookupStatusEl.textContent = '';
        lookupStatusEl.className = 'lookup-status';
        return;
      }
      lookupTimer = setTimeout(async () => {
        const res = await lookupAccountInLocalSheets(q);
        if (!res) {
          st.lookupFound = false;
          st.lookupStatus = 'Not found';
          lookupStatusEl.textContent = 'Not found';
          lookupStatusEl.className = 'lookup-status not-found';
          return;
        }
        const { row, sheetType, month } = res;
        st.lookupFound = true;
        st.lookupStatus = `Found in ${sheetType}${month ? `, ${month}` : ''}`;
        lookupStatusEl.textContent = st.lookupStatus;
        lookupStatusEl.className = 'lookup-status found';

        // Fill matching placeholders (user can still overwrite any field)
        if (row.customerName) {
          st.values['Name'] = row.customerName;
          st.values['Customer name'] = row.customerName;
        }
        if (row.address) {
          st.values['Service address'] = row.address;
          st.values['Address'] = row.address;
          st.values['Street address'] = row.address;
        }
        if (row.balance) {
          st.values['Balance'] = row.balance;
          st.values['Total'] = row.balance;
          st.values['Amount'] = row.balance;
        }
        if (tpl.id === 1) {
          if (row.aging30) st.values['30 Days:Amount'] = row.aging30;
          if (row.aging60) st.values['60 Days:Amount'] = row.aging60;
          if (row.aging90) st.values['90 Days:Amount'] = row.aging90;
          if (row.invoiceNumber) st.values['Current:Number'] = row.invoiceNumber;
        } else if (row.invoiceNumber) {
          st.values['Number'] = row.invoiceNumber;
        }
        syncInputsAndPreview();
      }, 150);
    });

    copyBodyBtn.addEventListener('click', () => {
      const text = getFinalBody();
      copyText(text, () => {
        copyBodyBtn.textContent = 'Copied';
        setTimeout(() => { copyBodyBtn.textContent = 'Copy body'; }, 1500);
      });
    });

    mailtoBtn.addEventListener('click', () => {
      const client = getSelectedClient();
      const to = client?.email || '';
      const cc = client?.cc || '';
      const subject = getFinalSubject() || tpl.t;
      const body = getFinalBody();
      const params = new URLSearchParams();
      if (cc) params.set('cc', cc);
      params.set('subject', subject);
      params.set('body', body);
      const href = `mailto:${encodeURIComponent(to)}?${params.toString().replace(/\+/g, '%20')}`;
      window.location.href = href;
    });

    refreshLinkPicker();
    renderChosenLinks();
    updatePreview();

    cardControllers.set(tpl.id, {
      card,
      syncInputsAndPreview,
      refreshLinkPicker,
      updatePreview
    });

    return card;
  }

  function renderList() {
    listEl.textContent = '';
    const query = (getSearchQuery() || '').trim().toLowerCase();
    const toneFilter = getToneFilter() || 'All';
    const suggestedIds = getSuggestedIds();

    let totalVisible = 0;

    for (const sec of SECTIONS) {
      const matchingTemplates = sec.templateIds
        .map((id) => TEMPLATES.find((t) => t.id === id))
        .filter((tpl) => {
          if (!tpl) return false;
          if (toneFilter !== 'All' && tpl.tone !== toneFilter) return false;
          if (query) {
            const haystack = `${tpl.t} ${tpl.w} ${tpl.s || ''} ${tpl.b} ${sec.name}`.toLowerCase();
            if (!haystack.includes(query)) return false;
          }
          return true;
        });

      if (matchingTemplates.length === 0) continue;

      const secH = document.createElement('h3');
      secH.className = 'sec';
      secH.id = sec.id;
      secH.textContent = sec.name;
      listEl.appendChild(secH);

      for (const tpl of matchingTemplates) {
        const ctrl = cardControllers.get(tpl.id);
        const card = ctrl ? ctrl.card : buildCard(tpl);
        card.classList.toggle('suggested-card', suggestedIds.includes(tpl.id));
        listEl.appendChild(card);
        totalVisible += 1;
      }
    }

    if (totalVisible === 0) {
      const empty = document.createElement('p');
      empty.className = 'when';
      empty.textContent = 'No templates match your current search or tone filter.';
      listEl.appendChild(empty);
    }
  }

  renderNav();
  for (const tpl of TEMPLATES) {
    buildCard(tpl);
  }
  renderList();

  return {
    renderList,
    applyClientPrefillToAllCards,
    refreshAllPreviewsAndPickers
  };
}
