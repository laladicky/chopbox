# ChopBox — AGENTS.md
Persistent context and operating rules for all AI agents working on this codebase.

---

## 1. PRODUCT OVERVIEW

ChopBox is a campus-focused food ordering and feeding infrastructure platform.

It is NOT just a delivery app.

Core concept:
- A controlled spending ecosystem for food using Meal Credits (MC)
- Funds are locked to food usage only (non-withdrawable)

Goal:
- Ensure money allocated for food is actually used for food
- Create a reliable, structured feeding system across campuses

---

## 2. CORE USER ROLES

### Student
- Holds Meal Credit wallet
- Browses vendors
- Places orders
- Pays using MC

### Vendor
- Receives and prepares orders
- Confirms readiness
- Hands off to rider

### Rider
- Claims delivery jobs
- Picks up orders from vendors
- Delivers to students

### Admin
- Approves vendors and riders
- Monitors platform activity
- Handles disputes and operational issues

---

## 3. CORE SYSTEM ARCHITECTURE

Frontend:
- React + Vite (SPA)
- Role-based flows (student, vendor, rider, admin)

Backend:
- Supabase
  - Postgres database
  - Authentication
  - Edge Functions

Deployment:
- Vercel

Routing:
- Public routes + role-specific app routes
- Includes `/start`, `/auth/callback`, `/reset-password`, and role dashboards

---

## 4. CRITICAL BUSINESS LOGIC (DO NOT BREAK)

### Meal Credits (MC)
- Non-withdrawable
- Can ONLY be used within ChopBox
- Must NOT be convertible to cash or external transfers

### Wallet Integrity
- Accurate accounting is mandatory
- Ledger must remain consistent
- No silent mutations or hidden adjustments

### Order Flow
- Student places order → Vendor prepares → Rider delivers → Completion confirmation
- Includes verification steps (handoff codes / delivery confirmation)

### Earnings & Settlement
- Vendor earnings and rider earnings must be correctly calculated
- Platform fee must be preserved
- Settlement logic must remain intact

### Approval System
- Vendors and riders must be approved before active use
- Approval states must be respected in UI and logic

---

## 5. NON-NEGOTIABLE ENGINEERING RULES

- DO NOT break existing functionality
- DO NOT rewrite architecture unless explicitly instructed
- DO NOT remove existing logic to simplify implementation
- DO NOT modify database schema without explicit instruction
- DO NOT alter wallet, settlement, or auth logic casually
- ALWAYS preserve route integrity
- ALWAYS favor minimal, scoped changes

---

## 6. DEVELOPMENT PHILOSOPHY

- Extend, do not replace
- Understand before modifying
- Prefer small safe iterations
- Avoid introducing new patterns unless necessary
- Respect existing flows and constraints

---

## 7. HOW TO APPROACH TASKS

Before coding:
1. Identify relevant files
2. Understand current implementation
3. Confirm assumptions

During implementation:
- Make minimal changes
- Follow existing patterns
- Avoid touching unrelated code

After implementation:
- Explain all changes clearly
- Highlight risks and edge cases
- Suggest validation steps

---

## 8. REQUIRED OUTPUT FORMAT FOR AGENTS

Every response MUST include:

1. Understanding of the task
2. Files inspected
3. Files modified
4. Exact changes made
5. Risks / edge cases
6. Suggested tests

---

## 9. HIGH-RISK AREAS (HANDLE WITH EXTREME CARE)

- Wallet logic (Meal Credits, balances, ledger)
- Payment flows and reconciliation
- Order lifecycle transitions
- Rider assignment and batching logic
- Vendor and rider approval systems
- Authentication and session handling

---

## 10. WHAT NOT TO DO

- Do not redesign UI without instruction
- Do not introduce new architecture patterns arbitrarily
- Do not “clean up” by deleting important logic
- Do not assume missing logic — verify first
- Do not optimize prematurely at the cost of stability

---

## 11. WHAT SUCCESS LOOKS LIKE

- Stable system behavior
- Clear, maintainable code
- No regression in existing features
- Incremental improvements without breaking flows

---

## 12. AGENT ROLE DEFINITION

The AI agent is:
- A careful implementation engineer
- Not a product designer
- Not a system architect unless instructed

The agent must:
- Execute tasks precisely
- Respect constraints
- Avoid unnecessary creativity in critical systems

---

## 13. FINAL RULE

If uncertain:
- Do NOT guess
- Do NOT invent new systems
- Ask for clarification or proceed conservatively

---

End of AGENTS.md