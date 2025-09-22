// Background script - handles toolbar button click and injects the search UI

chrome.action.onClicked.addListener(async (tab) => {
  // Check if we can inject into this tab
  if (!canInjectIntoTab(tab)) {
    // Show a notification or handle the error gracefully
    console.log("Cannot inject into this tab:", tab.url);

    // Try to find a regular tab to switch to and inject
    const tabs = await chrome.tabs.query({ currentWindow: true });
    const injectableTab = tabs.find(
      (t) => canInjectIntoTab(t) && t.id !== tab.id
    );

    if (injectableTab) {
      // Switch to an injectable tab and show the search
      await chrome.tabs.update(injectableTab.id, { active: true });
      try {
        await chrome.scripting.executeScript({
          target: { tabId: injectableTab.id },
          files: ["content.js"],
        });
      } catch (error) {
        console.error("Failed to inject script:", error);
      }
    } else {
      // Create a new tab if no injectable tab is found
      const newTab = await chrome.tabs.create({ url: "about:blank" });
      setTimeout(async () => {
        try {
          await chrome.scripting.executeScript({
            target: { tabId: newTab.id },
            files: ["content.js"],
          });
        } catch (error) {
          console.error("Failed to inject script:", error);
        }
      }, 100);
    }
    return;
  }

  try {
    // Inject the content script
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["content.js"],
    });
  } catch (error) {
    console.error("Failed to inject script:", error);
  }
});

function canInjectIntoTab(tab) {
  const url = tab.url.toLowerCase();

  // List of URLs we cannot inject into
  const restrictedUrls = [
    "chrome://",
    "chrome-extension://",
    "moz-extension://",
    "edge://",
    "about:",
    "data:",
    "javascript:",
    "file://",
  ];

  return !restrictedUrls.some((restricted) => url.startsWith(restricted));
}

// Handle messages from injected script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "getAllTabs") {
    chrome.tabs.query({ currentWindow: true }, (tabs) => {
      if (chrome.runtime.lastError) {
        sendResponse({ error: chrome.runtime.lastError.message });
        return;
      }

      const tabData = tabs.map((tab) => ({
        id: tab.id,
        title: tab.title,
        url: tab.url,
        favIconUrl: tab.favIconUrl,
      }));
      sendResponse({ tabs: tabData });
    });
    return true;
  }

  if (request.action === "switchToTab") {
    chrome.tabs.update(request.tabId, { active: true }, (tab) => {
      if (chrome.runtime.lastError) {
        sendResponse({ error: chrome.runtime.lastError.message });
        return;
      }
      sendResponse({ success: true });
    });
    return true;
  }
});
