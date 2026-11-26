# Security policy

## Supported versions

Only the latest released version receives security fixes.

## Reporting a vulnerability

Please **do not open a public issue** for security problems.

Report privately through GitHub: open the **Security** tab of this repository and choose **Report a vulnerability** (https://github.com/aranshayan/page-to-markdown/security/advisories/new). Include what you found, steps to reproduce, and the version affected.

You can expect an acknowledgement within a few days. Once a fix is released, the advisory is published and you are credited if you wish.

## What counts as a vulnerability here

- Anything that makes the extension send page content off the device
- Permissions broader than `activeTab`, `scripting` and `clipboardWrite`
- Cross-site scripting through converted content or the popup

Behaviour that is already documented as a limitation in the README is not a vulnerability, but improvements are welcome as regular issues.
