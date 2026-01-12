/**
 * Events List Page - Copy link and UI interactions
 */
(function() {
  'use strict';

  // Copy share link to clipboard
  function copyShareLink(button) {
    var token = button.getAttribute('data-token');
    if (!token) return;

    var url = window.location.origin + '/e/' + token;
    var copyIcon = button.querySelector('.icon-copy');
    var checkIcon = button.querySelector('.icon-check');

    navigator.clipboard.writeText(url).then(function() {
      // Show success state
      button.classList.add('copied');
      if (copyIcon) copyIcon.style.display = 'none';
      if (checkIcon) checkIcon.style.display = 'block';

      // Reset after 2 seconds
      setTimeout(function() {
        button.classList.remove('copied');
        if (copyIcon) copyIcon.style.display = 'block';
        if (checkIcon) checkIcon.style.display = 'none';
      }, 2000);
    }).catch(function() {
      // Fallback for older browsers
      var textArea = document.createElement('textarea');
      textArea.value = url;
      textArea.style.position = 'fixed';
      textArea.style.left = '-9999px';
      document.body.appendChild(textArea);
      textArea.select();
      try {
        document.execCommand('copy');
        button.classList.add('copied');
        if (copyIcon) copyIcon.style.display = 'none';
        if (checkIcon) checkIcon.style.display = 'block';
        setTimeout(function() {
          button.classList.remove('copied');
          if (copyIcon) copyIcon.style.display = 'block';
          if (checkIcon) checkIcon.style.display = 'none';
        }, 2000);
      } catch (err) {
        console.error('Copy failed:', err);
      }
      document.body.removeChild(textArea);
    });
  }

  // Auto-hide success alert after 5 seconds
  function initAlerts() {
    var successAlert = document.getElementById('successAlert');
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

  // Initialize
  function init() {
    initAlerts();

    // Add click handlers to copy buttons
    var copyButtons = document.querySelectorAll('.btn-copy');
    copyButtons.forEach(function(button) {
      button.addEventListener('click', function() {
        copyShareLink(button);
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
