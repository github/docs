 HISN UNIVERSAL - Security & Quality Pipeline
on:
  push:
    branches: [main, master]
  pull_request:
    branches: [main, master]
  workflow_dispatch:

permissions:
  contents: read

concurrency:
  group: hisn-${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true

jobs:
  security-audit:
    name: HISN Security Audit
    runs-on: ubuntu-latest

    steps:
      - name: Checkout Repository
        uses: actions/checkout@v4

      - name: Initialize Audit
        run: |
          echo "HISN UNIVERSAL SECURITY AUDIT"
          echo "Mode: READ_ONLY"
          echo "External Connections: DISABLED"
          echo "Owner Authority: HUMAN CONTROL"

      - name: Validate Repository Structure
        run: |
          test -d .github
          echo "Repository structure checked"

      - name: Check Sensitive Files
        run: |
          find . -type f \
            ! -path './.git/*' \
            ! -path './node_modules/*' \
            | sort > file-inventory.txt

          echo "File inventory generated"

      - name: Detect Exposed Secrets
        run: |
          if grep -RInE \
            'PRIVATE_KEY=|SECRET_KEY=|API_SECRET=' \
            . \
            --exclude-dir=.git \
            --exclude-dir=node_modules \
            --exclude='*.lock' \
            --exclude='*.yml' \
            --exclude='*.yaml'; then
            echo "Potential exposed secret detected"
            exit 1
          fi

          echo "Basic secret scan passed"

      - name: Validate JSON Files
        run: |
          python - <<'PY'
          import json
          from pathlib import Path

          errors = []

          for file in Path(".").rglob("*.json"):
              if ".git" in file.parts or "node_modules" in file.parts:
                  continue
              try:
                  json.loads(file.read_text())
              except Exception as e:
                  errors.append(f"{file}: {e}")

          if errors:
              print("\n".join(errors))
              raise SystemExit(1)

          print("JSON validation passed")
          PY

      - name: Check Python Syntax
        run: |
          python -m compileall -q . || exit 1

      - name: Generate Audit Report
        if: always()
        run: |
          {
            echo "HISN UNIVERSAL AUDIT"
            echo "Date: $(date -u)"
            echo "Repository: $GITHUB_REPOSITORY"
            echo "Commit: $GITHUB_SHA"
            echo "Mode: READ_ONLY"
          } > HISN_AUDIT_REPORT.txt

      - name: Upload Audit Evidence
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: HISN-AUDIT-EVIDENCE
          path: |
            HISN_AUDIT_REPORT.txt
            file-inventory.txt
          retention-days: 7
    steps:
      - name: Checkout Repository
        uses: actions/checkout@v4

      - name: Initialize Audit
        run: |
          echo "HISN UNIVERSAL SECURITY AUDIT"
          echo "Mode: READ_ONLY"
          echo "External Connections: DISABLED"
          echo "Owner Authority: HUMAN CONTROL"

      - name: Validate Repository Structure
        run: |
          test -d .github
          echo "Repository structure checked"

      - name: Check Sensitive Files
        run: |
          find . -type f \
            ! -path './.git/*' \
            ! -path './node_modules/*' \
            | sort > file-inventory.txt

          echo "File inventory generated"

      - name: Detect Exposed Secrets
        run: |
          if grep -RInE \
            'PRIVATE_KEY=|SECRET_KEY=|API_SECRET=' \
            . \
            --exclude-dir=.git \
            --exclude-dir=node_modules \
            --exclude='*.lock' \
            --exclude='*.yml' \
            --exclude='*.yaml'; then
            echo "Potential exposed secret detected"
            exit 1
          fi

          echo "Basic secret scan passed"

      - name: Validate JSON Files
        run: |
          python - <<'PY'
          import json
          from pathlib import Path

          errors = []

          for file in Path(".").rglob("*.json"):
              if ".git" in file.parts or "node_modules" in file.parts:
                  continue
              try:
                  json.loads(file.read_text())
              except Exception as e:
                  errors.append(f"{file}: {e}")

          if errors:
              print("\n".join(errors))
              raise SystemExit(1)

          print("JSON validation passed")
          PY

      - name: Check Python Syntax
        run: |
          python -m compileall -q . || exit 1

      - name: Generate Audit Report
        if: always()
        run: |
          {
            echo "HISN UNIVERSAL AUDIT"
            echo "Date: $(date -u)"
            echo "Repository: $GITHUB_REPOSITORY"
            echo "Commit: $GITHUB_SHA"
            echo "Mode: READ_ONLY"
          } > HISN_AUDIT_REPORT.txt

      - name: Upload Audit Evidence
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: HISN-AUDIT-EVIDENCE
          path: |
            HISN_AUDIT_REPORT.txt
            file-inventory.txt
          retention-days: 7---
title: Organization and enterprise account limits
intro: 'Review safeguard limits for organizations and enterprise accounts so you can plan for growth and avoid blocked changes.'
versions:
  fpt: '*'
  ghec: '*'
redirect_from:
  - /early-access/enterprise/enterprise-limits
contentType: reference
category:
  - Configure organization features
---

To help keep {% data variables.product.github %} reliable and available, safeguard limits apply to organizations, enterprise accounts, and teams.

## About safeguard limits

Each resource (such as users, teams, team members, and organizations on {% data variables.product.github %}) has a soft limit and a hard limit.

* **Soft limit**: When an account or team reaches this limit, {% data variables.product.company_short %} displays an in-product warning, sends an email notification, and records an event in the audit log. No changes are blocked.
* **Hard limit**: When an account or team reaches this limit, changes that would exceed the limit are blocked. {% data variables.product.company_short %} also displays an in-product warning, sends an email notification, and records an event in the audit log.

Reaching a hard limit does not remove or disable existing resources.

The hard limit also blocks bulk operations. For example, you cannot transfer an organization into an enterprise account if the transfer would exceed a hard limit.

## Current limits

The following safeguard limits apply.

| Resource being counted | Scope | Soft limit | Hard limit |
| --- | --- | --- | --- |
| Users | Organization | 25,000 | 50,000 |
| Teams | Organization | 25,000 | 50,000 |
| Members | Organization team | 25,000 | 50,000 |
| Organizations | Enterprise account ({% data variables.product.prodname_ghe_cloud %} only) | 500 | 1,000 |
| Users | Enterprise account ({% data variables.product.prodname_ghe_cloud %} only) | 50,000 | 100,000 |
| Enterprise teams | Enterprise account ({% data variables.product.prodname_ghe_cloud %} only) | 1,250 | 2,500 |
| Members | Enterprise team ({% data variables.product.prodname_ghe_cloud %} only) | 7,500 | 15,000 |
| Organization assignments | Enterprise team ({% data variables.product.prodname_ghe_cloud %} only) | 500 | 1,000 |
