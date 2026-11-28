import { initTheme } from '../../shared/theme';
import { initI18n } from '../../shared/i18n';
import { EN_DICT } from './i18n-en';
import { createApp } from './app';
import { SupabaseApi } from './supabase-api';

// Injected at build time (esbuild --define) from the environment; the anon key is public by design (RLS protects data).
declare const __SUPABASE_URL__: string, __SUPABASE_ANON_KEY__: string;

const root = document.getElementById('app')!;
createApp(root, new SupabaseApi({ supabaseUrl: __SUPABASE_URL__, anonKey: __SUPABASE_ANON_KEY__ })).start();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => { /* offline shell is optional */ });
initTheme();
initI18n(EN_DICT);
