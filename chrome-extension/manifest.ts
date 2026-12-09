import { readFileSync } from 'node:fs';

const packageJson = JSON.parse(readFileSync('./package.json', 'utf8'));

/**
 * @prop default_locale
 * if you want to support multiple languages, you can use the following reference
 * https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/Internationalization
 *
 * @prop browser_specific_settings
 * Must be unique to your extension to upload to addons.mozilla.org
 * (you can delete if you only want a chrome extension)
 *
 * @prop permissions
 * Firefox doesn't support sidePanel (It will be deleted in manifest parser)
 *
 * @prop content_scripts
 * css: ['content.css'], // public folder
 */
const manifest = {
  manifest_version: 3,
  default_locale: 'en',
  name: 'MCP SuperAssistant',
  browser_specific_settings: {
    gecko: {
      id: 'admin@mcpsuperassistant.ai', // must match the published AMO listing
      // Firefox 140+ built-in consent; telemetry.ts honours it.
      data_collection_permissions: { required: ['none'], optional: ['technicalAndInteraction'] },
    },
  },
  version: packageJson.version,
  description: 'MCP SuperAssistant',
  host_permissions: [
    '*://*.gemini.google.com/*',
    '*://*.aistudio.google.com/*',
  ],

  permissions: ['storage', 'clipboardWrite', 'tabs', 'scripting', 'activeTab', 'alarms'],
  optional_host_permissions: ['<all_urls>'],
  options_page: 'options/index.html',
  commands: {
    'capture-page': {
      suggested_key: {
        default: 'Alt+Shift+A',
        mac: 'Alt+Shift+A',
      },
      description: 'Send current page to your AI',
    },
  },
  background: {
    service_worker: 'background.js',
    type: 'module',
  },
  // action: {
  //   default_popup: 'popup/index.html',
  //   default_icon: 'icon-34.png',
  // },
  // chrome_url_overrides: {
  //   newtab: 'new-tab/index.html',
  // },
  icons: {
    128: 'icon-128.png',
    34: 'icon-34.png',
    16: 'icon-16.png',
  },
  content_scripts: [
    {
      matches: ['*://*.gemini.google.com/*'],
      js: ['content/index.iife.js'],
      run_at: 'document_idle',
    },
    {
      matches: ['*://*.aistudio.google.com/*'],
      js: ['content/index.iife.js'],
      run_at: 'document_idle',
    },
  ],
  // devtools_page: 'devtools/index.html',
  web_accessible_resources: [
    {
      resources: ['*.js', '*.css', 'content/*.css', '*.svg', 'icon-128.png', 'icon-34.png', 'icon-16.png'],
      matches: ['*://*.gemini.google.com/*', '*://*.aistudio.google.com/*'],
    },
  ],
  // side_panel: {
  //   default_path: 'side-panel/index.html',
  // },
} satisfies chrome.runtime.ManifestV3;

export default manifest;
