/**
 * Event Detail Page - Copy and UI interactions
 */
(function() {
  'use strict';

  // Copy share link to clipboard
  function copyShareLink() {
    const urlElement = document.getElementById('shareUrl');
    const copyBtn = document.getElementById('copyBtn');
    const copyIcon = document.getElementById('copyIcon');
    const checkIcon = document.getElementById('checkIcon');

    if (!urlElement || !copyBtn) return;

    const url = urlElement.textContent;

    navigator.clipboard.writeText(url).then(function() {
      // Show success state
      copyBtn.classList.add('copied');
      if (copyIcon) copyIcon.style.display = 'none';
      if (checkIcon) checkIcon.style.display = 'block';

      // Reset after 2 seconds
      setTimeout(function() {
        copyBtn.classList.remove('copied');
        if (copyIcon) copyIcon.style.display = 'block';
        if (checkIcon) checkIcon.style.display = 'none';
      }, 2000);
    }).catch(function() {
      // Fallback for older browsers
      const textArea = document.createElement('textarea');
      textArea.value = url;
      textArea.style.position = 'fixed';
      textArea.style.left = '-9999px';
      document.body.appendChild(textArea);
      textArea.select();
      try {
        document.execCommand('copy');
        copyBtn.classList.add('copied');
        setTimeout(function() {
          copyBtn.classList.remove('copied');
        }, 2000);
      } catch (err) {
        alert('Impossible de copier le lien');
      }
      document.body.removeChild(textArea);
    });
  }

  // Confirm delete
  function confirmDelete(e) {
    if (!confirm('Êtes-vous sûr de vouloir supprimer cet événement ? Cette action est irréversible.')) {
      e.preventDefault();
      return false;
    }
    return true;
  }

  // Auto-hide success alert after 5 seconds
  function initAlerts() {
    const successAlert = document.querySelector('.alert-success');
    if (successAlert) {
      setTimeout(function() {
        successAlert.style.opacity = '0';
        successAlert.style.transform = 'translateY(-10px)';
        setTimeout(function() {
          successAlert.style.display = 'none';
        }, 300);
      }, 5000);
    }
  }

  // Éditeur inline des disponibilités d'un participant
  function initParticipantEditor() {
    const card = document.getElementById('participantsCard');
    const editor = document.getElementById('participantEditor');
    const grid = document.getElementById('editorGrid');
    if (!card || !editor || !grid) return;

    let dates = [];
    let slots = [];
    try { dates = JSON.parse(card.dataset.dates || '[]'); } catch (e) { /* noop */ }
    try { slots = JSON.parse(card.dataset.slots || '[]'); } catch (e) { /* noop */ }
    const eventId = card.dataset.eventId;
    const csrf = card.dataset.csrf;

    const nameEl = document.getElementById('editorName');
    const msg = document.getElementById('editorMsg');
    const saveBtn = document.getElementById('editorSave');
    let currentPid = null;

    function fmtDate(d) {
      return new Date(d).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' });
    }

    function apply(cell, on) {
      cell.classList.toggle('selected', on);
      cell.setAttribute('aria-selected', on ? 'true' : 'false');
    }

    function attachSelection() {
      let dragging = false;
      let mode = false;
      grid.querySelectorAll('.selectable').forEach(function(cell) {
        cell.addEventListener('mousedown', function(e) {
          e.preventDefault();
          dragging = true;
          mode = !cell.classList.contains('selected');
          apply(cell, mode);
        });
        cell.addEventListener('mouseenter', function() {
          if (dragging) apply(cell, mode);
        });
      });
      document.addEventListener('mouseup', function() { dragging = false; });
    }

    function buildGrid(selected) {
      let html = '<div class="grid-header"><div class="grid-cell header"></div>';
      dates.forEach(function(d) { html += '<div class="grid-cell header">' + fmtDate(d) + '</div>'; });
      html += '</div>';
      slots.forEach(function(slot) {
        html += '<div class="grid-row"><div class="grid-cell time-label">' + slot + '</div>';
        dates.forEach(function(d) {
          const on = selected[d] && selected[d].indexOf(slot) !== -1;
          html += '<div class="grid-cell selectable' + (on ? ' selected' : '') +
            '" data-date="' + d + '" data-slot="' + slot + '"></div>';
        });
        html += '</div>';
      });
      grid.innerHTML = html;
      attachSelection();
    }

    function collect() {
      const out = {};
      grid.querySelectorAll('.selected').forEach(function(cell) {
        const d = cell.dataset.date;
        (out[d] = out[d] || []).push(cell.dataset.slot);
      });
      return out;
    }

    function setMsg(text, cls) {
      msg.textContent = text;
      msg.className = 'editor-msg ' + cls;
      msg.hidden = false;
    }

    function open(btn) {
      currentPid = btn.dataset.participantId;
      if (nameEl) nameEl.textContent = btn.dataset.participantName || '';
      let avail = {};
      try { avail = JSON.parse(btn.dataset.availabilities || '{}'); } catch (e) { /* noop */ }
      buildGrid(avail);
      msg.hidden = true;
      editor.hidden = false;
      editor.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    function save() {
      if (!currentPid) return;
      saveBtn.disabled = true;
      fetch('/admin/events/' + eventId + '/participants/' + currentPid, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'x-csrf-token': csrf,
        },
        body: JSON.stringify({ availabilities: collect() }),
      })
        .then(function(r) {
          if (r.ok) return r.json();
          return r.json().then(function(e) { throw new Error(e.message || 'Erreur'); });
        })
        .then(function() {
          setMsg('Enregistré. Actualisation…', 'success');
          window.location.reload();
        })
        .catch(function(err) {
          setMsg(err.message || 'Échec de l\'enregistrement', 'error');
          saveBtn.disabled = false;
        });
    }

    card.querySelectorAll('.participant-edit').forEach(function(b) {
      b.addEventListener('click', function() { open(b); });
    });
    const cancelBtn = document.getElementById('editorCancel');
    if (cancelBtn) cancelBtn.addEventListener('click', function() { editor.hidden = true; });
    if (saveBtn) saveBtn.addEventListener('click', save);
  }

  // Expose functions to global scope
  window.copyShareLink = copyShareLink;
  window.confirmDelete = confirmDelete;

  // Initialize
  function init() {
    initAlerts();

    // Add copy functionality to button
    const copyBtn = document.getElementById('copyBtn');
    if (copyBtn) {
      copyBtn.addEventListener('click', copyShareLink);
    }

    // Add delete confirmation to form
    const deleteForm = document.getElementById('deleteForm');
    if (deleteForm) {
      deleteForm.addEventListener('submit', confirmDelete);
    }

    initParticipantEditor();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
