const { defineConfig } = require("@playwright/test");

module.exports = defineConfig({
  testDir: "./tests",
  testMatch: "t05.spec.js",
  timeout: 15000,
  retries: 0,
  workers: 1,
  fullyParallel: false,
  reporter: "list",

  expect: {
    timeout: 2000
  },

  use: {
    browserName: "chromium",
    headless: true,
    viewport: {
      width: 1366,
      height: 768
    },
    screenshot: "off",
    video: "off",
    trace: "off"
  }
});
