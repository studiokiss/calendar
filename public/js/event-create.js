/**
 * Event Create Page - Calendar and Form Logic
 */
(function() {
  'use strict';

  let currentDate = new Date();
  let selectedDates = new Set();

  // Drag selection state
  let isDragging = false;
  let dragMode = null; // 'select' or 'deselect'
  let autoNavTimeout = null;
  let updateDebounceTimeout = null;

  // Get today's date at midnight (cached per render cycle)
  function getToday() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return today;
  }

  // Safe DOM element creation (XSS protection)
  function createElement(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  function renderCalendar() {
    const grid = document.getElementById('calendarGrid');
    const monthLabel = document.getElementById('currentMonth');

    if (!grid || !monthLabel) return;

    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    monthLabel.textContent = new Date(year, month).toLocaleDateString('fr-FR', {
      month: 'long',
      year: 'numeric'
    });

    // Clear grid safely
    grid.replaceChildren();

    // Create weekdays header
    const weekdaysDiv = createElement('div', 'calendar-weekdays');
    ['Lu', 'Ma', 'Me', 'Je', 'Ve', 'Sa', 'Di'].forEach(function(d) {
      weekdaysDiv.appendChild(createElement('span', null, d));
    });
    grid.appendChild(weekdaysDiv);

    // Create days grid
    const daysDiv = createElement('div', 'calendar-days');

    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startDay = (firstDay.getDay() + 6) % 7;

    // Empty cells for alignment
    for (let i = 0; i < startDay; i++) {
      const emptyEl = createElement('span', 'calendar-day empty');
      daysDiv.appendChild(emptyEl);
    }

    const today = getToday();

    // Day cells
    for (let day = 1; day <= lastDay.getDate(); day++) {
      const dateStr = year + '-' + String(month + 1).padStart(2, '0') + '-' + String(day).padStart(2, '0');
      const dateObj = new Date(year, month, day);
      const isPast = dateObj < today;
      const isToday = dateObj.getTime() === today.getTime();
      const isSelected = selectedDates.has(dateStr);

      let className = 'calendar-day';
      if (isPast) className += ' past';
      if (isToday) className += ' today';
      if (isSelected) className += ' selected';

      const dayEl = createElement('span', className, day);
      dayEl.dataset.date = dateStr;

      if (!isPast) {
        // Mouse events for drag selection
        dayEl.addEventListener('mousedown', function(e) {
          e.preventDefault();
          isDragging = true;
          dragMode = selectedDates.has(dateStr) ? 'deselect' : 'select';
          applyDragMode(dateStr);
        });

        dayEl.addEventListener('mouseenter', function() {
          if (isDragging && dragMode) {
            applyDragMode(dateStr);
          }
        });

        // Touch events
        dayEl.addEventListener('touchstart', function(e) {
          e.preventDefault();
          isDragging = true;
          dragMode = selectedDates.has(dateStr) ? 'deselect' : 'select';
          applyDragMode(dateStr);
        }, { passive: false });

        dayEl.addEventListener('touchmove', function(e) {
          if (!isDragging) return;
          e.preventDefault();
          const touch = e.touches[0];
          const element = document.elementFromPoint(touch.clientX, touch.clientY);
          if (element && element.classList.contains('calendar-day') && element.dataset.date) {
            applyDragMode(element.dataset.date);
          }
        }, { passive: false });
      }

      daysDiv.appendChild(dayEl);
    }

    grid.appendChild(daysDiv);
  }

  function changeMonth(delta) {
    currentDate.setMonth(currentDate.getMonth() + delta);
    renderCalendar();
  }

  function applyDragMode(dateStr) {
    const dateObj = new Date(dateStr);
    if (dateObj < getToday()) return;

    let changed = false;
    if (dragMode === 'select') {
      if (!selectedDates.has(dateStr) && selectedDates.size < 31) {
        selectedDates.add(dateStr);
        updateDayVisual(dateStr, true);
        changed = true;
      }
    } else if (dragMode === 'deselect') {
      if (selectedDates.has(dateStr)) {
        selectedDates.delete(dateStr);
        updateDayVisual(dateStr, false);
        changed = true;
      }
    }

    if (changed) {
      debouncedUpdateSelectedDates();
    }
  }

  function debouncedUpdateSelectedDates() {
    if (updateDebounceTimeout) clearTimeout(updateDebounceTimeout);
    updateDebounceTimeout = setTimeout(updateSelectedDates, 50);
  }

  function updateDayVisual(dateStr, selected) {
    const dayEl = document.querySelector(`.calendar-day[data-date="${dateStr}"]`);
    if (dayEl) {
      if (selected) {
        dayEl.classList.add('selected');
      } else {
        dayEl.classList.remove('selected');
      }
    }
  }

  function setupGlobalDragHandlers() {
    document.addEventListener('mouseup', function() {
      isDragging = false;
      dragMode = null;
      if (autoNavTimeout) {
        clearTimeout(autoNavTimeout);
        autoNavTimeout = null;
      }
    });

    document.addEventListener('touchend', function() {
      isDragging = false;
      dragMode = null;
      if (autoNavTimeout) {
        clearTimeout(autoNavTimeout);
        autoNavTimeout = null;
      }
    });

    // Setup navigation buttons
    const navButtons = document.querySelectorAll('.calendar-nav-btn');
    navButtons.forEach(function(btn) {
      const delta = parseInt(btn.dataset.delta, 10);
      if (isNaN(delta)) return;

      btn.addEventListener('click', function(e) {
        e.preventDefault();
        changeMonth(delta);
      });

      btn.addEventListener('mouseenter', function() {
        if (isDragging) {
          if (autoNavTimeout) clearTimeout(autoNavTimeout);
          autoNavTimeout = setTimeout(function() {
            if (isDragging) {
              changeMonth(delta);
            }
          }, 200);
        }
      });

      btn.addEventListener('mouseleave', function() {
        if (autoNavTimeout) {
          clearTimeout(autoNavTimeout);
          autoNavTimeout = null;
        }
      });
    });
  }

  function removeDate(dateStr) {
    selectedDates.delete(dateStr);
    updateSelectedDates();
    renderCalendar();
  }

  function updateSelectedDates() {
    const sorted = Array.from(selectedDates).sort();
    const section = document.getElementById('selectedDatesSection');
    const countEl = document.getElementById('selectedCount');
    const listEl = document.getElementById('selectedDatesList');
    const datesInput = document.getElementById('datesInput');

    if (!section || !countEl || !listEl || !datesInput) return;

    countEl.textContent = sorted.length;
    datesInput.value = JSON.stringify(sorted);

    // Show/hide section
    section.style.display = sorted.length > 0 ? 'block' : 'none';

    // Clear and rebuild list
    listEl.replaceChildren();

    sorted.forEach(function(dateStr) {
      const tag = createElement('span', 'date-tag');

      const dateText = new Date(dateStr).toLocaleDateString('fr-FR', {
        weekday: 'short',
        day: 'numeric',
        month: 'short'
      });

      const textSpan = document.createElement('span');
      textSpan.textContent = dateText;
      tag.appendChild(textSpan);

      // Add remove icon
      const removeIcon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      removeIcon.setAttribute('viewBox', '0 0 24 24');
      removeIcon.setAttribute('fill', 'none');
      removeIcon.setAttribute('stroke', 'currentColor');
      removeIcon.setAttribute('stroke-width', '2');
      const line1 = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line1.setAttribute('x1', '18');
      line1.setAttribute('y1', '6');
      line1.setAttribute('x2', '6');
      line1.setAttribute('y2', '18');
      const line2 = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line2.setAttribute('x1', '6');
      line2.setAttribute('y1', '6');
      line2.setAttribute('x2', '18');
      line2.setAttribute('y2', '18');
      removeIcon.appendChild(line1);
      removeIcon.appendChild(line2);
      tag.appendChild(removeIcon);

      tag.addEventListener('click', function() {
        removeDate(dateStr);
      });
      tag.setAttribute('title', 'Cliquez pour retirer');

      listEl.appendChild(tag);
    });
  }

  // Form validation
  function initFormValidation() {
    const form = document.getElementById('eventForm');
    if (!form) return;

    form.addEventListener('submit', function(e) {
      if (selectedDates.size === 0) {
        e.preventDefault();
        alert('Veuillez sélectionner au moins une date');
        return;
      }

      const timeStart = document.getElementById('timeStart').value;
      const timeEnd = document.getElementById('timeEnd').value;

      if (timeStart >= timeEnd) {
        e.preventDefault();
        alert("L'heure de fin doit être après l'heure de début");
        return;
      }
    });
  }

  // Initialize when DOM is ready
  function init() {
    renderCalendar();
    initFormValidation();
    setupGlobalDragHandlers();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
