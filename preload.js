'use strict';
const { contextBridge, ipcRenderer } = require('electron');

const call = (channel) => (...args) => ipcRenderer.invoke(channel, ...args);

contextBridge.exposeInMainWorld('wm', {
  getSettings: call('settings:get'),
  setSettings: call('settings:set'),
  pickDir: call('settings:pickDir'),
  listSites: call('sites:list'),
  openFolder: call('sites:openFolder'),
  openBrowser: call('sites:openBrowser'),
  trashSite: call('sites:trash'),
  pages: call('site:pages'),
  images: call('site:images'),
  readPage: call('site:read'),
  savePage: call('site:save'),
  addImage: call('site:addImage'),
  siteConfig: call('site:config'),
  setSiteConfig: call('site:setConfig'),
  exportAstro: call('site:exportAstro'),
  research: call('site:research'),
  openReport: call('site:report'),
  aiModels: call('ai:models'),
  aiTest: call('ai:test'),
  logoVariants: call('logo:variants'),
  generate: call('generate:start'),
  cancelGenerate: call('generate:cancel'),
  appVersion: call('app:version'),
  checkUpdate: call('update:check'),
  downloadUpdate: call('update:download'),
  installUpdate: call('update:install'),
  openReleases: call('update:openReleases'),
  onUpdateAvailable: (fn) => ipcRenderer.on('update:available', (_e, version) => fn(version)),
  onUpdateProgress: (fn) => ipcRenderer.on('update:progress', (_e, pct) => fn(pct)),
  onLog: (fn) => ipcRenderer.on('generate:log', (_e, text) => fn(text)),
  onSitesChanged: (fn) => ipcRenderer.on('sites:changed', () => fn()),
});
