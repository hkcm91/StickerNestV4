# StickerNest V3 - Architecture Remediation Plan

> Generated: 2026-01-09
> Overall Score: 62.4/100 (Grade: C)
> Target Score: 80/100 (Grade: B)

---

## Quick Reference

| Priority | Count | Estimated Hours |
|----------|-------|-----------------|
| Critical | 12 | 20-30 hrs |
| High | 18 | 40-60 hrs |
| Medium | 25 | 60-80 hrs |
| Low | 15 | 30-40 hrs |
| **Total** | **70** | **150-210 hrs** |

---

## Critical Priority (Fix This Week)

### Security - XSS Vulnerabilities

- [ ] **SEC-001**: Fix innerHTML XSS in BookmarkWidget
  - File: `src/widgets/builtin/BookmarkWidget.ts:148`
  - Issue: Direct string concatenation into innerHTML
  - Fix: Use `textContent` or sanitize with DOMPurify
  - Effort: 30 min

- [ ] **SEC-002**: Fix innerHTML XSS in ShapeToolWidgetV2
  - File: `src/widgets/builtin/ShapeToolWidgetV2.ts`
  - Issue: SVG path concatenation without sanitization
  - Fix: Sanitize SVG with DOMPurify allowlist
  - Effort: 30 min

- [ ] **SEC-003**: Fix innerHTML XSS in AIImageGeneratorWidget
  - File: `src/widgets/builtin/automation/AIImageGeneratorWidget.ts`
  - Issue: Image src injection
  - Fix: Validate URL format, use createElement
  - Effort: 30 min

- [ ] **SEC-004**: Fix innerHTML XSS in PipelineControllerWidget
  - File: `src/widgets/builtin/automation/PipelineControllerWidget.ts`
  - Issue: Template injection
  - Fix: Use DOM APIs instead of innerHTML
  - Effort: 45 min

- [ ] **SEC-005**: Fix innerHTML XSS in AIConfiguratorWidget
  - File: `src/widgets/builtin/automation/AIConfiguratorWidget.ts`
  - Issue: Multiple innerHTML assignments
  - Fix: Refactor to use DOM APIs
  - Effort: 1 hr

- [ ] **SEC-006**: Fix SVG injection in useDesignToolEvents
  - File: `src/hooks/useDesignToolEvents.ts`
  - Issue: `el.innerHTML = newStyles.svg` without sanitization
  - Fix: `DOMPurify.sanitize(svg, { USE_PROFILES: { svg: true } })`
  - Effort: 30 min

### Security - API Keys

- [ ] **SEC-007**: Move Replicate API key to backend
  - File: `.env.example`, `src/services/replicateClient.ts`
  - Issue: `VITE_REPLICATE_API_TOKEN` exposed to frontend
  - Fix: Create backend proxy endpoint `/api/ai/replicate`
  - Effort: 2-3 hrs

### Memory Leaks

- [ ] **MEM-001**: Fix VRDebugPanel module-level setInterval
  - File: `src/components/spatial/xr/VRDebugPanel.tsx:112-118`
  - Issue: `setInterval` at module scope never cleared
  - Fix: Move into component useEffect with cleanup
  - Effort: 30 min
  ```typescript
  // Current (BAD):
  setInterval(() => { sendLogsRemote(); }, 30000);

  // Fixed:
  useEffect(() => {
    const interval = setInterval(() => { sendLogsRemote(); }, 30000);
    return () => clearInterval(interval);
  }, []);
  ```

- [ ] **MEM-002**: Fix theme store media query listener leak
  - File: `src/state/useThemeStore.ts:542-556`
  - Issue: addEventListener without removal
  - Fix: Add cleanup function or deduplication flag
  - Effort: 30 min

