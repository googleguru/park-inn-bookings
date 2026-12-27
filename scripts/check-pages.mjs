import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync('dist/index.html', 'utf8');
const meta = html.match(/<meta [^>]*http-equiv="Content-Security-Policy"[^>]*>/i)?.[0];
assert.ok(meta && html.indexOf(meta) < html.indexOf('<script'), 'CSP must precede scripts');
const policy = meta.match(/content="([^"]+)"/)?.[1].replaceAll('&#39;', "'");
const directives = policy?.split(';').map(rule => rule.trim());
for (const rule of [
  "default-src 'self'", "script-src 'self'", "script-src-attr 'none'",
  "connect-src 'self' https://script.google.com https://script.googleusercontent.com",
  "object-src 'none'", "base-uri 'none'", "form-action 'none'",
  "img-src 'self' data: blob:", "frame-src https://www.google.com",
]) assert.ok(directives?.includes(rule), 'Missing policy directive ' + rule);
assert.match(html, /<meta name="referrer" content="no-referrer"/);
assert.match(html, /src="\/park-inn-bookings\/assets\/[^"]+\.js"/);
console.log('Pages security policy and asset path verified');
