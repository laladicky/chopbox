# Issue Remediation TODO (Audit Follow-up)

- [ ] Fix CSS @import ordering warning
  - [ ] Inspect `src/styles/primitives.css` for late `@import`
  - [ ] Move `@import` to top of file (before all rules)
  - [ ] Re-run build and confirm warning is gone

- [ ] Identify and fix 404 resource
  - [ ] Reproduce in browser and capture missing URL
  - [ ] Trace reference in source
  - [ ] Patch path/reference
  - [ ] Re-test console for no 404

- [ ] Diagnose and fix Process-page loading inconsistency
  - [ ] Reproduce loader-hold behavior
  - [ ] Identify root cause in component/data flow
  - [ ] Apply patch
  - [ ] Re-test route transitions

- [ ] Final verification
  - [ ] `npm run build`
  - [ ] Browser smoke on Home/Why/Process/Vendors
  - [ ] Summarize resolved vs remaining risks
