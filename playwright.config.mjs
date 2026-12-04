import {defineConfig} from '@playwright/test';
export default defineConfig({
  testDir:'tests', testMatch:'**/*.spec.{mjs,js,ts}',workers:2,
  use:{baseURL:'http://127.0.0.1:8721', channel:process.env.PLAYWRIGHT_CHANNEL || undefined, trace:'retain-on-failure'},
  webServer:{command:'node tests/serve-browser.mjs',url:'http://127.0.0.1:8721',reuseExistingServer:false},
});
