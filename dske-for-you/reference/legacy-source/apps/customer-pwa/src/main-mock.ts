import { initTheme } from '../../shared/theme';
import { initI18n } from '../../shared/i18n';
import { EN_DICT } from './i18n-en';
// Test entry: same UI, in-memory backend, controllable from Playwright through window.__mock.
import { createApp } from './app';
import { MockApi } from './mock-api';

const api = new MockApi();
const app = createApp(document.getElementById('app')!, api);
(window as any).__mock = api;
(window as any).__reopen = () => app.start();   // simulates opening the app again (e.g. after clicking the email link)
app.start();
initTheme();
initI18n(EN_DICT);
