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
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
