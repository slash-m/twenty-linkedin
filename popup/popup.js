// Popup script for Twenty CRM extension

// DOM elements
const notLinkedInDiv = document.getElementById('not-linkedin');
const noApiKeyDiv = document.getElementById('no-api-key');
const profileForm = document.getElementById('profile-form');
const statusDiv = document.getElementById('status');

const avatarContainer = document.getElementById('avatar-container');
const firstNameInput = document.getElementById('first-name');
const lastNameInput = document.getElementById('last-name');
const jobTitleInput = document.getElementById('job-title');
const companyInput = document.getElementById('company');
const cityInput = document.getElementById('city');
const emailInput = document.getElementById('email');
const linkedinUrlInput = document.getElementById('linkedin-url');
const saveBtn = document.getElementById('save-btn');
const settingsBtn = document.getElementById('settings-btn');
const configureBtn = document.getElementById('configure-btn');

// Track current profile data for potential future use
let currentProfileData = null; // eslint-disable-line no-unused-vars

// Initialize popup
document.addEventListener('DOMContentLoaded', initialize);

// Event listeners
settingsBtn.addEventListener('click', openSettings);
configureBtn?.addEventListener('click', openSettings);
profileForm.addEventListener('submit', handleSubmit);

async function initialize() {
  // Check if API key is configured
  const settings = await browser.storage.local.get(['apiKey', 'apiUrl']);

  if (!settings.apiKey) {
    showNoApiKey();
    return;
  }

  // Check if we're on a LinkedIn profile page
  const tabs = await browser.tabs.query({ active: true, currentWindow: true });
  const currentTab = tabs[0];

  if (!currentTab || !currentTab.url || !isLinkedInProfilePage(currentTab.url)) {
    showNotLinkedIn();
    return;
  }

  // Extract profile data from the page
  await extractAndDisplayProfile(currentTab);
}

function isLinkedInProfilePage(url) {
  return url.match(/^https?:\/\/(www\.)?linkedin\.com\/in\//);
}

function showNotLinkedIn() {
  notLinkedInDiv.classList.remove('hidden');
  noApiKeyDiv.classList.add('hidden');
  profileForm.classList.add('hidden');
}

function showNoApiKey() {
  notLinkedInDiv.classList.add('hidden');
  noApiKeyDiv.classList.remove('hidden');
  profileForm.classList.add('hidden');
}

function showProfileForm() {
  notLinkedInDiv.classList.add('hidden');
  noApiKeyDiv.classList.add('hidden');
  profileForm.classList.remove('hidden');
}

async function extractAndDisplayProfile(tab) {
  try {
    // Send message to content script to extract profile data
    const response = await browser.tabs.sendMessage(tab.id, { action: 'extractProfile' });
    currentProfileData = response;

    // Populate form with extracted data
    populateForm(response);
    showProfileForm();
  } catch (error) {
    console.error('Failed to extract profile:', error);
    // Content script might not be loaded, try injecting it
    try {
      await browser.tabs.executeScript(tab.id, { file: '/content/content.js' });
      const response = await browser.tabs.sendMessage(tab.id, { action: 'extractProfile' });
      currentProfileData = response;
      populateForm(response);
      showProfileForm();
    } catch (injectError) {
      console.error('Failed to inject content script:', injectError);
      showStatus('Failed to extract profile data. Please refresh the LinkedIn page.', 'error');
    }
  }
}

function populateForm(data) {
  firstNameInput.value = data.firstName || '';
  lastNameInput.value = data.lastName || '';
  jobTitleInput.value = data.jobTitle || '';
  companyInput.value = data.company || '';
  cityInput.value = data.city || '';
  emailInput.value = data.email || '';
  linkedinUrlInput.value = data.linkedinUrl || '';

  // Set avatar safely (avoid innerHTML for security)
  // Prefer data URL (works in popup), fall back to regular URL
  const avatarSrc = data.avatarDataUrl || data.avatarUrl;
  avatarContainer.textContent = '';

  if (avatarSrc) {
    const img = document.createElement('img');
    img.src = avatarSrc;
    img.alt = 'Profile photo';
    img.onerror = () => {
      // Show initials on error
      avatarContainer.textContent = '';
      const initials = getInitials(data.firstName, data.lastName);
      const span = document.createElement('span');
      span.className = 'avatar-placeholder';
      span.textContent = initials || '?';
      avatarContainer.appendChild(span);
    };
    avatarContainer.appendChild(img);
  } else {
    const initials = getInitials(data.firstName, data.lastName);
    const span = document.createElement('span');
    span.className = 'avatar-placeholder';
    span.textContent = initials || '?';
    avatarContainer.appendChild(span);
  }
}

function getInitials(firstName, lastName) {
  const first = firstName ? firstName.charAt(0).toUpperCase() : '';
  const last = lastName ? lastName.charAt(0).toUpperCase() : '';
  return first + last;
}

async function handleSubmit(e) {
  e.preventDefault();

  const firstName = firstNameInput.value.trim();

  if (!firstName) {
    showStatus('First name is required', 'error');
    return;
  }

  saveBtn.disabled = true;
  saveBtn.textContent = 'Adding...';
  hideStatus();

  try {
    const settings = await browser.storage.local.get(['apiKey', 'apiUrl']);
    const apiUrl = settings.apiUrl || 'https://api.twenty.com/rest';

    const personData = buildPersonData();

    const response = await fetch(`${apiUrl}/people`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${settings.apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(personData)
    });

    if (response.ok) {
      await response.json();
      showStatus('Lead added to Twenty CRM!', 'success');
      saveBtn.textContent = 'Added!';

      // Reset button after delay
      setTimeout(() => {
        saveBtn.textContent = 'Add to Twenty CRM';
        saveBtn.disabled = false;
      }, 2000);
    } else {
      const errorData = await response.json().catch(() => ({}));
      const errorMessage = errorData.error?.message || errorData.message || response.statusText;
      showStatus(`Failed: ${errorMessage}`, 'error');
      saveBtn.textContent = 'Add to Twenty CRM';
      saveBtn.disabled = false;
    }
  } catch (error) {
    showStatus(`Error: ${error.message}`, 'error');
    saveBtn.textContent = 'Add to Twenty CRM';
    saveBtn.disabled = false;
  }
}

function buildPersonData() {
  const data = {
    name: {
      firstName: firstNameInput.value.trim(),
      lastName: lastNameInput.value.trim()
    },
    linkedinLink: {
      primaryLinkLabel: '',
      primaryLinkUrl: linkedinUrlInput.value.trim(),
      secondaryLinks: []
    }
  };

  // Add optional fields only if they have values
  const jobTitle = jobTitleInput.value.trim();
  if (jobTitle) {
    data.jobTitle = jobTitle;
  }

  const city = cityInput.value.trim();
  if (city) {
    data.city = city;
  }

  const email = emailInput.value.trim();
  if (email) {
    data.emails = {
      primaryEmail: email,
      additionalEmails: []
    };
  }

  return data;
}

function openSettings() {
  browser.runtime.openOptionsPage();
}

function showStatus(message, type) {
  statusDiv.textContent = message;
  statusDiv.className = `status ${type}`;
}

function hideStatus() {
  statusDiv.className = 'status hidden';
}
