# Security Policy

Hollow Meridian is a static browser game. It has no server, accounts or database. The main security risks are unsafe HTML injection and malicious dependencies.

## Supported versions

Only the latest commit on `main` is supported.

## Reporting a vulnerability

Please do not open a public issue for a security problem. Use GitHub's private vulnerability reporting for this repository, or contact the maintainer privately. Include:

- a short description of the problem,
- steps to reproduce,
- the browser version,
- any suggested fix.

## Good practices for contributors

- Do not add untrusted HTML to `innerHTML`. Current dynamic HTML uses fixed templates and numeric game values.
- Keep dependencies minimal and reviewed. The runtime has no external libraries.
- Do not commit secrets, `.env` files or personal data.
