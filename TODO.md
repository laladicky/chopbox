# Frontend Cleanup TODO

- [x] Update `src/main.jsx` to remove legacy PWA/head mutation and SW registration calls
- [x] Update `src/lib/pwa.js` to safe no-op manifest/SW behavior
- [x] Update `src/lib/appConfig.js` to neutral manifest/icon placeholders
- [x] Update `index.html` to remove legacy branding/PWA head references
- [x] Replace `public/manifest.json` with minimal temporary placeholder manifest
- [x] Remove legacy role manifests and service worker from `public/`
- [x] Remove legacy icon assets from `public/icons/`
- [x] Remove stale branding assets from `src/assets/branding/`
- [x] Run reference scan to ensure no broken links to removed assets
- [x] Run build check to confirm app still works

# Design System Reset TODO

- [x] Create `src/styles/tokens.css` with youth-premium campus design tokens
- [x] Create `src/styles/primitives.css` with reusable utilities/primitives
- [x] Refactor `src/styles.css` to import and use token/primitive layers
- [x] Add reusable UI primitive components in `src/components/ui/`
- [x] Ensure premium icon-pack usage (lucide-react), no emoji-based UI primitives
- [x] Run build check to confirm compatibility

# Shared Shell Foundation TODO

- [x] Create `src/components/shell/AppShell.jsx`
- [x] Create `src/components/shell/AppTopbar.jsx`
- [x] Create `src/components/shell/AppNavShell.jsx`
- [x] Create `src/components/shell/PageSection.jsx`
- [x] Create shell export barrel `src/components/shell/index.js`
- [x] Create UI state primitives (`StateEmpty`, `StateLoading`, `StateError`)
- [x] Create overlay primitives (`Modal`, `Drawer`, `Toast`)
- [x] Create UI export barrel `src/components/ui/index.js`
- [x] Extend `src/styles/primitives.css` with shell/responsive/overlay patterns
- [x] Run build check for shell foundation

# High-Impact Screen Rebuild TODO

- [ ] Rebuild landing page presentation (`PublicLandingPage.jsx` + styles)
- [ ] Rebuild auth/entry presentation (`AuthScreen.jsx`, `StartLauncherScreen.jsx`, `RoleGatewayScreen.jsx`)
- [ ] Rebuild student dashboard/home presentation (`StudentDashboard.jsx`)
- [ ] Rebuild vendor discovery/listing presentation (`StudentDashboard.jsx`, `OrderFoodThumb.jsx` as needed)
- [ ] Rebuild wallet screen presentation (in student surface where currently implemented)
- [ ] Rebuild order tracking flow presentation (student order-status UI blocks)
- [ ] Build + smoke test impacted routes
