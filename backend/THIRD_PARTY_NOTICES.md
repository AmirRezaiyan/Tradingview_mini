# Backend third-party notices

The default backend image installs `requirements.txt`. PostgreSQL deployments also install `requirements-postgres.txt`.

| Package | Version | Role | SPDX license | License text |
|---|---:|---|---|---|
| Django | 5.2.20 | Direct runtime | BSD-3-Clause | [License](https://github.com/django/django/blob/main/LICENSE) |
| asgiref | 3.13.0 | Django transitive dependency | BSD-3-Clause | [License](https://github.com/django/asgiref/blob/main/LICENSE) |
| djangorestframework | 3.18.3 | Direct runtime | BSD-3-Clause | [License](https://github.com/encode/django-rest-framework/blob/main/LICENSE) |
| django-cors-headers | 4.9.0 | Direct runtime | MIT | [License](https://github.com/adamchainz/django-cors-headers/blob/main/LICENSE) |
| sqlparse | 0.6.1 | Django transitive dependency | BSD-3-Clause | [License](https://github.com/andialbrecht/sqlparse/blob/master/LICENSE) |
| python-dotenv | 1.2.5 | Direct runtime | BSD-3-Clause | [License](https://github.com/theskumar/python-dotenv/blob/main/LICENSE) |
| requests | 2.34.2 | Direct runtime | Apache-2.0 | [License](https://github.com/psf/requests/blob/main/LICENSE) |
| certifi | 2026.11.20 | Requests transitive dependency | MPL-2.0 | [License](https://github.com/certifi/python-certifi/blob/master/LICENSE) |
| charset-normalizer | 3.5.3 | Requests transitive dependency | MIT | [License](https://github.com/jawah/charset_normalizer/blob/master/LICENSE) |
| idna | 3.22 | Requests transitive dependency | BSD-3-Clause | [License](https://github.com/kjd/idna/blob/master/LICENSE.md) |
| urllib3 | 2.8.1 | Requests transitive dependency | MIT | [License](https://github.com/urllib3/urllib3/blob/main/LICENSE.txt) |
| redis | 7.1.0 | Direct runtime | MIT | [License](https://github.com/redis/redis-py/blob/master/LICENSE) |
| gunicorn | 27.0.1 | Direct runtime | MIT | [License](https://github.com/benoitc/gunicorn/blob/master/LICENSE) |
| whitenoise | 6.12.0 | Direct runtime | MIT | [License](https://github.com/evansd/whitenoise/blob/main/LICENSE) |
| psycopg | 3.3.11 | Optional PostgreSQL runtime | LGPL-3.0-only | [License](https://www.gnu.org/licenses/lgpl-3.0.txt) |
| psycopg-binary | 3.3.11 | Optional PostgreSQL binary distribution | LGPL-3.0-only | [License](https://www.gnu.org/licenses/lgpl-3.0.txt) |

**Important:** Psycopg and psycopg-binary are optional and are only installed for PostgreSQL deployments. They are licensed under LGPL-3.0-only. The default SQLite build does not include them.

The repository MIT license does not replace third-party package licenses. See the root [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md) for the full NPM and Python dependency inventory.