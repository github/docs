import { initTheme } from '../../shared/theme';
import { createStaffApp } from './app';
import { MockStaffApi } from './mock-api';

const api = new MockStaffApi();
const app = createStaffApp(document.getElementById('app')!, api);
(window as any).__mock = api;
(window as any).__reopen = () => app.start();
app.start();
initTheme();
