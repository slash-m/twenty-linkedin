# LinkedIn Lead Capture for Twenty CRM

A community-built Firefox extension that captures lead information from LinkedIn profiles and adds them to [Twenty CRM](https://twenty.com).

> **Note**: This is an unofficial extension and is not affiliated with or endorsed by Twenty.

## Features

- **One-click capture**: Extract profile data from any LinkedIn profile page
- **Auto-extraction**: Automatically captures name, job title, company, location, and profile photo
- **Editable form**: Review and edit information before saving
- **Visual indicator**: Shows a "+" badge when on a LinkedIn profile page
- **Secure**: API key stored locally, never transmitted except to your Twenty instance

## Installation

### From Firefox Add-ons (Recommended)

*Coming soon*

### Manual Installation (Development)

1. Clone this repository:
   ```bash
   git clone https://github.com/martinschulze/twenty-linkedin.git
   cd twenty-linkedin
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Load the extension in Firefox:
   - Open Firefox and navigate to `about:debugging`
   - Click "This Firefox" in the left sidebar
   - Click "Load Temporary Add-on..."
   - Select the `manifest.json` file

## Configuration

1. Click the extension icon in your toolbar
2. Click the gear icon (Settings) or go to the extension preferences
3. Enter your Twenty CRM API URL (default: `https://api.twenty.com/rest`)
4. Enter your API key:
   - In Twenty, go to **Settings** → **Developers** → **API Keys**
   - Create a new API key and copy it
5. Click "Test Connection" to verify your settings
6. Click "Save Settings"

## Usage

1. Navigate to any LinkedIn profile page (e.g., `linkedin.com/in/username`)
2. Click the Twenty CRM extension icon in your toolbar
3. The extension will automatically extract:
   - First and last name
   - Job title / headline
   - Current company
   - Location (city)
   - Profile photo
4. Review and edit the information as needed
5. Click "Add to Twenty CRM" to save the lead

## Development

### Prerequisites

- Node.js 18+
- npm

### Setup

```bash
# Install dependencies
npm install

# Run ESLint
npm run lint

# Fix ESLint issues automatically
npm run lint:fix

# Validate manifest.json
npm run validate:manifest

# Run web-ext linter
npm run lint:extension

# Build extension package
npm run build

# Run extension in Firefox (development mode)
npm run start
```

### Project Structure

```
├── manifest.json          # Extension manifest
├── package.json           # Node.js dependencies and scripts
├── background/
│   └── background.js      # Background script (badge updates)
├── content/
│   └── content.js         # Content script (LinkedIn data extraction)
├── popup/
│   ├── popup.html         # Popup UI
│   ├── popup.css          # Popup styles
│   └── popup.js           # Popup logic
├── options/
│   ├── options.html       # Settings page
│   ├── options.css        # Settings styles
│   └── options.js         # Settings logic
├── icons/
│   ├── icon-48.png        # 48x48 icon
│   └── icon-96.png        # 96x96 icon
└── scripts/
    └── validate-manifest.js  # Manifest validation script
```

### API Integration

The extension uses the Twenty REST API to create person records:

```
POST /people
```

Fields captured:
- `name.firstName` / `name.lastName`
- `jobTitle`
- `city`
- `emails.primaryEmail` (if available)
- `linkedinLink.primaryLinkUrl`

See the [Twenty API documentation](https://twenty.com/developers/rest-api) for more details.

## Privacy

- Your API key is stored locally in your browser and is only sent to your configured Twenty CRM instance
- LinkedIn profile data is extracted locally in your browser
- No data is sent to any third-party servers
- Profile photos are converted to data URLs locally to display in the popup

## Contributing

Contributions are welcome! Please open an issue or submit a pull request.

## License

This project is licensed under the AGPL-3.0 License - see the [LICENSE](LICENSE) file for details.

## Related

- [Twenty CRM](https://github.com/twentyhq/twenty) - The open-source CRM
- [Twenty Documentation](https://twenty.com/developers)