- [ ] **MEM-003**: Fix Vector3 allocation in useFrame loops
  - File: `src/components/spatial/xr/VRToolHub.tsx:775-801`
  - Issue: `new THREE.Vector3()` every frame (60 FPS)
  - Fix: Use useRef to cache Vector3 instances
  - Effort: 1 hr
  ```typescript
  // Current (BAD):
  useFrame(() => {
    position.lerp(new THREE.Vector3(x, y, z), 0.15);
  });

  // Fixed:
  const targetRef = useRef(new THREE.Vector3());
  useFrame(() => {
    targetRef.current.set(x, y, z);
    position.lerp(targetRef.current, 0.15);
  });
  ```

- [ ] **MEM-004**: Add geometry disposal in VRToolHub
  - File: `src/components/spatial/xr/VRToolHub.tsx:98-162`
  - Issue: ExtrudeGeometry created in useMemo but never disposed
  - Fix: Add useEffect cleanup
  - Effort: 30 min

---

## High Priority (Fix Within 2 Weeks)

### Testing - Critical Path Coverage

- [ ] **TEST-001**: Add tests for social services (3,113 LOC)
  - Files: `src/services/social/*.ts`
  - Target: 70% coverage on FeedService, ChatService, NotificationService
  - Effort: 8-12 hrs

- [ ] **TEST-002**: Add tests for widget lifecycle
  - File: `src/services/widgetInstanceService.ts` (635 LOC)
  - Cover: createWidgetInstance, updateInstance, removeInstance
  - Effort: 4-6 hrs

- [ ] **TEST-003**: Add tests for canvas gestures
  - File: `src/hooks/useCanvasGestures.ts` (511 LOC)
  - Cover: pinch, pan, momentum, touch vs mouse
  - Effort: 4-6 hrs

- [ ] **TEST-004**: Add tests for keyboard shortcuts
  - File: `src/hooks/useCanvasKeyboardShortcuts.ts` (588 LOC)
  - Cover: undo/redo, select all, delete, mode switching
  - Effort: 3-4 hrs

- [ ] **TEST-005**: Add tests for collaboration service
  - File: `src/services/CollaborationService.ts`
  - Cover: join room, sync, conflict resolution
  - Effort: 4-6 hrs

### Performance - Algorithm Fixes

- [ ] **PERF-001**: Fix N² algorithm in canvas grouping
  - File: `src/state/canvasStore/store.ts:555-556, 627-628`
  - Issue: 4 separate `.map()` calls over same array
  - Fix: Single reduce pass
  - Effort: 1 hr
  ```typescript
  // Current (O(4n)):
  width: Math.max(...widgets.map(w => w.x + w.width)) - Math.min(...widgets.map(w => w.x))

  // Fixed (O(n)):
  const bounds = widgets.reduce((acc, w) => ({
    minX: Math.min(acc.minX, w.position.x),
    maxX: Math.max(acc.maxX, w.position.x + w.width),
    // ...
  }), { minX: Infinity, maxX: -Infinity, ... });
  ```

- [ ] **PERF-002**: Consolidate Supabase N+1 queries
  - File: `src/services/canvasManagerModule/supabaseOperations.ts:112-131`
  - Issue: 3 separate queries for canvas load
  - Fix: Use PostgREST joins `.select('*, widget_instances(*), pipelines(*)')`
  - Effort: 2 hrs

- [ ] **PERF-003**: Add debounce to canvas auto-save
  - File: `src/services/canvasManagerModule/`
  - Issue: No debouncing, JSON serialization on every change
  - Fix: Debounce 1-2 seconds
  - Effort: 1 hr

### State Management Fixes

- [ ] **STATE-001**: Fix race conditions in useSpatialModeStore
  - File: `src/state/useSpatialModeStore.ts:217-221, 273, 333`
  - Issue: Dynamic `require()` and stale `getState()` calls
  - Fix: Unify XR state, use proper imports
  - Effort: 3-4 hrs

- [ ] **STATE-002**: Add useShallow to selector hooks
  - File: `src/state/useThemeStore.ts:585-609` (and others)
  - Issue: Individual selectors cause re-renders
  - Fix: Use `useShallow` from zustand/react/shallow
  - Effort: 2-3 hrs

- [ ] **STATE-003**: Add automatic widget state cleanup
  - File: `src/state/useWidgetStateStore.ts`
  - Issue: Widget state persists after widget deletion
  - Fix: Subscribe to canvas store widget removals
  - Effort: 2 hrs

