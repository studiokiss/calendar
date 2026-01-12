/**
 * Vote Page - Availability grid interaction
 */
(function() {
  'use strict';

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
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
