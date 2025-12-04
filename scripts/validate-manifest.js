#!/usr/bin/env node

/**
 * Validates the manifest.json file for Firefox extension requirements
 */

const fs = require('fs');
const path = require('path');

const MANIFEST_PATH = path.join(__dirname, '..', 'manifest.json');

const REQUIRED_FIELDS = [
  'manifest_version',
  'name',
  'version',
  'description'
];

// Used for future validation enhancements
// const REQUIRED_GECKO_FIELDS = [
//   'browser_specific_settings.gecko.id'
// ];

function validateManifest() {
  console.log('Validating manifest.json...\n');

  // Check if manifest exists
  if (!fs.existsSync(MANIFEST_PATH)) {
    console.error('ERROR: manifest.json not found');
    process.exit(1);
  }

  // Parse manifest
  let manifest;
  try {
    const content = fs.readFileSync(MANIFEST_PATH, 'utf8');
    manifest = JSON.parse(content);
  } catch (error) {
    console.error('ERROR: Failed to parse manifest.json:', error.message);
    process.exit(1);
  }

  let errors = [];
  let warnings = [];

  // Check required fields
  for (const field of REQUIRED_FIELDS) {
    if (!manifest[field]) {
      errors.push(`Missing required field: ${field}`);
    }
  }

  // Check manifest version
  if (manifest.manifest_version && manifest.manifest_version !== 2) {
    warnings.push(`manifest_version is ${manifest.manifest_version}, Firefox supports v2 best`);
  }

  // Check version format
  if (manifest.version && !/^\d+\.\d+\.\d+$/.test(manifest.version)) {
    warnings.push(`Version "${manifest.version}" should follow semver (x.y.z)`);
  }

  // Check Firefox-specific settings
  const geckoSettings = manifest.browser_specific_settings?.gecko;
  if (!geckoSettings) {
    errors.push('Missing browser_specific_settings.gecko for Firefox');
  } else {
    if (!geckoSettings.id) {
      errors.push('Missing browser_specific_settings.gecko.id');
    } else if (!geckoSettings.id.includes('@')) {
      errors.push('gecko.id should be in email format (e.g., addon@example.com)');
    }
  }

  // Check permissions
  if (manifest.permissions) {
    const dangerousPermissions = ['<all_urls>', 'nativeMessaging', 'proxy'];
    for (const perm of manifest.permissions) {
      if (dangerousPermissions.includes(perm)) {
        warnings.push(`Permission "${perm}" requires additional review`);
      }
    }
  }

  // Check icons
  if (!manifest.icons) {
    warnings.push('No icons defined');
  } else {
    const requiredSizes = ['48', '96'];
    for (const size of requiredSizes) {
      if (!manifest.icons[size]) {
        warnings.push(`Missing recommended icon size: ${size}x${size}`);
      }
    }
  }

  // Check content scripts
  if (manifest.content_scripts) {
    for (const cs of manifest.content_scripts) {
      if (!cs.matches || cs.matches.length === 0) {
        errors.push('Content script missing matches pattern');
      }
    }
  }

  // Print results
  if (warnings.length > 0) {
    console.log('Warnings:');
    warnings.forEach(w => console.log(`  ⚠️  ${w}`));
    console.log('');
  }

  if (errors.length > 0) {
    console.log('Errors:');
    errors.forEach(e => console.log(`  ❌ ${e}`));
    console.log('');
    console.log('Validation FAILED');
    process.exit(1);
  }

  console.log('✅ Manifest validation passed');
  process.exit(0);
}

validateManifest();
