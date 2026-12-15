# Privacy and security

## Release privacy

Saved data, unsaved recovery records and ordinary exports are unencrypted. Protect the local browser profile and exported files. The Windows server binds only to 127.0.0.1:4173 and checks the Host header. The static page restricts connections, scripts and images via CSP. Offline installation verifies application file hashes. Backup checksums detect corruption but do not prove a sender’s identity. Use trusted local files. See docs/release/GUIDE.md for backup and recovery.

Local-first does not mean encrypted: browser storage is readable by same-origin scripts and local device users. Explain browser clearing and private browsing risks; offer backups. No telemetry, external fonts, remote images or network calls by default. Avoid unsafe HTML; sanitize rich text and validate URLs. Reject SVG/HTML uploads by default; accept decoded raster images with size limits (proposed 10 MB per image, 100 MB import), handle quota failures. Validate import schema and references before writes; reject prototype pollution keys and unsupported versions. Use CSP compatible with chosen libraries, no eval, no secrets in repo. Dependency audit and license review; do not blindly auto-fix breaking updates. Optional sync requires authentication, authorization, transport security, conflict handling and explicit opt-in. AI/JARVIS integrations require scoped permissions and confirmation for destructive actions. No public deployment or remote pushes without user approval.

## M3 boundaries

Pasted notebook content is handled as plain text. Untrusted drops are blocked. Notes use ProseMirror schema-checked structured JSON, with HTTP(S) links and UUID image sources. Open links explicitly in a separate tab. Image selection accepts matching JPEG, PNG or WebP headers and MIME type up to 10 MiB. Browser decoding precedes the 40 megapixel and 10,000 pixel side checks. Re-encode as JPEG up to 1,600 px. Imports decode JPEG assets and enforce a 2,048 px side limit. Decoding large images can consume memory. Only image sources gained blob permission in CSP. Backups include sensitive notebook text and pictures in unencrypted form.

## M6 offline worker
The opt-in production service worker verifies SHA-256 for a build-generated allowlist of application files and uses scope-specific cache names. Only application shell and named static assets are cached. No user records or arbitrary API responses are cached; no network API or sync added. Build hashes provide consistency, not publisher authentication. Use HTTPS, and test service-worker/CSP behavior before deployment. Clearing site storage can delete both planner and app cache; keep independent backups.
