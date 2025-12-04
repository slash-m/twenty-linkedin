// Options page script for Twenty CRM extension

const DEFAULT_API_URL = 'https://api.twenty.com/rest';

// DOM elements
const form = document.getElementById('settings-form');
const apiUrlInput = document.getElementById('api-url');
const apiKeyInput = document.getElementById('api-key');
const toggleKeyBtn = document.getElementById('toggle-key');
const saveBtn = document.getElementById('save-btn');
const testBtn = document.getElementById('test-btn');
const statusDiv = document.getElementById('status');

// Load saved settings on page load
document.addEventListener('DOMContentLoaded', loadSettings);

// Toggle API key visibility
toggleKeyBtn.addEventListener('click', () => {
  const isPassword = apiKeyInput.type === 'password';
  apiKeyInput.type = isPassword ? 'text' : 'password';
  toggleKeyBtn.querySelector('.eye-icon').textContent = isPassword ? '\u{1F441}\u{FE0F}' : '\u{1F441}';
});

// Save settings
form.addEventListener('submit', async (e) => {
  e.preventDefault();

  const apiUrl = apiUrlInput.value.trim() || DEFAULT_API_URL;
  const apiKey = apiKeyInput.value.trim();

  if (!apiKey) {
    showStatus('Please enter an API key', 'error');
    return;
  }

  saveBtn.disabled = true;
  saveBtn.textContent = 'Saving...';

  try {
    await browser.storage.local.set({
      apiUrl: apiUrl,
      apiKey: apiKey
    });
    showStatus('Settings saved successfully!', 'success');
  } catch (error) {
    showStatus('Failed to save settings: ' + error.message, 'error');
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = 'Save Settings';
  }
});

// Test connection
testBtn.addEventListener('click', async () => {
  const apiUrl = apiUrlInput.value.trim() || DEFAULT_API_URL;
  const apiKey = apiKeyInput.value.trim();

  if (!apiKey) {
    showStatus('Please enter an API key first', 'error');
    return;
  }

  testBtn.disabled = true;
  testBtn.textContent = 'Testing...';
  showStatus('Testing connection...', 'info');

  try {
    const response = await fetch(`${apiUrl}/people?limit=1`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      }
    });

    if (response.ok) {
      showStatus('Connection successful! API key is valid.', 'success');
    } else if (response.status === 401) {
      showStatus('Authentication failed. Please check your API key.', 'error');
    } else {
      const errorData = await response.json().catch(() => ({}));
      showStatus(`Connection failed: ${errorData.message || response.statusText}`, 'error');
    }
  } catch (error) {
    showStatus('Connection failed: ' + error.message, 'error');
  } finally {
    testBtn.disabled = false;
    testBtn.textContent = 'Test Connection';
  }
});

// Load settings from storage
async function loadSettings() {
  try {
    const settings = await browser.storage.local.get(['apiUrl', 'apiKey']);
    apiUrlInput.value = settings.apiUrl || DEFAULT_API_URL;
    apiKeyInput.value = settings.apiKey || '';
  } catch (error) {
    console.error('Failed to load settings:', error);
  }
}

// Show status message
function showStatus(message, type) {
  statusDiv.textContent = message;
  statusDiv.className = `status ${type}`;

  if (type === 'success') {
    setTimeout(() => {
      statusDiv.className = 'status hidden';
    }, 3000);
  }
}