- [ ] **STATE-004**: Split oversized useStickerStore
  - File: `src/state/useStickerStore.ts` (767 lines)
  - Split into: `useStickerStore.ts`, `useDockStore.ts`, `useTabStore.ts`
  - Effort: 4-6 hrs

- [ ] **STATE-005**: Split oversized useCanvasExtendedStore
  - File: `src/state/useCanvasExtendedStore.ts` (847 lines)
  - Split into: `useGroupStore.ts`, `useCanvasLockStore.ts`
  - Effort: 4-6 hrs

### Security Improvements

- [ ] **SEC-008**: Enable CSP headers in production
  - File: `server/index.ts:65`
  - Issue: `contentSecurityPolicy: isDevelopment ? false : undefined`
  - Fix: Configure proper CSP for production
  - Effort: 2-3 hrs

- [ ] **SEC-009**: Remove refresh token body fallback
  - File: `server/controllers/auth.controller.ts:63`
  - Issue: Accepts token from body (logging risk)
  - Fix: Cookie-only refresh tokens
  - Effort: 1 hr

---

## Medium Priority (Fix Within 1 Month)

### Type Safety

- [ ] **TYPE-001**: Enable noUnusedLocals in tsconfig
  - File: `tsconfig.json`
  - Issue: 483 unused variables hidden
  - Fix: Enable flag, fix or prefix with `_`
  - Effort: 4-6 hrs

- [ ] **TYPE-002**: Reduce `any` usage (789 instances)
  - Priority files:
    - [ ] `vite.config.ts` (46 instances)
    - [ ] Widget files
    - [ ] API response handlers
  - Effort: 8-12 hrs

- [ ] **TYPE-003**: Type widget state properly
  - File: `src/state/useWidgetStateStore.ts:31, 44`
  - Issue: `Record<string, unknown>` is too generic
  - Fix: Create typed state interfaces per widget type
  - Effort: 4-6 hrs

### File Size Reduction

- [ ] **SIZE-001**: Split enhancedAIGenerator.ts (1,471 lines)
  - File: `src/services/enhancedAIGenerator.ts`
  - Split into:
    - [ ] `PromptBuilder.ts`
    - [ ] `ImageAnalyzer.ts`
    - [ ] `StyleGallery.ts`
    - [ ] `RefinementEngine.ts`
  - Effort: 4-6 hrs

- [ ] **SIZE-002**: Split WidgetSandboxHost.ts (1,341 lines)
  - File: `src/runtime/WidgetSandboxHost.ts`
  - Split into:
    - [ ] `IframeManager.ts`
    - [ ] `MessageBridge.ts`
    - [ ] `LifecycleManager.ts`
    - [ ] `SecurityPolicy.ts`
  - Effort: 4-6 hrs

- [ ] **SIZE-003**: Split CanvasPage.tsx (1,284 lines)
  - File: `src/pages/CanvasPage.tsx`
  - Split into:
    - [ ] `CanvasEditor.tsx`
    - [ ] `CollaborationLayer.tsx`
    - [ ] `CanvasToolbar.tsx`
  - Effort: 4-6 hrs

- [ ] **SIZE-004**: Split UserProfilePage.tsx (1,418 lines)
  - File: `src/pages/UserProfilePage.tsx`
  - Split into:
    - [ ] `ProfileHeader.tsx`
    - [ ] `ProfileGalleries.tsx`
    - [ ] `ProfileMarketplace.tsx`
  - Effort: 4-6 hrs

### Widget Architecture

- [ ] **WIDGET-001**: Add lifecycle state machine
  - File: `src/runtime/WidgetSandboxHost.ts`
  - Issue: Can unmount during mount (race condition)
  - Fix: Implement state machine (init → mounting → mounted → unmounting → unmounted)
  - Effort: 4-6 hrs

- [ ] **WIDGET-002**: Decouple spatial widgets from stores
  - Files: `src/widgets/builtin/spatial/*.tsx` (79 direct imports)
  - Issue: Direct store imports break isolation
  - Fix: Pass data via props/context or widget protocol
  - Effort: 8-12 hrs

