// Carbon Tracker Content Script
(function() {
  'use strict';

  // Configuration
  const ENERGY_PER_QUERY = {
    smartphoneCharges: 0.4,  // Each query = 0.4 smartphone charges
    googleSearches: 12,       // Each query = 12 Google searches
    ledHours: 0.18            // Each query = 0.18 hours of LED light
  };

  const COLOR_THRESHOLDS = {
    green: 0,
    yellow: 16,
    orange: 41,
    red: 71,
    maroon: 100
  };

  let queryCount = 0;
  let widgetElement = null;
  let isDragging = false;
  let dragOffset = { x: 0, y: 0 };

  // Load saved data
  chrome.storage.local.get(['queryCount'], (result) => {
    queryCount = result.queryCount || 0;
    createWidget();
    updateWidget();
  });

  // Create the floating widget
  function createWidget() {
    if (widgetElement) return;

    widgetElement = document.createElement('div');
    widgetElement.id = 'carbon-tracker-widget';
    widgetElement.innerHTML = `
      <div class="widget-header">
        <span class="widget-icon">🌍</span>
        <span class="widget-title">Session Impact</span>
      </div>
      <div class="widget-content">
        <div class="impact-item">
          <span class="impact-icon">📱</span>
          <span class="impact-value" id="smartphone-value">0.0 smartphone charges</span>
        </div>
        <div class="impact-item">
          <span class="impact-icon">🔍</span>
          <span class="impact-value" id="search-value">0 Google searches</span>
        </div>
        <div class="impact-item">
          <span class="impact-icon">💡</span>
          <span class="impact-value" id="led-value">0.0 hours LED light</span>
        </div>
      </div>
      <div class="widget-footer">
        <div class="query-count">Queries: <span id="query-count">0</span></div>
        <button id="reset-counter" class="reset-btn">Reset Counter</button>
      </div>
    `;

    document.body.appendChild(widgetElement);

    // Make widget draggable
    const header = widgetElement.querySelector('.widget-header');
    header.addEventListener('mousedown', startDrag);
    document.addEventListener('mousemove', drag);
    document.addEventListener('mouseup', stopDrag);

    // Reset button
    document.getElementById('reset-counter').addEventListener('click', resetCounter);
  }

  // Dragging functionality
  function startDrag(e) {
    isDragging = true;
    const rect = widgetElement.getBoundingClientRect();
    dragOffset.x = e.clientX - rect.left;
    dragOffset.y = e.clientY - rect.top;
    widgetElement.style.cursor = 'grabbing';
  }

  function drag(e) {
    if (!isDragging) return;
    e.preventDefault();
    const x = e.clientX - dragOffset.x;
    const y = e.clientY - dragOffset.y;
    widgetElement.style.left = `${x}px`;
    widgetElement.style.top = `${y}px`;
    widgetElement.style.right = 'auto';
    widgetElement.style.bottom = 'auto';
  }

  function stopDrag() {
    isDragging = false;
    if (widgetElement) {
      widgetElement.style.cursor = 'grab';
    }
  }

  // Update widget display
  function updateWidget() {
    if (!widgetElement) return;

    const smartphones = (queryCount * ENERGY_PER_QUERY.smartphoneCharges).toFixed(1);
    const searches = Math.round(queryCount * ENERGY_PER_QUERY.googleSearches);
    const ledHours = (queryCount * ENERGY_PER_QUERY.ledHours).toFixed(1);

    document.getElementById('smartphone-value').textContent = `${smartphones} smartphone charges`;
    document.getElementById('search-value').textContent = `${searches} Google searches`;
    document.getElementById('led-value').textContent = `${ledHours} hours LED light`;
    document.getElementById('query-count').textContent = queryCount;

    // Update color based on query count
    updateWidgetColor();
  }

  // Update widget background color
  function updateWidgetColor() {
    let colorClass = 'green';
    
    if (queryCount >= COLOR_THRESHOLDS.maroon) {
      colorClass = 'maroon';
    } else if (queryCount >= COLOR_THRESHOLDS.red) {
      colorClass = 'red';
    } else if (queryCount >= COLOR_THRESHOLDS.orange) {
      colorClass = 'orange';
    } else if (queryCount >= COLOR_THRESHOLDS.yellow) {
      colorClass = 'yellow';
    }

    widgetElement.className = `color-${colorClass}`;
    
    // Add pulse animation
    widgetElement.classList.add('pulse');
    setTimeout(() => {
      widgetElement.classList.remove('pulse');
    }, 600);
  }

  // Reset counter
  function resetCounter() {
    queryCount = 0;
    chrome.storage.local.set({ queryCount: 0 });
    updateWidget();
  }

  // Increment query count
  function incrementQuery() {
    queryCount++;
    chrome.storage.local.set({ queryCount });
    updateWidget();
  }

  // Monitor for query submissions
  function observeQuerySubmissions() {
    // Look for the send button or form submissions
    const observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        mutation.addedNodes.forEach((node) => {
          // Check if a new message was added (user's query or AI response)
          if (node.nodeType === 1 && node.matches && 
              (node.matches('[data-message-author-role="user"]') || 
               node.querySelector('[data-message-author-role="user"]'))) {
            incrementQuery();
          }
        });
      });
    });

    // Observe the chat container
    const chatContainer = document.querySelector('main') || document.body;
    observer.observe(chatContainer, {
      childList: true,
      subtree: true
    });

    // Also monitor for button clicks (send button)
    document.addEventListener('click', (e) => {
      const target = e.target;
      // Check if it's a send button
      if (target.closest('button[aria-label*="Send"]') || 
          target.closest('button[type="submit"]')) {
        // Small delay to ensure message is sent
        setTimeout(incrementQuery, 500);
      }
    }, true);

    // Monitor Enter key presses in textarea
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        const target = e.target;
        if (target.tagName === 'TEXTAREA' || target.contentEditable === 'true') {
          // Check if there's content
          if (target.value?.trim() || target.textContent?.trim()) {
            setTimeout(incrementQuery, 500);
          }
        }
      }
    }, true);
  }

  // Initialize
  observeQuerySubmissions();
})();