/**
 * Vote Page - Availability grid interaction
 */
(function() {
  'use strict';

  function storageKey(token) {
    return 'wtm:participant:' + token;
  }

  // Coche dans la grille les créneaux d'un participant : { '2026-01-15': ['09:00', ...] }
  function applyAvailabilities(grid, availabilities) {
    Object.keys(availabilities || {}).forEach(function(date) {
      (availabilities[date] || []).forEach(function(slot) {
        var cell = grid.querySelector(
          '.selectable[data-date="' + date + '"][data-slot="' + slot + '"]'
        );
        if (cell) {
          cell.classList.add('selected');
          cell.setAttribute('aria-selected', 'true');
        }
      });
    });
  }

  // Affiche le lien personnel de ré-édition après un enregistrement
  function showEditLink(token, editToken) {
    var box = document.getElementById('editLinkBox');
    var input = document.getElementById('editLinkInput');
    if (!box || !input) return;

    var link = window.location.origin + '/e/' + token + '?p=' + encodeURIComponent(editToken);
    input.value = link;
    box.hidden = false;

    var copy = document.getElementById('editLinkCopy');
    if (copy) {
      copy.addEventListener('click', function() {
        input.select();
        var done = function() { copy.textContent = 'Copié'; };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(link).then(done, function() { /* fallback sélection */ });
        } else {
          try { document.execCommand('copy'); done(); } catch (e) { /* sélection manuelle */ }
        }
      });
    }
  }

  function showEditBanner(name) {
    var banner = document.getElementById('editBanner');
    if (!banner) return;
    var nameSpan = document.getElementById('editBannerName');
    if (nameSpan && name) nameSpan.textContent = ' (' + name + ')';
    banner.hidden = false;

    var submit = document.getElementById('voteSubmit');
    if (submit) submit.textContent = 'Mettre a jour mes disponibilites';

    var reset = document.getElementById('editReset');
    if (reset) {
      reset.addEventListener('click', function() {
        try { localStorage.removeItem(banner.dataset.storageKey); } catch (e) { /* localStorage indispo */ }
        window.location.href = window.location.pathname;
      });
    }
  }

  // Pré-remplit la grille depuis le participant mémorisé sur cet appareil
  function setupReEdit(grid) {
    var form = document.getElementById('voteForm');
    var token = form && form.dataset.token;
    if (!token) return;

    var key = storageKey(token);
    var banner = document.getElementById('editBanner');
    if (banner) banner.dataset.storageKey = key;

    // Après un enregistrement, le serveur renvoie ?p=<editToken> : on le mémorise
    // (secret personnel de ré-édition) puis on nettoie l'URL.
    var params = new URLSearchParams(window.location.search);
    var freshToken = params.get('p');
    if (freshToken) {
      try { localStorage.setItem(key, freshToken); } catch (e) { /* localStorage indispo */ }
      showEditLink(token, freshToken);
      params.delete('p');
      var qs = params.toString();
      window.history.replaceState({}, '', window.location.pathname + (qs ? '?' + qs : ''));
    }

    var storedToken;
    try { storedToken = localStorage.getItem(key); } catch (e) { storedToken = null; }
    if (!storedToken) return;

    // Champ caché : prouve au serveur quelle réponse on a le droit de modifier
    var hidden = document.getElementById('editToken');
    if (hidden) hidden.value = storedToken;

    fetch('/e/' + token + '/me?p=' + encodeURIComponent(storedToken), { headers: { Accept: 'application/json' } })
      .then(function(res) {
        if (res.status === 404) {
          try { localStorage.removeItem(key); } catch (e) { /* noop */ }
          if (hidden) hidden.value = '';
          return null;
        }
        return res.ok ? res.json() : null;
      })
      .then(function(payload) {
        var p = payload && payload.participant;
        if (!p) return;
        var nameInput = document.getElementById('name');
        if (nameInput && p.name && !nameInput.value) nameInput.value = p.name;
        applyAvailabilities(grid, p.availabilities);
        showEditBanner(p.name);
      })
      .catch(function() { /* réseau : on laisse le formulaire vierge */ });
  }

  function init() {
    const grid = document.getElementById('availabilityGrid');
    if (!grid) return;

    const cells = grid.querySelectorAll('.selectable');
    let isDragging = false;
    let dragMode = null; // 'select' or 'deselect'

    // Toggle cell selection
    function toggleCell(cell, mode) {
      if (mode === 'select' && !cell.classList.contains('selected')) {
        cell.classList.add('selected');
        cell.setAttribute('aria-selected', 'true');
      } else if (mode === 'deselect' && cell.classList.contains('selected')) {
        cell.classList.remove('selected');
        cell.setAttribute('aria-selected', 'false');
      }
    }

    // Mouse events
    cells.forEach(function(cell) {
      cell.addEventListener('mousedown', function(e) {
        e.preventDefault();
        isDragging = true;
        dragMode = cell.classList.contains('selected') ? 'deselect' : 'select';
        toggleCell(cell, dragMode);
      });

      cell.addEventListener('mouseenter', function() {
        if (isDragging && dragMode) {
          toggleCell(cell, dragMode);
        }
      });
    });

    document.addEventListener('mouseup', function() {
      isDragging = false;
      dragMode = null;
    });

    // Touch events
    let touchStartCell = null;

    cells.forEach(function(cell) {
      cell.addEventListener('touchstart', function(e) {
        e.preventDefault();
        isDragging = true;
        dragMode = cell.classList.contains('selected') ? 'deselect' : 'select';
        touchStartCell = cell;
        toggleCell(cell, dragMode);
      }, { passive: false });

      cell.addEventListener('touchmove', function(e) {
        if (!isDragging) return;
        e.preventDefault();

        var touch = e.touches[0];
        var element = document.elementFromPoint(touch.clientX, touch.clientY);

        if (element && element.classList.contains('selectable') && element !== touchStartCell) {
          toggleCell(element, dragMode);
          touchStartCell = element;
        }
      }, { passive: false });
    });

    document.addEventListener('touchend', function() {
      isDragging = false;
      dragMode = null;
      touchStartCell = null;
    });

    // Keyboard navigation
    cells.forEach(function(cell) {
      cell.addEventListener('keydown', function(e) {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          var mode = cell.classList.contains('selected') ? 'deselect' : 'select';
          toggleCell(cell, mode);
        }
      });
    });

    // Form submission
    var voteForm = document.getElementById('voteForm');
    if (voteForm) {
      voteForm.addEventListener('submit', function(e) {
        var selectedCells = grid.querySelectorAll('.selected');

        // Remove any existing hidden inputs for availability
        var existingInputs = document.querySelectorAll('input[name^="availability"]');
        existingInputs.forEach(function(input) {
          input.remove();
        });

        // Add selected availability as hidden inputs
        selectedCells.forEach(function(cell) {
          var date = cell.dataset.date;
          var slot = cell.dataset.slot;

          var input = document.createElement('input');
          input.type = 'hidden';
          input.name = 'availability[' + date + '][]';
          input.value = slot;
          e.target.appendChild(input);
        });
      });
    }

    setupReEdit(grid);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
