/**
 * Calendar - Frontend JavaScript
 */

(function() {
  'use strict';

  // ==========================================================================
  // Availability Grid - Drag Selection
  // ==========================================================================

  class AvailabilityGrid {
    constructor(container) {
      this.container = container;
      this.isSelecting = false;
      this.selectionMode = null; // 'select' or 'deselect'
      this.selectedSlots = new Set();
      this.inputField = document.getElementById('availability-data');
      
      this.init();
    }

    init() {
      const slots = this.container.querySelectorAll('.time-slot');
      
      // Load existing selection
      if (this.inputField && this.inputField.value) {
        try {
          const data = JSON.parse(this.inputField.value);
          Object.entries(data).forEach(([date, times]) => {
            times.forEach(time => {
              this.selectedSlots.add(`${date}_${time}`);
            });
          });
          this.updateDisplay();
        } catch (e) {
          console.error('Failed to parse availability data:', e);
        }
      }

      // Mouse events
      this.container.addEventListener('mousedown', (e) => this.onMouseDown(e));
      document.addEventListener('mousemove', (e) => this.onMouseMove(e));
      document.addEventListener('mouseup', () => this.onMouseUp());

      // Touch events
      this.container.addEventListener('touchstart', (e) => this.onTouchStart(e), { passive: false });
      document.addEventListener('touchmove', (e) => this.onTouchMove(e), { passive: false });
      document.addEventListener('touchend', () => this.onMouseUp());

      // Prevent text selection during drag
      this.container.addEventListener('selectstart', (e) => {
        if (this.isSelecting) e.preventDefault();
      });
    }

    onMouseDown(e) {
      const slot = e.target.closest('.time-slot');
      if (!slot) return;

      this.isSelecting = true;
      const key = slot.dataset.key;
      this.selectionMode = this.selectedSlots.has(key) ? 'deselect' : 'select';
      this.toggleSlot(slot, key);
    }

    onMouseMove(e) {
      if (!this.isSelecting) return;
      
      const slot = document.elementFromPoint(e.clientX, e.clientY);
      if (slot && slot.classList.contains('time-slot')) {
        this.toggleSlot(slot, slot.dataset.key);
      }
    }

    onTouchStart(e) {
      const touch = e.touches[0];
      const slot = document.elementFromPoint(touch.clientX, touch.clientY);
      if (!slot || !slot.classList.contains('time-slot')) return;

      e.preventDefault();
      this.isSelecting = true;
      const key = slot.dataset.key;
      this.selectionMode = this.selectedSlots.has(key) ? 'deselect' : 'select';
      this.toggleSlot(slot, key);
    }

    onTouchMove(e) {
      if (!this.isSelecting) return;
      e.preventDefault();

      const touch = e.touches[0];
      const slot = document.elementFromPoint(touch.clientX, touch.clientY);
      if (slot && slot.classList.contains('time-slot')) {
        this.toggleSlot(slot, slot.dataset.key);
      }
    }

    onMouseUp() {
      this.isSelecting = false;
      this.selectionMode = null;
      this.saveSelection();
    }

    toggleSlot(slot, key) {
      if (this.selectionMode === 'select') {
        this.selectedSlots.add(key);
        slot.classList.remove('time-slot-empty');
        slot.classList.add('time-slot-selected');
        slot.setAttribute('aria-selected', 'true');
      } else {
        this.selectedSlots.delete(key);
        slot.classList.remove('time-slot-selected');
        slot.classList.add('time-slot-empty');
        slot.setAttribute('aria-selected', 'false');
      }
    }

    updateDisplay() {
      const slots = this.container.querySelectorAll('.time-slot');
      slots.forEach(slot => {
        const key = slot.dataset.key;
        if (this.selectedSlots.has(key)) {
          slot.classList.remove('time-slot-empty');
          slot.classList.add('time-slot-selected');
          slot.setAttribute('aria-selected', 'true');
        } else {
          slot.classList.remove('time-slot-selected');
          slot.classList.add('time-slot-empty');
          slot.setAttribute('aria-selected', 'false');
        }
      });
    }

    saveSelection() {
      if (!this.inputField) return;

      const data = {};
      this.selectedSlots.forEach(key => {
        const [date, time] = key.split('_');
        if (!data[date]) data[date] = [];
        data[date].push(time);
      });

      // Sort times for each date
      Object.keys(data).forEach(date => {
        data[date].sort();
      });

      this.inputField.value = JSON.stringify(data);
    }
  }

  // ==========================================================================
  // Copy to Clipboard
  // ==========================================================================

  function initCopyButtons() {
    document.querySelectorAll('[data-copy]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const text = btn.dataset.copy;
        try {
          await navigator.clipboard.writeText(text);
          
          // Show success feedback
          const originalHTML = btn.innerHTML;
          btn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>';
          btn.classList.add('badge-success');
          
          setTimeout(() => {
            btn.innerHTML = originalHTML;
            btn.classList.remove('badge-success');
          }, 2000);
        } catch (err) {
          console.error('Failed to copy:', err);
        }
      });
    });
  }

  // ==========================================================================
  // Form Validation
  // ==========================================================================

  function initFormValidation() {
    const forms = document.querySelectorAll('form[data-validate]');
    
    forms.forEach(form => {
      form.addEventListener('submit', (e) => {
        const inputs = form.querySelectorAll('[required]');
        let isValid = true;

        inputs.forEach(input => {
          if (!input.value.trim()) {
            isValid = false;
            input.classList.add('input-error');
          } else {
            input.classList.remove('input-error');
          }
        });

        if (!isValid) {
          e.preventDefault();
        }
      });
    });
  }

  // ==========================================================================
  // Alert Auto-dismiss
  // ==========================================================================

  function initAlertDismiss() {
    document.querySelectorAll('.alert[data-dismiss]').forEach(alert => {
      setTimeout(() => {
        alert.style.animation = 'fadeOut 0.2s ease-out forwards';
        setTimeout(() => alert.remove(), 200);
      }, parseInt(alert.dataset.dismiss) || 5000);
    });
  }

  // ==========================================================================
  // Initialize
  // ==========================================================================

  document.addEventListener('DOMContentLoaded', () => {
    // Initialize availability grid
    const gridContainer = document.getElementById('availability-grid');
    if (gridContainer) {
      new AvailabilityGrid(gridContainer);
    }

    // Initialize other components
    initCopyButtons();
    initFormValidation();
    initAlertDismiss();

    // Add fade-in animation to cards
    document.querySelectorAll('.card').forEach(card => {
      card.classList.add('animate-fade-in');
    });
  });

})();
