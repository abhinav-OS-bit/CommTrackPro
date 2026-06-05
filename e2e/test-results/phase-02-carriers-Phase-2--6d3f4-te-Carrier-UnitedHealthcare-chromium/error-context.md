# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: phase-02-carriers.spec.ts >> Phase 2: Carriers & Commission Schedules >> Create Carrier: UnitedHealthcare
- Location: tests/phase-02-carriers.spec.ts:103:9

# Error details

```
Test timeout of 30000ms exceeded.
```

# Page snapshot

```yaml
- generic [active] [ref=e1]:
  - generic [ref=e2]:
    - complementary [ref=e3]:
      - generic [ref=e4]:
        - generic [ref=e5]:
          - img [ref=e7]
          - generic [ref=e9]: CommiFlow
        - navigation [ref=e10]:
          - link "Dashboard" [ref=e11] [cursor=pointer]:
            - /url: /dashboard
            - img [ref=e12]
            - generic [ref=e17]: Dashboard
          - link "Carriers" [ref=e18] [cursor=pointer]:
            - /url: /carriers
            - img [ref=e19]
            - generic [ref=e23]: Carriers
          - link "Policies" [ref=e24] [cursor=pointer]:
            - /url: /policies
            - img [ref=e25]
            - generic [ref=e28]: Policies
          - link "Statements" [ref=e29] [cursor=pointer]:
            - /url: /statements
            - img [ref=e30]
            - generic [ref=e33]: Statements
          - link "Ledger" [ref=e34] [cursor=pointer]:
            - /url: /ledger
            - img [ref=e35]
            - generic [ref=e36]: Ledger
          - link "Missing Payments" [ref=e37] [cursor=pointer]:
            - /url: /missing
            - img [ref=e38]
            - generic [ref=e40]: Missing Payments
          - link "Producers" [ref=e41] [cursor=pointer]:
            - /url: /producers
            - img [ref=e42]
            - generic [ref=e47]: Producers
          - link "Reports" [ref=e48] [cursor=pointer]:
            - /url: /reports
            - img [ref=e49]
            - generic [ref=e50]: Reports
          - link "Settings" [ref=e52] [cursor=pointer]:
            - /url: /settings
            - img [ref=e53]
            - generic [ref=e56]: Settings
          - button "Take a Tour" [ref=e57]:
            - img [ref=e58]
            - generic [ref=e61]: Take a Tour
    - generic [ref=e62]:
      - banner [ref=e63]:
        - heading "Carriers" [level=1] [ref=e65]
        - generic [ref=e66]:
          - button "Upcoming renewals" [ref=e67]:
            - img [ref=e68]
          - button "PT Playwright Tester playwright_test_user@example.com" [ref=e71]:
            - generic [ref=e72]: PT
            - generic [ref=e73]:
              - generic [ref=e74]: Playwright Tester
              - generic [ref=e75]: playwright_test_user@example.com
            - img [ref=e76]
      - main [ref=e78]:
        - generic [ref=e79]:
          - generic [ref=e80]:
            - heading "Carriers" [level=1] [ref=e81]
            - button "Add Carrier" [ref=e82]:
              - img
              - text: Add Carrier
          - generic [ref=e83]:
            - generic [ref=e84]:
              - img [ref=e85]
              - textbox "Search carriers..." [ref=e88]
            - generic [ref=e89] [cursor=pointer]:
              - checkbox "Show Archived" [ref=e90]
              - text: Show Archived
          - generic [ref=e92]:
            - generic [ref=e93]:
              - heading "UnitedHealthcare" [level=3] [ref=e95]
              - button [ref=e96]:
                - img
            - generic [ref=e97]:
              - generic [ref=e98]: Health
              - generic [ref=e99]: Medicare Advantage
            - generic [ref=e100]:
              - generic [ref=e101]:
                - img [ref=e102]
                - text: Monthly
              - generic [ref=e106]:
                - generic [ref=e107]: 0 policies
                - generic [ref=e108]: 4 schedules
  - region "Notifications alt+T"
  - button "Open Next.js Dev Tools" [ref=e114] [cursor=pointer]:
    - img [ref=e115]
  - alert [ref=e118]
```