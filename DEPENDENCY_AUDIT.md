# Dependency security and pinning audit

**Reviewed:** 2026-12-31  
**Repository target:** `main`

## Changes made

| Component | Before | After |
|---|---:|---:|
| Django | 5.2.17 | 5.2.20 |
| Django REST Framework | 3.17.2 | 3.18.3 |
| urllib3 | 2.8.0 | 2.8.1 |
| sqlparse | 0.6.0 | 0.6.1 |
| Requests | 2.33.0 | 2.34.2 |
| python-dotenv | 1.2.2 | 1.2.5 |
| Gunicorn | `>=23,<24` | 27.0.1 |
| WhiteNoise | `>=6.8,<7` | 6.12.0 |
| Axios | 1.12.2 | 1.22.0 |
| Vite | 7.1.12 | 7.3.8 |
| React Router DOM | 7.9.4 | Removed (not imported by application source) |

The Python base requirements now pin direct and transitive runtime dependencies to exact versions, including Django's asgiref/sqlparse and Requests' certifi/charset-normalizer/idna/urllib3 chain. Redis, Gunicorn, and WhiteNoise are also pinned.

The PostgreSQL driver has been moved into `backend/requirements-postgres.txt`. The default SQLite Docker build does not install the LGPL-3.0-only Psycopg packages. The PostgreSQL Compose overlay opts into the additional requirements explicitly.

The NPM manifest and lockfile were updated together. Axios is resolved with its updated follow-redirects/form-data/https-proxy-agent dependency chain. Vite 7.3.8 uses the compatible esbuild 0.28.2 release and its platform packages. The unused React Router dependency chain was removed.

## Security references

- Django 5.2.20 includes the December 2026 5.2 LTS security release fixes: [Django 5.2.20 release notes](https://docs.djangoproject.com/en/5.2/releases/5.2.20/) and [security announcement](https://www.djangoproject.com/weblog/2026/dec/02/security-releases/).
- DRF 3.18.2 fixed the 2026 parser/content-negotiation advisories GHSA-xw6w-gcfp-cf8m, GHSA-33wh-fxxf-88vv, and GHSA-3547-9m27-7rxg; 3.18.3 is the selected current release.
- urllib3 2.8.1 contains the December 2026 fixes for CVE-2026-141412, CVE-2026-141413, CVE-2026-141414, and CVE-2026-141415.
- sqlparse 0.6.1 contains the final published security fixes including CVE-2026-112307. Upstream maintenance has ended; this is a documented residual because Django still depends on sqlparse.
- Axios 1.22.0 is selected from the current 1.x line: [upstream release](https://github.com/axios/axios/releases/tag/v1.22.0).
- Vite 7.3.8 includes the fix for [CVE-2026-140097](https://github.com/vitejs/vite/security/advisories/GHSA-p4f5-76q4-ffq7), concerning network-exposed development servers. Production continues to serve the static build through Nginx.
- Requests 2.33.0 already included the earlier CVE-2026-25645 fix; it was advanced to 2.34.2 as a current-version update, not because that earlier CVE remained open.

## Verification and limitations

- The NPM lockfile structure was checked programmatically for manifest/lock agreement, Axios dependency closure, the Vite/esbuild version relationship, optional esbuild platform packages, and dangling references after removal of React Router. All these structural checks passed.
- Exact Python dependency pins were reviewed against their declared dependency relationships. A local package installation was not possible in this environment.
- `npm ci`, `npm audit`, `pip install`, Django tests, frontend tests, lint, and production build were **not run** because package-registry/network access is unavailable in this execution environment. Do not interpret this audit as a passing runtime test suite.
- No GitHub Actions or CI workflows were triggered.
- This is an advisory-driven remediation and dependency-license inventory, not a guarantee that no unknown or future vulnerabilities exist.
