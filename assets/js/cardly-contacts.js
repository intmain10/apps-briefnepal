/* =========================================================================
   Cardly 2.0 — Contacts Dashboard & Card Exchange Client Controller
   Features:
   - Search & Filter (All, Favorites, Recently Added, Duplicates, Groups, Exchanges)
   - Custom Groups CRUD & Assignment
   - Private Notes & Meeting Context Editor
   - Duplicate Person Detection & One-Click Merge
   - Mutual Digital Business Card Exchange (Inbox & Outbox)
   - Live Privacy Awareness (handles private / deleted profiles respectfully)
   ========================================================================= */
(function () {
  'use strict';
  const root = document.getElementById('cardlyContactsRoot');
  if (!root) return;

  const BOOT = JSON.parse(root.dataset.boot || '{}');
  const BASE = BOOT.base || window.OMNITOOLS_BASE || '';
  const CB = BOOT.cardlyBase || (BASE + '/cardly');
  const U = window.OmniUtil || { toast(m) { alert(m); } };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));

  let data = BOOT.initial || { contacts: [], groups: [], exchanges: { inbox: [], sent: [], pendingCount: 0 } };
  let activeFilter = 'all'; // 'all' | 'favorites' | 'recent' | 'duplicates' | 'exchanges' | 'group:<id>'
  let searchQuery = '';

  async function api(params) {
    const body = new URLSearchParams();
    body.set('csrf_token', BOOT.csrf);
    Object.entries(params).forEach(([k, v]) => body.set(k, v));
    const r = await fetch(BASE + '/api/cardly-contacts.php', { method: 'POST', body });
    return r.json();
  }

  async function refreshData() {
    const r = await api({ action: 'list' });
    if (r && r.ok) {
      data = { contacts: r.contacts || [], groups: r.groups || [], exchanges: r.exchanges || { inbox: [], sent: [], pendingCount: 0 } };
      renderWorkspace();
    }
  }

  function filteredContacts() {
    let list = (data.contacts || []).slice();
    if (activeFilter === 'favorites') {
      list = list.filter(c => c.isFavorite);
    } else if (activeFilter === 'recent') {
      const cutoff = Date.now() - 14 * 86400 * 1000;
      list = list.filter((c, i) => i < 10 || (Date.parse((c.createdAt || '').replace(' ', 'T') + 'Z') || 0) >= cutoff);
    } else if (activeFilter === 'duplicates') {
      list = list.filter(c => c.possibleDuplicate);
    } else if (activeFilter.startsWith('group:')) {
      const gid = parseInt(activeFilter.slice(6), 10);
      list = list.filter(c => Array.isArray(c.groupIds) && c.groupIds.includes(gid));
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(c => {
        const p = c.profile || {};
        const hay = [
          c.slug,
          c.privateNotes,
          c.metContext,
          p.name,
          p.designation,
          p.company,
          p.tagline,
          p.contact && p.contact.email,
          p.contact && p.contact.phone,
          ...(p.skills || []),
        ].filter(Boolean).join(' ').toLowerCase();
        return hay.includes(q);
      });
    }
    return list;
  }

  function renderWorkspace() {
    const ws = document.getElementById('ccWorkspace');
    if (!ws) return;

    const contacts = data.contacts || [];
    const groups = data.groups || [];
    const ex = data.exchanges || { inbox: [], sent: [], pendingCount: 0 };
    const favCount = contacts.filter(c => c.isFavorite).length;
    const dupCount = contacts.filter(c => c.possibleDuplicate).length;
    const shown = filteredContacts();

    ws.innerHTML = `
      <aside class="c2-cc-sidebar">
        <div class="c2-cc-search">
          <input type="search" class="input" id="ccSearchInput" placeholder="Search name, company, notes…" value="${esc(searchQuery)}" aria-label="Search contacts">
        </div>

        <div class="c2-cc-nav" role="navigation" aria-label="Contact filters">
          <button type="button" class="c2-cc-navbtn ${activeFilter === 'all' ? 'is-active' : ''}" data-filter="all">
            <span>All Contacts</span><span class="c2-cc-count">${contacts.length}</span>
          </button>
          <button type="button" class="c2-cc-navbtn ${activeFilter === 'favorites' ? 'is-active' : ''}" data-filter="favorites">
            <span>★ Favorites</span><span class="c2-cc-count">${favCount}</span>
          </button>
          <button type="button" class="c2-cc-navbtn ${activeFilter === 'recent' ? 'is-active' : ''}" data-filter="recent">
            <span>Recently Added</span>
          </button>
          ${dupCount > 0 ? `
          <button type="button" class="c2-cc-navbtn ${activeFilter === 'duplicates' ? 'is-active' : ''}" data-filter="duplicates">
            <span>Possible Duplicates</span><span class="c2-cc-count c2-cc-count--warn">${dupCount}</span>
          </button>` : ''}
          <button type="button" class="c2-cc-navbtn ${activeFilter === 'exchanges' ? 'is-active' : ''}" data-filter="exchanges">
            <span>Card Exchanges</span>
            ${ex.pendingCount > 0 ? `<span class="c2-ws-badge">${ex.pendingCount}</span>` : `<span class="c2-cc-count">${(ex.inbox || []).length}</span>`}
          </button>
        </div>

        <div class="c2-cc-groups">
          <div class="c2-cc-groups__head">
            <span>Custom Groups</span>
            <button type="button" class="c2-cc-linkbtn" id="ccNewGroupBtn">+ New</button>
          </div>
          ${groups.length ? groups.map(g => {
            const cnt = contacts.filter(c => (c.groupIds || []).includes(g.id)).length;
            const fKey = 'group:' + g.id;
            return `
              <div class="c2-cc-grouprow ${activeFilter === fKey ? 'is-active' : ''}">
                <button type="button" class="c2-cc-groupbtn" data-filter="${fKey}">
                  <span class="c2-cc-dot" style="background:${esc(g.color)}"></span>
                  <span>${esc(g.name)}</span>
                  <span class="c2-cc-count">${cnt}</span>
                </button>
                <button type="button" class="c2-cc-groupdel" data-del-group="${g.id}" aria-label="Delete group ${esc(g.name)}" title="Delete group">✕</button>
              </div>`;
          }).join('') : `<p class="muted" style="font-size:12.5px;margin:6px 0 0">Create groups like Clients, Founders, or Investors.</p>`}
        </div>
      </aside>

      <section class="c2-cc-main">
        ${activeFilter === 'exchanges' ? renderExchangesPane(ex) : renderContactsGrid(shown, groups)}
      </section>`;

    // Wire search (preserve focus + caret)
    const sInp = ws.querySelector('#ccSearchInput');
    sInp?.addEventListener('input', e => {
      searchQuery = e.target.value;
      if (activeFilter === 'exchanges') activeFilter = 'all';
      renderWorkspace();
      const nextInp = document.getElementById('ccSearchInput');
      if (nextInp) {
        nextInp.focus();
        nextInp.setSelectionRange(searchQuery.length, searchQuery.length);
      }
    });

    ws.querySelectorAll('[data-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        activeFilter = btn.getAttribute('data-filter');
        renderWorkspace();
      });
    });

    ws.querySelector('#ccNewGroupBtn')?.addEventListener('click', openCreateGroupModal);

    ws.querySelectorAll('[data-del-group]').forEach(btn => {
      btn.addEventListener('click', async e => {
        e.stopPropagation();
        const gid = +btn.getAttribute('data-del-group');
        if (!confirm('Delete this group? Contacts inside it will not be deleted.')) return;
        const r = await api({ action: 'delete_group', groupId: String(gid) });
        if (r && r.ok) {
          if (activeFilter === 'group:' + gid) activeFilter = 'all';
          await refreshData();
          U.toast('Group removed');
        }
      });
    });

    wireContactCardEvents(ws);
    wireExchangeEvents(ws);
  }

  function renderContactsGrid(items, groups) {
    if (!items.length) {
      return `
        <div class="cardly-dash__empty">
          <h3 style="margin-bottom:8px">${searchQuery ? 'No matching contacts' : 'No contacts in this view yet'}</h3>
          <p class="muted" style="max-width:420px;margin:0 auto 18px">Save any public Cardly profile in one tap, or paste a Cardly link to add them to your network.</p>
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
            <button type="button" class="btn btn--primary btn--sm" id="ccEmptyAdd">+ Add by Cardly Link</button>
            <a class="btn btn--ghost btn--sm" href="${esc(CB + '/discover')}">Discover People →</a>
          </div>
        </div>`;
    }

    const groupById = {};
    groups.forEach(g => { groupById[g.id] = g; });

    // For duplicate merge helper: map duplicate key -> sibling contact
    return `
      <div class="c2-cc-grid">
        ${items.map(c => {
          const isPublic = c.availability === 'public' && c.profile;
          const p = c.profile || {};
          const name = isPublic ? (p.name || c.slug) : (c.availability === 'private' ? 'Private Cardly Profile' : 'Unavailable Profile');
          const role = isPublic ? ([p.designation, p.company].filter(Boolean).join(' · ') || p.tagline || '') : '';
          const initial = (name || '?').charAt(0).toUpperCase();
          const cardHref = CB + '/' + c.slug;
          const gChips = (c.groupIds || []).map(gid => groupById[gid]).filter(Boolean)
            .map(g => `<span class="c2-cc-chip" style="--gc:${esc(g.color)}">${esc(g.name)}</span>`).join('');

          const siblingDup = c.possibleDuplicate
            ? items.find(other => other.id !== c.id && other.possibleDuplicate && other.duplicateReason === c.duplicateReason)
            : null;

          return `
            <article class="c2-cc-card ${!isPublic ? 'c2-cc-card--muted' : ''}">
              <div class="c2-cc-card__top">
                <div class="c2-cc-id">
                  <div class="c2-cc-avatar">
                    ${(isPublic && p.photo) ? `<img src="${esc(p.photo)}" alt="${esc(name)}" loading="lazy">` : `<span>${esc(initial)}</span>`}
                  </div>
                  <div class="c2-cc-meta">
                    <h3>${esc(name)}</h3>
                    ${isPublic
                      ? `<p class="c2-cc-role">${esc(role || '@' + c.slug)}</p>`
                      : `<span class="cardly-badge cardly-badge--private" style="margin:2px 0 0;align-self:flex-start">${c.availability === 'private' ? 'Owner set card to Private' : 'Card Deleted'}</span>`}
                  </div>
                </div>
                <button type="button" class="c2-cc-fav ${c.isFavorite ? 'is-fav' : ''}" data-fav="${c.id}" aria-label="${c.isFavorite ? 'Unmark favorite' : 'Mark favorite'}" title="Favorite">
                  ${c.isFavorite ? '★' : '☆'}
                </button>
              </div>

              ${c.possibleDuplicate ? `
                <div class="c2-cc-dup">
                  <span>Possible duplicate (${esc(c.duplicateReason)})</span>
                  ${siblingDup ? `<button type="button" class="c2-cc-linkbtn" data-merge-keep="${c.id}" data-merge-drop="${siblingDup.id}">Keep this &amp; merge</button>` : ''}
                </div>` : ''}

              ${gChips ? `<div class="c2-cc-chips">${gChips}</div>` : ''}

              ${(c.metContext || c.privateNotes) ? `
                <div class="c2-cc-note">
                  ${c.metContext ? `<b>Met: ${esc(c.metContext)}</b>` : ''}
                  ${c.privateNotes ? `<p>${esc(c.privateNotes)}</p>` : ''}
                </div>` : ''}

              <div class="c2-cc-card__foot">
                ${isPublic ? `<a class="btn btn--ghost btn--sm" href="${esc(cardHref)}" target="_blank" rel="noopener">Open Card ↗</a>` : `<span></span>`}
                <div style="display:flex;gap:6px">
                  <button type="button" class="btn btn--ghost btn--sm" data-edit-contact="${c.id}">Notes &amp; Groups</button>
                  <button type="button" class="btn btn--ghost btn--sm" data-del-contact="${c.id}" aria-label="Delete contact" style="color:var(--danger)">Delete</button>
                </div>
              </div>
            </article>`;
        }).join('')}
      </div>`;
  }

  function renderExchangesPane(ex) {
    const inbox = ex.inbox || [];
    const sent = ex.sent || [];
    return `
      <div class="cardly-grp">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px">
          <h3 style="margin:0">Incoming Card Exchanges (${inbox.length})</h3>
          <button type="button" class="btn btn--primary btn--sm" id="ccPaneExchangeBtn">Send My Card</button>
        </div>
        ${inbox.length ? `<div class="c2-stat-rows">
          ${inbox.map(item => {
            const sc = item.senderCard;
            const title = sc ? `${sc.name || item.senderSlug}${sc.designation ? ' — ' + sc.designation : ''}` : `@${item.senderSlug} (Private/Unavailable)`;
            return `
              <div class="c2-ex-row">
                <div>
                  <b>${esc(title)}</b>
                  ${item.message ? `<p class="muted" style="font-size:13px;margin:2px 0 0">“${esc(item.message)}”</p>` : ''}
                  <div style="font-size:12px;margin-top:4px">
                    ${sc ? `<a href="${esc(CB + '/' + item.senderSlug)}" target="_blank" rel="noopener" style="color:var(--accent);font-weight:600">View Card ↗</a> · ` : ''}
                    <span class="muted">Status: ${esc(item.status)}</span>
                  </div>
                </div>
                <div style="display:flex;gap:8px;align-items:center">
                  ${item.status === 'pending' ? `
                    <button type="button" class="btn btn--primary btn--sm" data-ex-accept="${item.id}">Accept &amp; Save</button>
                    <button type="button" class="btn btn--ghost btn--sm" data-ex-decline="${item.id}">Decline</button>
                  ` : `<span class="cardly-badge ${item.status === 'accepted' ? 'cardly-badge--ok' : 'cardly-badge--private'}">${esc(item.status)}</span>`}
                </div>
              </div>`;
          }).join('')}
        </div>` : `<p class="muted" style="font-size:13.5px">No incoming card exchanges yet.</p>`}
      </div>

      <div class="cardly-grp">
        <h3>Sent Card Exchanges (${sent.length})</h3>
        ${sent.length ? `<div class="c2-stat-rows">
          ${sent.map(item => {
            const rc = item.recipientCard;
            const title = rc ? (rc.name || item.recipientSlug) : `@${item.recipientSlug}`;
            return `
              <div class="c2-ex-row">
                <div>
                  <b>To: ${esc(title)}</b>
                  ${item.message ? `<p class="muted" style="font-size:13px;margin:2px 0 0">“${esc(item.message)}”</p>` : ''}
                </div>
                <span class="cardly-badge ${item.status === 'accepted' ? 'cardly-badge--ok' : 'cardly-badge--warn'}">${esc(item.status)}</span>
              </div>`;
          }).join('')}
        </div>` : `<p class="muted" style="font-size:13.5px">When you exchange your card with someone on Cardly, it appears here.</p>`}
      </div>`;
  }

  function wireContactCardEvents(ws) {
    ws.querySelector('#ccEmptyAdd')?.addEventListener('click', openAddContactModal);

    ws.querySelectorAll('[data-fav]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = +btn.getAttribute('data-fav');
        const target = (data.contacts || []).find(c => c.id === id);
        if (target) { target.isFavorite = !target.isFavorite; renderWorkspace(); }
        const r = await api({ action: 'toggle_favorite', id: String(id) });
        if (!r || !r.ok) await refreshData();
      });
    });

    ws.querySelectorAll('[data-del-contact]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = +btn.getAttribute('data-del-contact');
        if (!confirm('Remove this contact from your Cardly Contacts?')) return;
        const r = await api({ action: 'delete', id: String(id) });
        if (r && r.ok) {
          await refreshData();
          U.toast('Contact deleted');
        }
      });
    });

    ws.querySelectorAll('[data-edit-contact]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = +btn.getAttribute('data-edit-contact');
        const contact = (data.contacts || []).find(c => c.id === id);
        if (contact) openEditContactModal(contact);
      });
    });

    ws.querySelectorAll('[data-merge-keep]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const keepId = btn.getAttribute('data-merge-keep');
        const dropId = btn.getAttribute('data-merge-drop');
        const r = await api({ action: 'merge_duplicate', keepId, dropId });
        if (r && r.ok) {
          await refreshData();
          U.toast('Duplicates merged cleanly');
        }
      });
    });
  }

  function wireExchangeEvents(ws) {
    ws.querySelector('#ccPaneExchangeBtn')?.addEventListener('click', openExchangeModal);

    ws.querySelectorAll('[data-ex-accept]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const r = await api({ action: 'exchange_respond', exchangeId: btn.getAttribute('data-ex-accept'), decision: 'accepted' });
        if (r && r.ok) {
          await refreshData();
          U.toast('Exchange accepted & saved to your contacts');
        }
      });
    });

    ws.querySelectorAll('[data-ex-decline]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const r = await api({ action: 'exchange_respond', exchangeId: btn.getAttribute('data-ex-decline'), decision: 'declined' });
        if (r && r.ok) {
          await refreshData();
          U.toast('Exchange declined');
        }
      });
    });
  }

  /* ---- Modals (Add Contact, Edit Notes & Groups, Create Group, Exchange) ---- */
  function showModal(title, sub, bodyHtml, onMount) {
    const prev = document.getElementById('ccModal');
    if (prev) prev.remove();
    const bd = document.createElement('div');
    bd.id = 'ccModal';
    bd.className = 'c2-modal-backdrop';
    bd.setAttribute('role', 'dialog');
    bd.setAttribute('aria-modal', 'true');
    bd.innerHTML = `
      <div class="c2-modal">
        <div class="c2-modal__head">
          <div><h3>${esc(title)}</h3>${sub ? `<p class="c2-modal__sub">${esc(sub)}</p>` : ''}</div>
          <button type="button" class="c2-modal__close" data-close aria-label="Close">✕</button>
        </div>
        ${bodyHtml}
      </div>`;
    const close = () => { document.removeEventListener('keydown', onEsc); bd.remove(); };
    const onEsc = e => { if (e.key === 'Escape') close(); };
    bd.addEventListener('click', e => { if (e.target === bd) close(); });
    bd.querySelector('[data-close]').addEventListener('click', close);
    document.addEventListener('keydown', onEsc);
    document.body.appendChild(bd);
    onMount(bd, close);
    bd.querySelector('input, textarea, select, button')?.focus();
  }

  function openAddContactModal() {
    showModal('Add Cardly Contact', 'Paste a public Cardly link or username', `
      <div class="c2-modal__sec">
        <label class="c2-label" for="mAddSlug">Cardly URL or Username</label>
        <input id="mAddSlug" class="input" placeholder="e.g. https://cardly.briefnepal.com/alex-a4f9 or alex-a4f9" style="width:100%">
      </div>
      <div class="c2-modal__sec">
        <label class="c2-label" for="mAddMet">Where You Met (Optional)</label>
        <input id="mAddMet" class="input" placeholder="e.g. Startup Grind Kathmandu" maxlength="160" style="width:100%">
      </div>
      <div class="c2-modal__sec">
        <label class="c2-label" for="mAddNotes">Private Notes (Optional)</label>
        <textarea id="mAddNotes" class="textarea" placeholder="Visible only to you…" maxlength="1500" style="width:100%;min-height:76px"></textarea>
      </div>
      <div id="mAddErr"></div>
      <button type="button" class="c2-btn-primary" id="mAddSubmit">Save Contact</button>
    `, (bd, close) => {
      bd.querySelector('#mAddSubmit').addEventListener('click', async () => {
        const slug = bd.querySelector('#mAddSlug').value.trim();
        const metContext = bd.querySelector('#mAddMet').value.trim();
        const notes = bd.querySelector('#mAddNotes').value.trim();
        const r = await api({ action: 'save', slug, metContext, notes });
        if (!r || !r.ok) {
          bd.querySelector('#mAddErr').innerHTML = `<div class="c2-status-banner c2-status-banner--err">${esc((r && r.error) || 'Could not save contact.')}</div>`;
          return;
        }
        close();
        await refreshData();
        U.toast(r.alreadySaved ? 'Already in your contacts (updated notes)' : 'Saved to Cardly Contacts');
      });
    });
  }

  function openEditContactModal(contact) {
    const groups = data.groups || [];
    const name = (contact.profile && contact.profile.name) || contact.slug;
    showModal(`Notes & Groups · ${name}`, 'Private notes are encrypted in transit and visible only to you.', `
      <div class="c2-modal__sec">
        <label class="c2-label" for="mEdMet">Where We Met</label>
        <input id="mEdMet" class="input" value="${esc(contact.metContext || '')}" maxlength="160" style="width:100%">
      </div>
      <div class="c2-modal__sec">
        <label class="c2-label" for="mEdNotes">Private Notes</label>
        <textarea id="mEdNotes" class="textarea" maxlength="2000" style="width:100%;min-height:92px">${esc(contact.privateNotes || '')}</textarea>
      </div>
      ${groups.length ? `
      <div class="c2-modal__sec">
        <label class="c2-label">Assign to Groups</label>
        <div class="cardly-toggles">
          ${groups.map(g => `
            <label class="cardly-toggle">
              <input type="checkbox" data-grp-chk="${g.id}" ${(contact.groupIds || []).includes(g.id) ? 'checked' : ''}>
              <span class="c2-cc-dot" style="background:${esc(g.color)}"></span> ${esc(g.name)}
            </label>`).join('')}
        </div>
      </div>` : ''}
      <button type="button" class="c2-btn-primary" id="mEdSave">Save Changes</button>
    `, (bd, close) => {
      bd.querySelector('#mEdSave').addEventListener('click', async () => {
        const metContext = bd.querySelector('#mEdMet').value.trim();
        const privateNotes = bd.querySelector('#mEdNotes').value.trim();
        const groupIds = Array.from(bd.querySelectorAll('[data-grp-chk]:checked')).map(c => +c.getAttribute('data-grp-chk'));
        const r = await api({
          action: 'update_notes',
          id: String(contact.id),
          metContext,
          privateNotes,
          groupIds: JSON.stringify(groupIds),
        });
        if (r && r.ok) {
          close();
          await refreshData();
          U.toast('Contact updated');
        }
      });
    });
  }

  function openCreateGroupModal() {
    const colors = ['#2563eb', '#7c3aed', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#06b6d4'];
    showModal('Create Custom Group', 'Organize your Cardly contacts', `
      <div class="c2-modal__sec">
        <label class="c2-label" for="mGrpName">Group Name</label>
        <input id="mGrpName" class="input" placeholder="e.g. Investors, Clients, Founders" maxlength="50" style="width:100%">
      </div>
      <div class="c2-modal__sec">
        <label class="c2-label">Group Color</label>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          ${colors.map((c, i) => `<label style="cursor:pointer"><input type="radio" name="grpColor" value="${c}" ${i === 0 ? 'checked' : ''}> <span class="c2-cc-dot" style="display:inline-block;background:${c};width:16px;height:16px;vertical-align:middle"></span></label>`).join('')}
        </div>
      </div>
      <div id="mGrpErr"></div>
      <button type="button" class="c2-btn-primary" id="mGrpSave">Create Group</button>
    `, (bd, close) => {
      bd.querySelector('#mGrpSave').addEventListener('click', async () => {
        const name = bd.querySelector('#mGrpName').value.trim();
        const color = bd.querySelector('input[name="grpColor"]:checked')?.value || '#2563eb';
        const r = await api({ action: 'create_group', name, color });
        if (!r || !r.ok) {
          bd.querySelector('#mGrpErr').innerHTML = `<div class="c2-status-banner c2-status-banner--err">${esc((r && r.error) || 'Could not create group.')}</div>`;
          return;
        }
        close();
        await refreshData();
        U.toast('Group created');
      });
    });
  }

  function openExchangeModal() {
    const myCards = BOOT.mySharedCards || [];
    if (!myCards.length) {
      showModal('Exchange Digital Card', 'Share your card first', `
        <p class="muted" style="margin-bottom:16px">To exchange cards, you need at least one shared public Cardly card.</p>
        <a class="c2-btn-primary" style="display:grid;place-items:center;text-decoration:none" href="${esc(CB + '/new')}">Create or Share a Card →</a>
      `, () => {});
      return;
    }

    showModal('Exchange Digital Business Card', 'Send your Cardly profile and save theirs simultaneously', `
      <div class="c2-modal__sec">
        <label class="c2-label" for="mExSender">Your Card to Send</label>
        <select id="mExSender" class="input" style="width:100%">
          ${myCards.map(mc => `<option value="${esc(mc.slug)}">${esc(mc.name)} (/${esc(mc.slug)})</option>`).join('')}
        </select>
      </div>
      <div class="c2-modal__sec">
        <label class="c2-label" for="mExRecip">Recipient Cardly Link or Username</label>
        <input id="mExRecip" class="input" placeholder="e.g. alex-a4f9" style="width:100%">
      </div>
      <div class="c2-modal__sec">
        <label class="c2-label" for="mExMsg">Personal Note (Optional)</label>
        <input id="mExMsg" class="input" placeholder="e.g. Great chatting after the keynote!" maxlength="260" style="width:100%">
      </div>
      <div id="mExErr"></div>
      <button type="button" class="c2-btn-primary" id="mExSubmit">Send Card Exchange</button>
    `, (bd, close) => {
      bd.querySelector('#mExSubmit').addEventListener('click', async () => {
        const senderSlug = bd.querySelector('#mExSender').value;
        const recipientSlug = bd.querySelector('#mExRecip').value.trim();
        const message = bd.querySelector('#mExMsg').value.trim();
        const r = await api({ action: 'exchange_send', senderSlug, recipientSlug, message });
        if (!r || !r.ok) {
          bd.querySelector('#mExErr').innerHTML = `<div class="c2-status-banner c2-status-banner--err">${esc((r && r.error) || 'Could not send exchange.')}</div>`;
          return;
        }
        close();
        await refreshData();
        U.toast(r.message || 'Card exchange sent!');
      });
    });
  }

  document.getElementById('ccBtnAdd')?.addEventListener('click', openAddContactModal);
  document.getElementById('ccBtnExchange')?.addEventListener('click', openExchangeModal);

  renderWorkspace();
})();
