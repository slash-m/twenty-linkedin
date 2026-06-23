// Background script for Twenty CRM extension

// Listen for installation
browser.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    // Open options page on first install
    browser.runtime.openOptionsPage();
  }
});

// Handle messages from popup or content scripts
browser.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.action === 'createPerson') {
    handleCreatePerson(message.data)
      .then(result => sendResponse({ success: true, data: result }))
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true; // Keep channel open for async response
  }
});

// Create person in Twenty CRM
async function handleCreatePerson(personData) {
  const settings = await browser.storage.local.get(['apiKey', 'apiUrl']);

  if (!settings.apiKey) {
    throw new Error('API key not configured');
  }

  const apiUrl = settings.apiUrl || 'https://api.twenty.com/rest';

  const response = await fetch(`${apiUrl}/people`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${settings.apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(personData)
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error?.message || errorData.message || response.statusText);
  }

  return response.json();
}

// Update badge when on LinkedIn profile or company page
browser.tabs.onUpdated.addListener((tabId, changeInfo, tab) => { // eslint-disable-line no-unused-vars
  if (changeInfo.status === 'complete' && tab.url) {
    if (tab.url.match(/^https?:\/\/(www\.)?linkedin\.com\/(in|company)\//)) {
      browser.browserAction.setBadgeText({ text: '+', tabId: tabId });
      browser.browserAction.setBadgeBackgroundColor({ color: '#4f46e5', tabId: tabId });
    } else {
      browser.browserAction.setBadgeText({ text: '', tabId: tabId });
    }
  }
});

// Also check when tab is activated
browser.tabs.onActivated.addListener(async (activeInfo) => {
  try {
    const tab = await browser.tabs.get(activeInfo.tabId);
    if (tab.url && tab.url.match(/^https?:\/\/(www\.)?linkedin\.com\/(in|company)\//)) {
      browser.browserAction.setBadgeText({ text: '+', tabId: activeInfo.tabId });
      browser.browserAction.setBadgeBackgroundColor({ color: '#4f46e5', tabId: activeInfo.tabId });
    } else {
      browser.browserAction.setBadgeText({ text: '', tabId: activeInfo.tabId });
    }
  } catch (error) {
    // Tab might not exist anymore
  }
});
