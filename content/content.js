// Content script for extracting LinkedIn profile data

(function () {
  "use strict";

  // Listen for messages from popup or background script
  browser.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message.action === "extractProfile") {
      extractProfileDataAsync().then((profileData) => {
        sendResponse(profileData);
      });
      return true;
    }
    if (message.action === "extractCompany") {
      extractCompanyDataAsync().then((companyData) => {
        sendResponse(companyData);
      });
      return true;
    }
    return false;
  });

  // Async wrapper to extract profile data and convert avatar
  async function extractProfileDataAsync() {
    const data = extractProfileData();

    // Try to convert avatar URL to data URL for popup display
    if (data.avatarUrl && data.avatarImgElement) {
      const dataUrl = await imageToDataUrl(data.avatarImgElement);
      if (dataUrl && dataUrl.startsWith("data:")) {
        data.avatarDataUrl = dataUrl;
      }
      delete data.avatarImgElement; // Don't send DOM element
    }

    return data;
  }

  // Extract profile data from LinkedIn profile page
  function extractProfileData() {
    const data = {
      linkedinUrl: window.location.href.split("?")[0],
      firstName: "",
      lastName: "",
      jobTitle: "",
      city: "",
      company: "",
      email: "",
      avatarUrl: "",
    };

    try {
      // Extract profile photo - find the LARGEST profile-displayphoto image
      const profilePhotos = document.querySelectorAll(
        'img[src*="profile-displayphoto"]',
      );
      let largestPhoto = null;
      let largestSize = 0;

      for (const img of profilePhotos) {
        if (img.src && !img.src.includes("ghost")) {
          const size = Math.max(
            img.width,
            img.height,
            img.naturalWidth || 0,
            img.naturalHeight || 0,
          );
          if (size > largestSize) {
            largestSize = size;
            largestPhoto = img;
          }
        }
      }

      if (largestPhoto && largestSize >= 100) {
        let fullSrc = largestPhoto.src;

        const dataSrc =
          largestPhoto.getAttribute("data-delayed-url") ||
          largestPhoto.getAttribute("data-src") ||
          largestPhoto.getAttribute("data-ghost-url");

        if (dataSrc && dataSrc.includes("?") && !fullSrc.includes("?")) {
          fullSrc = dataSrc;
        }

        data.avatarUrl = fullSrc;
        data.avatarImgElement = largestPhoto;
      }

      // Fallback: try specific selectors if no large photo found
      if (!data.avatarUrl) {
        const avatarSelectors = [
          ".pv-top-card-profile-picture__image",
          'button[aria-label*="profile picture"] img',
          'button[aria-label*="Photo of"] img',
          ".pv-top-card__photo-wrapper img",
          "img.presence-entity__image",
        ];

        for (const selector of avatarSelectors) {
          const avatarElement = document.querySelector(selector);
          if (
            avatarElement &&
            avatarElement.src &&
            avatarElement.src.startsWith("http")
          ) {
            if (
              !avatarElement.src.includes("ghost") &&
              !avatarElement.src.includes("placeholder")
            ) {
              data.avatarUrl = avatarElement.src;
              break;
            }
          }
        }
      }

      // Find the top card section containing the profile photo
      let topCardSection = null;
      if (largestPhoto) {
        topCardSection = largestPhoto.closest("section");
      }
      if (!topCardSection) {
        topCardSection = document.querySelector(
          ".pv-top-card, section.pv-top-card, .ph5",
        );
      }

      if (topCardSection) {
        extractFromTopCard(topCardSection, data);
      } else {
        extractWithLegacySelectors(data);
      }

      // Fallback for name: use document title
      if (!data.firstName && !data.lastName) {
        const titleMatch = document.title.match(/^(.+?)\s*\|\s*LinkedIn/);
        if (titleMatch) {
          const nameParts = parseFullName(titleMatch[1].trim());
          data.firstName = nameParts.firstName;
          data.lastName = nameParts.lastName;
        }
      }

      // Fallback: Try to extract company from headline
      if (!data.company && data.jobTitle) {
        const headline = data.jobTitle;
        if (headline.includes(" at ")) {
          data.company = headline.split(" at ").pop().trim();
        } else if (headline.includes(" @ ")) {
          data.company = headline.split(" @ ").pop().trim();
        }
      }

      // Try to find email (usually only visible in contact info modal)
      const contactSection = document.querySelector(".pv-contact-info");
      if (contactSection) {
        const emailLink = contactSection.querySelector('a[href^="mailto:"]');
        if (emailLink) {
          data.email = emailLink.href.replace("mailto:", "");
        }
      }
    } catch (error) {
      console.error("Twenty CRM: Error extracting profile data:", error);
    }

    return data;
  }

  // Parse full name into first and last name
  function parseFullName(fullName) {
    let cleaned = fullName
      .trim()
      .replace(/\s+/g, " ")
      .replace(/,.*$/, "")
      .replace(/\(.*\)/, "")
      .trim();

    const parts = cleaned.split(" ").filter((p) => p.length > 0);

    if (parts.length === 0) {
      return { firstName: "", lastName: "" };
    }

    if (parts.length === 1) {
      return { firstName: parts[0], lastName: "" };
    }

    const firstName = parts[0];
    const lastName = parts.slice(1).join(" ");

    return { firstName, lastName };
  }

  // Convert image URL to data URL (for cross-origin popup display)
  async function imageToDataUrl(imgElement) {
    return new Promise((resolve) => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = imgElement.naturalWidth || imgElement.width;
        canvas.height = imgElement.naturalHeight || imgElement.height;

        const ctx = canvas.getContext("2d");
        ctx.drawImage(imgElement, 0, 0);

        const dataUrl = canvas.toDataURL("image/png");
        resolve(dataUrl);
      } catch (error) {
        resolve(null);
      }
    });
  }

  // Extract data from the top card section using <p> and <h2> text content
  function extractFromTopCard(section, data) {
    const textEls = [];
    section.querySelectorAll("p, h1, h2").forEach((el) => {
      const directText = Array.from(el.childNodes)
        .filter((n) => n.nodeType === 3)
        .map((n) => n.textContent.trim())
        .join("");
      if (directText && directText.length > 0) {
        textEls.push({ tag: el.tagName, text: directText });
      }
    });

    for (const item of textEls) {
      const text = item.text;

      // Name: first h1 or h2
      if (
        (item.tag === "H1" || item.tag === "H2") &&
        !data.firstName &&
        !data.lastName
      ) {
        const nameParts = parseFullName(text);
        if (nameParts.firstName) {
          data.firstName = nameParts.firstName;
          data.lastName = nameParts.lastName;
        }
        continue;
      }

      // Skip connection degree, followers, profile enhanced
      if (
        text.startsWith("·") ||
        text.includes("followers") ||
        text.includes("Profile enhanced")
      ) {
        continue;
      }

      // Headline: first substantial text (before location/company checks)
      if (!data.jobTitle && text.length > 5) {
        data.jobTitle = text;
        continue;
      }

      // Company: contains "·" (e.g. "Gates Foundation · Harvard University")
      if (!data.company && text.includes("·")) {
        data.company = text.split("·")[0].trim();
        continue;
      }

      // Location: matches "City, State" or "City, State, Country"
      if (
        !data.city &&
        text.match(/^[A-Z][\w\s.]+,\s[A-Z]/) &&
        text.length < 80
      ) {
        data.city = text.split(",")[0].trim();
      }
    }
  }

  // Legacy CSS-based selectors (pre-2025 LinkedIn DOM)
  function extractWithLegacySelectors(data) {
    const nameSelectors = [
      "h1.text-heading-xlarge",
      'h1[class*="text-heading"]',
      ".pv-text-details__left-panel h1",
      ".ph5 h1",
      "section.pv-top-card h1",
      '[data-anonymize="person-name"]',
      ".pv-top-card--list li:first-child",
      "main section:first-of-type h1",
    ];

    for (const selector of nameSelectors) {
      const nameElement = document.querySelector(selector);
      if (nameElement && nameElement.textContent.trim()) {
        const fullName = nameElement.textContent.trim();
        const nameParts = parseFullName(fullName);
        data.firstName = nameParts.firstName;
        data.lastName = nameParts.lastName;
        break;
      }
    }

    const headlineSelectors = [
      ".text-body-medium.break-words",
      ".pv-text-details__left-panel .text-body-medium",
      '[data-anonymize="headline"]',
      ".ph5 .text-body-medium",
      ".pv-top-card--list-bullet li",
      "h1.text-heading-xlarge + div",
      "section.pv-top-card div.text-body-medium",
    ];

    for (const selector of headlineSelectors) {
      const headlineElement = document.querySelector(selector);
      if (headlineElement && headlineElement.textContent.trim()) {
        data.jobTitle = headlineElement.textContent.trim();
        break;
      }
    }

    const locationSelectors = [
      ".text-body-small.inline.t-black--light.break-words",
      ".pv-text-details__left-panel .text-body-small.t-black--light",
      '[data-anonymize="location"]',
      ".ph5 .text-body-small.t-black--light",
      "span.text-body-small.inline.t-black--light",
      ".pv-top-card--list-bullet .t-black--light",
    ];

    for (const selector of locationSelectors) {
      const locationElement = document.querySelector(selector);
      if (locationElement && locationElement.textContent.trim()) {
        const locationText = locationElement.textContent.trim();
        data.city = locationText.split(",")[0].trim();
        break;
      }
    }

    const companySelectors = [
      'button[aria-label*="Current company"]',
      ".pv-text-details__right-panel .text-body-small",
      '[data-anonymize="company-name"]',
      ".pv-top-card--experience-list-item",
      '.pv-text-details__right-panel a[href*="/company/"]',
      'a[data-field="experience_company_logo"]',
    ];

    for (const selector of companySelectors) {
      const companyElement = document.querySelector(selector);
      if (companyElement && companyElement.textContent.trim()) {
        data.company = companyElement.textContent.trim();
        break;
      }
    }
  }

  // Async wrapper to extract company data and convert logo
  async function extractCompanyDataAsync() {
    const data = extractCompanyData();

    if (data.logoUrl && data.logoImgElement) {
      const dataUrl = await imageToDataUrl(data.logoImgElement);
      if (dataUrl && dataUrl.startsWith("data:")) {
        data.logoDataUrl = dataUrl;
      }
      delete data.logoImgElement;
    }

    return data;
  }

  // Extract company data from LinkedIn company page
  function extractCompanyData() {
    const data = {
      linkedinUrl: window.location.href.split("?")[0],
      name: "",
      industry: "",
      city: "",
      state: "",
      employees: "",
      logoUrl: "",
    };

    try {
      // Extract company name
      const nameSelectors = [
        "h1.org-top-card-summary__title",
        ".org-top-card h1",
        "main h1",
      ];

      for (const selector of nameSelectors) {
        const nameElement = document.querySelector(selector);
        if (nameElement && nameElement.textContent.trim()) {
          data.name = nameElement.textContent.trim();
          break;
        }
      }

      // Extract metadata items (industry, location, followers, employees)
      const metaItems = document.querySelectorAll(
        ".org-top-card-summary-info-list__info-item",
      );

      for (const item of metaItems) {
        const text = item.textContent.trim();

        if (text.includes("employees")) {
          data.employees = text.replace(/employees/, "").trim();
        } else if (text.includes("followers")) {
          // Skip followers count
          continue;
        } else if (text.includes(",")) {
          // Location like "Florham Park, New Jersey"
          const parts = text.split(",").map((p) => p.trim());
          data.city = parts[0] || "";
          data.state = parts.slice(1).join(", ").trim();
        } else if (!data.industry) {
          // First non-location, non-count item is industry
          data.industry = text;
        }
      }

      // Extract company logo
      const logoSelectors = [
        "img.org-top-card-primary-content__logo",
        '.org-top-card img[alt*="logo"]',
        'main img[alt*="logo"]',
      ];

      for (const selector of logoSelectors) {
        const logoElement = document.querySelector(selector);
        if (logoElement && logoElement.src) {
          data.logoUrl = logoElement.src;
          data.logoImgElement = logoElement;
          break;
        }
      }
    } catch (error) {
      console.error("Twenty CRM: Error extracting company data:", error);
    }

    return data;
  }
})();
