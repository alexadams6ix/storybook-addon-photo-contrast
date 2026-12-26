export default {
  framework: '@storybook/html-vite',
  stories: ['../stories/*.stories.js'],
  staticDirs: ['../static'],
  addons: ['storybook-addon-photo-contrast'],
  core: { disableTelemetry: true, disableWhatsNewNotifications: true },
};