- [ ] **WIDGET-003**: Unify widget communication patterns
  - Issue: 3 conflicting patterns (Pipeline, EventBus, Store)
  - Fix: Document when to use each, deprecate direct store access
  - Effort: 4-6 hrs

- [ ] **WIDGET-004**: Add logging for silent event drops
  - File: `src/runtime/EventBus.ts:97`
  - Issue: Events silently dropped without logging
  - Fix: Add debug logging for dropped events
  - Effort: 1 hr

### Database Improvements

- [ ] **DB-001**: Consolidate schema management
  - Issue: Supabase migrations + Prisma schema drift
  - Fix: Choose single source of truth (recommend Prisma)
  - Effort: 8-12 hrs

- [ ] **DB-002**: Add transactions to related writes
  - Files: `server/services/*.ts`
  - Issue: Widget creation + canvas version update not atomic
  - Fix: Wrap in `db.$transaction()`
  - Effort: 4-6 hrs

- [ ] **DB-003**: Replace delete+reinsert with upsert
  - File: `src/services/canvasManagerModule/supabaseOperations.ts:22`
  - Issue: Full delete+insert of widgets on save
  - Fix: Use upsert for idempotency
  - Effort: 3-4 hrs

- [ ] **DB-004**: Add counter reconciliation process
  - Issue: Denormalized counts can drift
  - Fix: Add scheduled job to recalculate counts
  - Effort: 4-6 hrs

### Performance Optimizations

- [ ] **PERF-004**: Add React.memo to large components
  - Priority files:
    - [ ] `WidgetCardV2.tsx` (grid of 100+ cards)
    - [ ] `UserProfilePage.tsx`
    - [ ] `LibraryPipelinesTab.tsx`
  - Effort: 2-3 hrs

- [ ] **PERF-005**: Implement lazy loading for pages
  - Files: Marketplace, Gallery, Profile pages
  - Fix: Use React.lazy() with Suspense
  - Effort: 2-3 hrs

- [ ] **PERF-006**: Reduce spread operations in hot paths
  - File: `src/state/usePresenceStore.ts:267, 285, 286`
  - Issue: Full Map copy on every cursor update
  - Fix: Use Immer or structural sharing
  - Effort: 3-4 hrs

- [ ] **PERF-007**: Remove console.log from render paths
  - Files: `src/components/spatial/*.tsx` (214 instances)
  - Fix: Gate behind `import.meta.env.DEV`
  - Effort: 2-3 hrs

### Error Handling

- [ ] **ERR-001**: Add context to Supabase error returns
  - File: `src/services/canvasManagerModule/supabaseOperations.ts`
  - Issue: Returns `false` without error context
  - Fix: Return error object with code and message
  - Effort: 2-3 hrs

- [ ] **ERR-002**: Add circuit breaker for failing widgets
  - File: `src/runtime/WidgetSandboxHost.ts`
  - Issue: Broken widgets stay broken
  - Fix: Track failures, disable after threshold
  - Effort: 3-4 hrs

- [ ] **ERR-003**: Add localStorage quota monitoring
  - File: `src/state/useWidgetStateStore.ts`
  - Issue: Silent failure when quota exceeded
  - Fix: Check quota, warn user, implement cleanup
  - Effort: 2-3 hrs

---

## Low Priority (Ongoing Improvements)

### Documentation

- [ ] **DOC-001**: Document widget protocol
  - Create: `docs/WIDGET_PROTOCOL.md`
  - Cover: Lifecycle, events, ports, capabilities
  - Effort: 4-6 hrs

- [ ] **DOC-002**: Document state store boundaries
  - Create: `docs/STATE_ARCHITECTURE.md`
  - Cover: What each store owns, relationships
  - Effort: 3-4 hrs

- [ ] **DOC-003**: Document communication patterns
  - Create: `docs/WIDGET_COMMUNICATION.md`
  - Cover: When to use Pipeline vs EventBus vs Props
  - Effort: 2-3 hrs

