// Tab search functionality - injected when needed
(function () {
  // Always allow re-injection for repeated use
  if (window.tabSearchInjected) {
    // If already injected, just show the popup
    if (window.showTabSearchPopup) {
      window.showTabSearchPopup();
    }
    return;
  }
  window.tabSearchInjected = true;

  let searchPopup = null;
  let allTabs = [];
  let filteredTabs = [];
  let selectedIndex = 0;

  async function showTabSearchPopup() {
    if (searchPopup) {
      hideTabSearchPopup();
      return;
    }

    // Get all tabs
    try {
      const response = await new Promise((resolve, reject) => {
        chrome.runtime.sendMessage({ action: "getAllTabs" }, (response) => {
          if (chrome.runtime.lastError) {
            reject(new Error(chrome.runtime.lastError.message));
          } else {
            resolve(response);
          }
        });
      });

      allTabs = response.tabs;
      filteredTabs = [...allTabs];
    } catch (error) {
      console.error("Error getting tabs:", error);
      allTabs = [];
      filteredTabs = [];
    }

    createPopup();
    renderResults();
  }

  function createPopup() {
    // Remove any existing popup first
    const existingPopup = document.getElementById("tab-search-popup");
    if (existingPopup) {
      existingPopup.remove();
    }

    // Create popup container
    searchPopup = document.createElement("div");
    searchPopup.id = "tab-search-popup";
    searchPopup.innerHTML = `
      <div class="tab-search-container">
        <div class="search-input-container">
          <svg class="search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="11" cy="11" r="8"></circle>
            <path d="m21 21-4.35-4.35"></path>
          </svg>
          <input type="text" id="tab-search-input" placeholder="Start typing..." />
        </div>
        <div id="tab-results" class="tab-results"></div>
      </div>
    `;

    // Add or update styles
    let style = document.getElementById("tab-search-styles");
    if (!style) {
      style = document.createElement("style");
      style.id = "tab-search-styles";
      style.textContent = `
        #tab-search-popup {
          position: fixed !important;
          top: 0 !important;
          left: 0 !important;
          width: 100% !important;
          height: 100% !important;
          background: rgba(0, 0, 0, 0.4) !important;
          z-index: 2147483647 !important;
          display: flex !important;
          justify-content: center !important;
          align-items: flex-start !important;
          padding-top: 8vh !important;
          backdrop-filter: blur(8px) !important;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif !important;
          animation: fadeIn 0.15s ease-out !important;
        }

        @keyframes fadeIn {
          from {
            opacity: 0 !important;
            transform: translateY(-20px) !important;
          }
          to {
            opacity: 1 !important;
            transform: translateY(0) !important;
          }
        }

        #tab-search-popup * {
          box-sizing: border-box !important;
        }

        .tab-search-container {
          background: linear-gradient(145deg, #ffffff 0%, #f8fafc 100%) !important;
          border-radius: 16px !important;
          width: 640px !important;
          max-width: 90vw !important;
          box-shadow: 
            0 20px 25px -5px rgba(0, 0, 0, 0.1),
            0 10px 10px -5px rgba(0, 0, 0, 0.04),
            0 0 0 1px rgba(0, 0, 0, 0.05) !important;
          overflow: hidden !important;
          border: 1px solid rgba(255, 255, 255, 0.8) !important;
          animation: slideUp 0.2s ease-out !important;
        }

        @keyframes slideUp {
          from {
            transform: translateY(20px) scale(0.95) !important;
            opacity: 0 !important;
          }
          to {
            transform: translateY(0) scale(1) !important;
            opacity: 1 !important;
          }
        }

        .search-input-container {
          position: relative !important;
          padding: 20px 24px !important;
          background: rgba(255, 255, 255, 0.9) !important;
          border-bottom: 1px solid rgba(0, 0, 0, 0.06) !important;
        }

        .search-icon {
          position: absolute !important;
          left: 28px !important;
          top: 50% !important;
          transform: translateY(-50%) !important;
          color: #64748b !important;
          z-index: 1 !important;
          opacity: 0.7 !important;
        }

        #tab-search-input {
          width: 100% !important;
          padding: 14px 16px 14px 44px !important;
          border: 2px solid transparent !important;
          border-radius: 12px !important;
          outline: none !important;
          font-size: 16px !important;
          background: rgba(248, 250, 252, 0.8) !important;
          color: #1e293b !important;
          transition: all 0.2s ease !important;
          font-weight: 500 !important;
        }

        #tab-search-input:focus {
          background: rgba(255, 255, 255, 0.9) !important;
          border-color: #3b82f6 !important;
          box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1) !important;
        }

        #tab-search-input::placeholder {
          color: #94a3b8 !important;
          font-weight: 400 !important;
        }

        .tab-results {
        background: #000;
          max-height: 420px !important;
          overflow-y: auto !important;
          padding: 8px !important;
        }

        .tab-results::-webkit-scrollbar {
          width: 6px !important;
        }

        .tab-results::-webkit-scrollbar-track {
          background: rgba(0, 0, 0, 0.02) !important;
          border-radius: 3px !important;
        }

        .tab-results::-webkit-scrollbar-thumb {
          background: rgba(0, 0, 0, 0.1) !important;
          border-radius: 3px !important;
        }

        .tab-results::-webkit-scrollbar-thumb:hover {
          background: rgba(0, 0, 0, 0.2) !important;
        }

        .tab-result-item {
          padding: 16px 20px !important;
          display: flex !important;
          align-items: center !important;
          cursor: pointer !important;
          border-radius: 12px !important;
          margin-bottom: 4px !important;
          transition: all 0.15s ease !important;
          position: relative !important;
          background: rgba(255, 255, 255, 0.5) !important;
          border: 1px solid transparent !important;
        }

        .tab-result-item:hover {
          background: rgba(59, 130, 246, 0.08) !important;
          border-color: rgba(59, 130, 246, 0.2) !important;
          transform: translateY(-1px) !important;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05) !important;
        }

        .tab-result-item.selected {
          background: linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%) !important;
          color: white !important;
          border-color: #2563eb !important;
          transform: translateY(-1px) !important;
          box-shadow: 
            0 8px 25px rgba(59, 130, 246, 0.3),
            0 4px 12px rgba(0, 0, 0, 0.1) !important;
        }

        .tab-result-item.selected::before {
          content: '' !important;
          position: absolute !important;
          left: 8px !important;
          top: 50% !important;
          transform: translateY(-50%) !important;
          width: 4px !important;
          height: 24px !important;
          background: rgba(255, 255, 255, 0.8) !important;
          border-radius: 2px !important;
        }

        .tab-favicon {
          width: 20px !important;
          height: 20px !important;
          margin-right: 16px !important;
          flex-shrink: 0 !important;
          border-radius: 4px !important;
          background: rgba(0, 0, 0, 0.02) !important;
          padding: 2px !important;
        }

        .tab-result-item.selected .tab-favicon {
          background: rgba(255, 255, 255, 0.15) !important;
        }

        .tab-info {
          flex: 1 !important;
          min-width: 0 !important;
          padding-left: 4px !important;
        }

        .tab-title {
          font-size: 15px !important;
          font-weight: 600 !important;
          margin-bottom: 4px !important;
          white-space: nowrap !important;
          overflow: hidden !important;
          text-overflow: ellipsis !important;
          color: #1e293b !important;
          line-height: 1.4 !important;
        }

        .tab-result-item.selected .tab-title {
          color: white !important;
        }

        .tab-url {
          font-size: 13px !important;
          color: #64748b !important;
          white-space: nowrap !important;
          overflow: hidden !important;
          text-overflow: ellipsis !important;
          font-weight: 400 !important;
          opacity: 0.8 !important;
        }

        .tab-result-item.selected .tab-url {
          color: rgba(255, 255, 255, 0.85) !important;
          opacity: 1 !important;
        }

        .no-results {
          padding: 48px 24px !important;
          text-align: center !important;
          color: #64748b !important;
          font-style: italic !important;
          font-size: 15px !important;
          background: rgba(248, 250, 252, 0.5) !important;
          border-radius: 12px !important;
          margin: 16px !important;
        }

        .no-results::before {
          content: '🔍' !important;
          display: block !important;
          font-size: 24px !important;
          margin-bottom: 12px !important;
          opacity: 0.5 !important;
        }

        /* Dark mode support */
        @media (prefers-color-scheme: dark) {
          .tab-search-container {
            background: linear-gradient(145deg, #1e293b 0%, #0f172a 100%) !important;
            border-color: rgba(255, 255, 255, 0.1) !important;
          }

          .search-input-container {
            background: rgba(30, 41, 59, 0.9) !important;
            border-bottom-color: rgba(255, 255, 255, 0.1) !important;
          }

          #tab-search-input {
            background: rgba(15, 23, 42, 0.8) !important;
            color: #e2e8f0 !important;
          }

          #tab-search-input:focus {
            background: rgba(30, 41, 59, 0.9) !important;
          }

          .tab-result-item {
            background: rgba(30, 41, 59, 0.5) !important;
          }

          .tab-result-item:hover {
            background: rgba(59, 130, 246, 0.15) !important;
          }

          .tab-title {
            color: #e2e8f0 !important;
          }

          .tab-url {
            color: #94a3b8 !important;
          }

          .no-results {
            background: rgba(15, 23, 42, 0.5) !important;
            color: #94a3b8 !important;
          }
        }

        /* Add subtle animations for better UX */
        .tab-result-item .tab-favicon {
          transition: transform 0.2s ease !important;
        }

        .tab-result-item:hover .tab-favicon {
          transform: scale(1.1) !important;
        }

        .tab-result-item.selected .tab-favicon {
          transform: scale(1.05) !important;
        }
      `;
      document.head.appendChild(style);
    }

    document.body.appendChild(searchPopup);

    // Focus input
    const input = document.getElementById("tab-search-input");
    input.focus();

    // Add event listeners
    input.addEventListener("input", handleSearch);
    input.addEventListener("keydown", handleKeydown);
    searchPopup.addEventListener("click", handlePopupClick);
  }

  function handleSearch(e) {
    const query = e.target.value.toLowerCase().trim();

    if (query === "") {
      filteredTabs = [...allTabs];
    } else {
      filteredTabs = allTabs.filter(
        (tab) =>
          tab.title.toLowerCase().includes(query) ||
          tab.url.toLowerCase().includes(query)
      );
    }

    selectedIndex = 0;
    renderResults();
  }

  function handleKeydown(e) {
    switch (e.key) {
      case "Escape":
        e.preventDefault();
        hideTabSearchPopup();
        break;
      case "ArrowDown":
        e.preventDefault();
        selectedIndex = Math.min(selectedIndex + 1, filteredTabs.length - 1);
        renderResults();
        break;
      case "ArrowUp":
        e.preventDefault();
        selectedIndex = Math.max(selectedIndex - 1, 0);
        renderResults();
        break;
      case "Enter":
        e.preventDefault();
        if (filteredTabs.length > 0) {
          switchToTab(filteredTabs[selectedIndex].id);
        }
        break;
    }
  }

  function handlePopupClick(e) {
    if (e.target === searchPopup) {
      hideTabSearchPopup();
    }

    // Handle clicking on tab result
    const tabItem = e.target.closest(".tab-result-item");
    if (tabItem) {
      const tabId = parseInt(tabItem.dataset.tabId);
      switchToTab(tabId);
    }
  }

  function renderResults() {
    const resultsContainer = document.getElementById("tab-results");

    if (filteredTabs.length === 0) {
      resultsContainer.innerHTML =
        '<div class="no-results">No matching tabs found</div>';
      return;
    }

    resultsContainer.innerHTML = filteredTabs
      .map(
        (tab, index) => `
      <div class="tab-result-item ${
        index === selectedIndex ? "selected" : ""
      }" data-tab-id="${tab.id}">
        <img class="tab-favicon" src="${
          tab.favIconUrl ||
          'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14,2 14,8 20,8"></polyline></svg>'
        }" alt="">
        <div class="tab-info">
          <div class="tab-title">${escapeHtml(tab.title)}</div>
          <div class="tab-url">${escapeHtml(tab.url)}</div>
        </div>
      </div>
    `
      )
      .join("");

    // Scroll selected item into view
    const selectedElement = resultsContainer.querySelector(
      ".tab-result-item.selected"
    );
    if (selectedElement) {
      selectedElement.scrollIntoView({ block: "nearest" });
    }
  }

  async function switchToTab(tabId) {
    try {
      await new Promise((resolve, reject) => {
        chrome.runtime.sendMessage(
          { action: "switchToTab", tabId: tabId },
          (response) => {
            if (chrome.runtime.lastError) {
              reject(new Error(chrome.runtime.lastError.message));
            } else {
              resolve(response);
            }
          }
        );
      });
      hideTabSearchPopup();
    } catch (error) {
      console.error("Error switching to tab:", error);
      hideTabSearchPopup();
    }
  }

  function hideTabSearchPopup() {
    if (searchPopup) {
      searchPopup.remove();
      searchPopup = null;
    }
  }

  function escapeHtml(text) {
    const div = document.createElement("div");
    div.textContent = text;
    return div.innerHTML;
  }

  // Make the function globally available for reuse
  window.showTabSearchPopup = showTabSearchPopup;

  // Show the popup immediately when this script is injected
  showTabSearchPopup();
})();
