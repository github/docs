import { initTheme } from '../../shared/theme';
import { createStaffApp } from './app';
import { SupabaseStaffApi } from './supabase-api';

declare const __SUPABASE_URL__: string, __SUPABASE_ANON_KEY__: string;   // public values injected at build time (RLS protects the data)
createStaffApp(document.getElementById('app')!, new SupabaseStaffApi({ supabaseUrl: __SUPABASE_URL__, anonKey: __SUPABASE_ANON_KEY__ })).start();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
initTheme();
