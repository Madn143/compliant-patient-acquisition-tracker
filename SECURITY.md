# Security

## Scope and data safety

This prototype uses fictional demo data only. It is not approved for real patient data. Never enter, store, or submit real patient information.

## Reporting a vulnerability

Report vulnerabilities privately through [GitHub Security Advisories](https://github.com/Madn143/compliant-patient-acquisition-tracker/security/advisories/new). Do not open a public issue containing credentials, personal data, or exploit details. Include a concise impact description and reproduction steps that use fake data.

## If a secret leaks

1. Revoke or rotate the exposed credential immediately, and check its access logs and dependent systems.
2. Remove the credential from the current working tree and replace it with an environment variable or secret-manager reference.
3. After rotation, coordinate cleaning the secret from Git history and remote copies. History cleanup does not invalidate a credential; do not rewrite shared history without coordinating with collaborators.

Keep local `.env` files out of Git. Use only obviously fake placeholders in committed environment examples.