- [ ] **DOC-004**: Add JSDoc to public APIs
  - Priority: Runtime, Services, Stores
  - Effort: 6-8 hrs

### Code Consolidation

- [ ] **CONS-001**: Consolidate AI generators
  - Files: `widgetGenerator.ts`, `enhancedAIGenerator.ts`, `widget-generator-v2/`
  - Fix: Single system with clear versioning
  - Effort: 8-12 hrs

- [ ] **CONS-002**: Centralize Map serialization
  - Files: 4 stores with duplicate code
  - Fix: All use `canvasStore/serialization.ts`
  - Effort: 2-3 hrs

- [ ] **CONS-003**: Standardize widget export patterns
  - Issue: 3 different patterns (standard, spatial, game)
  - Fix: Single consistent pattern
  - Effort: 4-6 hrs

### Testing Improvements

- [ ] **TEST-006**: Add widget protocol compliance tests
  - Test: All widgets follow lifecycle contract
  - Effort: 4-6 hrs

- [ ] **TEST-007**: Add store interaction tests
  - Test: Cross-store operations work correctly
  - Effort: 4-6 hrs

- [ ] **TEST-008**: Replace diagnostic E2E tests with feature tests
  - Issue: 50+ skipped tests, diagnostic focus
  - Fix: Write proper user journey tests
  - Effort: 8-12 hrs

- [ ] **TEST-009**: Add API contract tests
  - Test: Frontend ↔ Backend schema compatibility
  - Effort: 4-6 hrs

### DevOps

- [ ] **OPS-001**: Add npm audit to CI
  - Fix: Automated dependency scanning
  - Effort: 1-2 hrs

- [ ] **OPS-002**: Add Docker support
  - Create: `Dockerfile`, `docker-compose.yml`
  - Effort: 4-6 hrs

- [ ] **OPS-003**: Resolve peer dependency conflict
  - Issue: `three-mesh-bvh` version conflict
  - Fix: Update deps or replace `@iwsdk/locomotor`
  - Effort: 2-4 hrs

---

## Progress Tracking

### Weekly Goals

**Week 1: Security & Memory**
- [ ] SEC-001 through SEC-007 (XSS fixes)
- [ ] MEM-001 through MEM-004 (Memory leaks)
- Target: +8 points to Security score

**Week 2: Critical Tests & Performance**
- [ ] TEST-001, TEST-002 (Social, Widget lifecycle)
- [ ] PERF-001, PERF-002 (Algorithm fixes)
- Target: +10 points to Test Coverage

**Week 3: State Management**
- [ ] STATE-001 through STATE-005
- Target: +10 points to State Architecture

**Week 4: File Size & Types**
- [ ] SIZE-001 through SIZE-004
- [ ] TYPE-001, TYPE-002
- Target: +15 points to File Size, +10 to Type Safety

### Completion Metrics

| Week | Target Score | Actual Score | Items Completed |
|------|--------------|--------------|-----------------|
| 0 | 62.4 | 62.4 | 0/70 |
| 1 | 68 | | /70 |
| 2 | 72 | | /70 |
| 3 | 76 | | /70 |
| 4 | 80 | | /70 |

---

## Notes

### Before Starting Any Task
1. Create a feature branch: `git checkout -b fix/TASK-ID`
2. Write or update tests first (where applicable)
3. Make the fix
4. Run `npm run test:unit` and `npm run lint`
5. Create PR with reference to this task ID

### Definition of Done
- [ ] Code change implemented
- [ ] Tests passing (or added if missing)
- [ ] No new TypeScript errors
- [ ] No new ESLint warnings
- [ ] PR reviewed and merged

### Resources
- [Zustand Best Practices](https://docs.pmnd.rs/zustand/guides/practice-with-no-store-actions)
- [React Three Fiber Performance](https://docs.pmnd.rs/react-three-fiber/advanced/scaling-performance)
- [DOMPurify Configuration](https://github.com/cure53/DOMPurify#can-i-configure-dompurify)
- [OWASP XSS Prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html)
