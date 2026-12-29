import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const projectRoot = dirname(fileURLToPath(import.meta.url));
const htmlPages = [
    'index.html',
    'login.html',
    'jkr-login.html',
    'jkr.html',
    'staff-login.html',
    'staff.html',
    'dashboard.html',
    'map.html',
    'verification.html',
    'dispatch.html',
    'alerts.html',
    'broadcast.html',
    'pps.html',
    'analytics.html',
    'audit.html',
    'users.html',
    'firestore-test.html'
];

export default defineConfig({
    input: Object.fromEntries(
        htmlPages.map(page => [
            page.replace(/\.html$/, ''),
            resolve(projectRoot, page)
        ])
    )
});
