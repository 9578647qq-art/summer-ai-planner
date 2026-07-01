# Final Fix Report

## Summary
Addressed 7 code review findings (2 Critical, 5 Important) in summer-ai-planner.

---

## C1 (CRITICAL): AI evolution calc ignores totalTasks path

**Root cause**: All `calcAILevel`/`calcLevel` functions only checked `streak`, ignoring `totalTasks`. The spec requires a dual-path evolution: streak OR totalTasks.

**Fix**:
- Created unified `calcAILevel(streak, totalTasks = 0)` in `js/constants.js` with OR-based thresholds
- Stage thresholds: 2 at (streak>=7 OR totalTasks>=35), 3 at (streak>=21 OR totalTasks>=105), 4 at (streak>=42 OR totalTasks>=210)
- Updated all call sites: `db.js` line 133, `index.html` lines 117-118, `planner.js` lines 20,158
- Updated `log.js` ABILITIES thresholds to dual-path: each ability has both `streak` and `totalTasks` fields
- `renderAbilities()` now shows the closer path to next unlock

**Files changed**: `js/constants.js`, `js/db.js`, `index.html`, `js/planner.js`, `js/log.js`

---

## C2 (CRITICAL): manifest.json icons array empty

**Root cause**: `manifest.json` had `"icons": []`, preventing PWA install prompt on iPad.

**Fix**:
- Added static SVG data-URI icon (192x192) to `manifest.json` as fallback
- Added dynamic manifest injection in `index.html`: generates 192x192 and 512x512 PNG canvas icons at runtime, then creates a blob URL manifest with real PNG icons

**Files changed**: `manifest.json`, `index.html`

---

## I1: planner.js starfield ignores prefers-reduced-motion

**Root cause**: `planner.js` had its own `initStarfield` that ran `requestAnimationFrame` unconditionally, without checking `prefers-reduced-motion`.

**Fix**:
- Moved `initStarfield` to `js/animations.js` as a shared function with `prefersReducedMotion()` check
- Both `index.html` and `planner.js` now import and use the shared version
- Added window resize handler for responsiveness

**Files changed**: `js/animations.js`, `index.html`, `js/planner.js`

---

## I4: Progress bar animation doesn't work

**Root cause**: CSS had `transition: transform 500ms ease-out` on `.progress-bar-fill`, but JS set `style.width` which doesn't trigger a transform transition.

**Fix**:
- Changed `js/planner.js` `updateProgress()` to use `style.transform = 'scaleX(...)'` instead of `style.width`
- Changed inline HTML style from `width: 0%` to `width: 100%` so `scaleX` properly scales a full-width element

**Files changed**: `js/planner.js`, `planner.html`

---

## I5: Duplicate TASK_META and calcAILevel

**Root cause**: `TASK_META` was defined identically in both `js/planner.js` and `js/log.js`. `calcAILevel` was defined separately in `js/db.js`, `index.html`, and `js/planner.js`.

**Fix**:
- Created `js/constants.js` with shared `TASK_META`, `TASK_ORDER`, `calcAILevel`, `getLevelName`
- `db.js` imports and re-exports `calcAILevel` and `getLevelName` for backwards compatibility
- `planner.js` imports `TASK_META` and `calcAILevel` from constants
- `log.js` imports `TASK_META` and `TASK_ORDER` from constants
- `index.html` imports `calcAILevel` and `getLevelName` from constants
- Removed all local duplicate definitions

**Files changed**: `js/constants.js` (new), `js/db.js`, `index.html`, `js/planner.js`, `js/log.js`

---

## I3: importBackup no input validation

**Root cause**: `importBackup` in `db.js` called `JSON.parse` and then immediately cleared all existing data without validating the parsed structure. Malformed backup files would destroy all data.

**Fix**:
- Added try/catch around `JSON.parse` with clear error message
- Added validation that parsed data is an object
- Added validation that `data.kids` and `data.logs` are arrays before clearing existing data
- All validations run BEFORE the IndexedDB clear operations

**Files changed**: `js/db.js`

---

## I6: Dead code in completeTask

**Root cause**: `const last = new Date(kid.lastActiveDate)` was declared on line 119 of `db.js` but never used. The streak logic computes `yesterdayStr` from `date` (the task's date) and compares with `kid.lastActiveDate` directly as a string.

**Fix**: Removed the unused `const last = new Date(kid.lastActiveDate)` line.

**Files changed**: `js/db.js`

---

## All Changed Files

| File | Changes |
|------|---------|
| `js/constants.js` | NEW - shared TASK_META, TASK_ORDER, calcAILevel, getLevelName |
| `js/db.js` | C1 (calcAILevel dual-path), I3 (importBackup validation), I6 (remove dead code) |
| `js/animations.js` | I1 (shared initStarfield with reduced-motion check) |
| `js/planner.js` | C1 (dual-path), I4 (transform scaleX), I5 (import from constants), I1 (shared starfield) |
| `js/log.js` | C1 (dual-path ABILITIES), I5 (import from constants) |
| `index.html` | C1 (dual-path), C2 (dynamic manifest icons), I1 (shared starfield), I5 (import from constants) |
| `planner.html` | I4 (width: 100% for scaleX) |
| `manifest.json` | C2 (static SVG icon fallback) |
