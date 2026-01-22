# StickerNest V4 - Remediation To-Do List

**Created:** 2026-01-21
**Target Architecture Score:** 80/100 (from 62.4/100)

---

## Quick Reference

| Phase | Focus | Duration | Tasks |
|-------|-------|----------|-------|
| Phase 1 | Security (XSS fixes) | Week 1-2 | 15 tasks |
| Phase 2 | Code Quality (Refactoring) | Week 3-5 | 18 tasks |
| Phase 3 | Architecture (Store consolidation) | Week 6-10 | 12 tasks |

---

## Phase 1: Security (CRITICAL) - Week 1-2

### 1.1 Create Sanitization Utility
- [ ] **[P0] Create `src/utils/sanitization.ts`**
  - [ ] `escapeHtml(text: string): string` - HTML entity encoding
  - [ ] `sanitizeHtml(html: string): string` - DOMPurify wrapper
  - [ ] `sanitizeSvg(svg: string): string` - SVG-specific sanitization
  - [ ] `sanitizeUrl(url: string): string` - URL validation
  - [ ] `sanitizeImageSrc(src: string): string` - Image source validation
  - [ ] Export types for sanitization options
  - **Reference:** Extract pattern from `src/components/CanvasBackground.tsx:339-349`
  - **Complexity:** Medium

### 1.2 Fix Critical Widget XSS Vulnerabilities

#### 1.2.1 HaloDocumentWidget.ts (14 innerHTML usages)
- [ ] **[P0] Audit all innerHTML in `src/widgets/builtin/halo/HaloDocumentWidget.ts`**
  - [ ] Line 179: `contentEl.innerHTML` - sanitize document content
  - [ ] Lines with OCR/speech-to-text results - sanitize external data
  - [ ] Replace template literals with sanitized interpolation
  - **Complexity:** Large

#### 1.2.2 StorefrontLayoutWidget.ts (9 innerHTML usages)
- [ ] **[P0] Fix XSS in `src/widgets/builtin/commerce/StorefrontLayoutWidget.ts`**
  - [ ] Line 875: `elements.socialLinks.innerHTML`
  - [ ] Lines 892-896: `elements.productGrid.innerHTML` - product data
  - [ ] Lines 917-925: `elements.cartItems.innerHTML` - cart data
  - [ ] Lines 940-944: `elements.ordersList.innerHTML` - order data
  - [ ] Line 1003: `elements.checkoutSummary.innerHTML`
  - [ ] Line 1043: Error state innerHTML
  - **Complexity:** Large

#### 1.2.3 NotesWidget.ts (10 innerHTML usages)
- [ ] **[P0] Fix XSS in `src/widgets/builtin/NotesWidget.ts`**
  - [ ] Line 179: `contentEl.innerHTML` - document content
  - [ ] Sanitize on both save and restore operations
  - **Complexity:** Medium

#### 1.2.4 MySpaceProfileWidget.ts (4 innerHTML usages)
- [ ] **[P1] Fix XSS in `src/widgets/builtin/myspace/MySpaceProfileWidget.ts`**
  - [ ] Line 409: Avatar URL injection - use sanitizeUrl()
  - [ ] Line 411: Initials span
  - [ ] Line 424: `aboutMe.innerHTML` - user bio
  - [ ] Line 429: `whoIdLikeToMeet.innerHTML` - user content
  - **Complexity:** Small

#### 1.2.5 ShapeToolWidgetV2.ts (5 innerHTML usages)
- [ ] **[P1] Fix XSS in `src/widgets/builtin/ShapeToolWidgetV2.ts`**
  - [ ] Review all innerHTML for shape preview rendering
  - [ ] SVG attribute injection prevention
  - **Complexity:** Medium

#### 1.2.6 UserCardWidget.ts (1 innerHTML usage)
- [ ] **[P1] Fix XSS in `src/widgets/builtin/social/UserCardWidget.ts`**
  - [ ] Line 419: Avatar URL - use sanitizeUrl()
  - **Complexity:** Small

### 1.3 Fix React Component XSS

- [ ] **[P1] Review `src/components/AISidebar/CodeEditor.tsx`**
  - [ ] Line 240: dangerouslySetInnerHTML - verify highlightCode() escapes properly
  - **Complexity:** Small

- [ ] **[P1] Review `src/components/WidgetGenerator2/tabs/CodeOutput.tsx`**
  - [ ] Line 219: dangerouslySetInnerHTML
  - **Complexity:** Small

- [ ] **[P1] Review `src/components/spatial/widgets/VRWidgetTexture.tsx`**
  - [ ] Line 342: dangerouslySetInnerHTML
  - **Complexity:** Small

- [ ] **[P2] Extract sanitizeSvg from CanvasBackground.tsx to shared utility**
  - [ ] Move `src/components/CanvasBackground.tsx:339-349` to sanitization.ts
  - [ ] Update CanvasBackground.tsx to import from utility
  - **Complexity:** Small

### 1.4 Audit Remaining innerHTML Usages

- [ ] **[P2] Audit 75+ remaining files with innerHTML**
  - [ ] Run grep for all innerHTML assignments
  - [ ] Categorize by risk (user input vs static content)
  - [ ] Create sub-tasks for each high-risk file
  - **Complexity:** Large

---

## Phase 2: Code Quality - Week 3-5

### 2.1 TypeScript Strict Mode

- [ ] **[P1] Enable noUnusedLocals/noUnusedParameters**
  - [ ] Run `tsc --noEmit --noUnusedLocals --noUnusedParameters` to get error list
  - [ ] Fix errors in `src/utils/` (~50 errors estimated)
  - [ ] Fix errors in `src/types/` (~30 errors estimated)
  - [ ] Fix errors in `src/state/` (~100 errors estimated)
  - [ ] Fix errors in `src/services/` (~80 errors estimated)
  - [ ] Fix errors in `src/components/` (~120 errors estimated)
  - [ ] Fix errors in `src/widgets/` (~100 errors estimated)
  - [ ] Update `tsconfig.json` to enable flags
  - **File:** `tsconfig.json` lines 26-28
  - **Complexity:** Large (~483 errors)

### 2.2 Refactor Large Files - Priority 1 (Over 1500 lines)

#### 2.2.1 CompanionWidget.tsx (2,014 lines)
- [ ] **[P1] Refactor `src/widgets/builtin/spatial/Companion/CompanionWidget.tsx`**
  - [ ] Create `CompanionBehaviors.ts` (~300 lines) - movement, follow, wander
  - [ ] Create `CompanionAnimations.ts` (~200 lines) - animation state
  - [ ] Create `CompanionPhysics.ts` (~300 lines) - collision, obstacles
  - [ ] Create `CompanionEmotions.ts` (~200 lines) - emotion system
  - [ ] Create `constants.ts` (~100 lines) - extract constants
  - [ ] Create `types.ts` (~100 lines) - extract types
  - [ ] Update main component to import modules
  - [ ] Create `index.ts` for re-exports
  - **Target:** Main file ~400 lines
  - **Complexity:** Large

#### 2.2.2 ShapeToolWidgetV2.ts (1,551 lines)
- [ ] **[P1] Refactor `src/widgets/builtin/ShapeToolWidgetV2.ts`**
  - [ ] Extract CSS to `ShapeToolStyles.ts` constant
  - [ ] Extract JavaScript logic sections
  - [ ] Consider HTML template file approach
  - **Complexity:** Large

#### 2.2.3 CanvasPage.tsx (1,511 lines)
- [ ] **[P1] Refactor `src/pages/CanvasPage.tsx`**
  - [ ] Create `CanvasPage/` directory structure
  - [ ] Extract `CanvasPageHeader.tsx` (~150 lines)
  - [ ] Extract `CanvasPageSidebars.tsx` (~200 lines)
  - [ ] Extract `CanvasPagePanels.tsx` (~200 lines)
  - [ ] Extract `CanvasPageDialogs.tsx` (~150 lines)
  - [ ] Extract `CanvasPageMobile.tsx` (~150 lines)
  - [ ] Create `useCanvasPageState.ts` hook (~200 lines)
  - [ ] Create `types.ts` for props/types
  - [ ] Create `index.ts` for re-exports
  - **Target:** Main file ~300 lines
  - **Complexity:** Large

#### 2.2.4 enhancedAIGenerator.ts (1,455 lines)
- [ ] **[P2] Refactor `src/services/enhancedAIGenerator.ts`**
  - [ ] Create `enhanced-ai-generator/` directory
  - [ ] Extract `types.ts` (~150 lines)
  - [ ] Extract `imageAnalysis.ts` (~200 lines)
  - [ ] Extract `styleGallery.ts` (~200 lines)
  - [ ] Extract `skeletonWorkflow.ts` (~200 lines)
  - [ ] Extract `refinementLoop.ts` (~200 lines)
  - [ ] Extract `capabilityMapper.ts` (~150 lines)
  - [ ] Extract `prompts.ts` (~100 lines)
  - [ ] Create `index.ts` main orchestrator
  - **Target:** Main file ~200 lines
  - **Complexity:** Large

### 2.3 Refactor Large Files - Priority 2 (1200-1500 lines)

- [ ] **[P2] Refactor `src/pages/UserProfilePage.tsx` (1,438 lines)**
  - [ ] Extract state management hook
  - [ ] Extract UI components
  - **Complexity:** Medium

- [ ] **[P2] Refactor `src/pages/LandingPage.tsx` (1,429 lines)**
  - [ ] Evaluate consolidation with CanvasPage
  - [ ] Extract shared functionality
  - **Complexity:** Medium

- [ ] **[P2] Refactor `src/gameObjects/components/EntityComponents.ts` (1,406 lines)**
  - [ ] Split by entity type
  - [ ] Keep base class in main file
  - **Complexity:** Medium

- [ ] **[P2] Refactor `src/widgets/builtin/ImageToolWidgetV2.ts` (1,404 lines)**
  - [ ] Same pattern as ShapeToolWidgetV2
  - **Complexity:** Medium

- [ ] **[P2] Refactor `src/runtime/WidgetSandboxHost.ts` (1,393 lines)**
  - [ ] Extract messaging logic
  - [ ] Extract API layer
  - [ ] Extract lifecycle management
  - **Complexity:** Medium

- [ ] **[P3] Refactor `src/widgets/builtin/JitsiMeetWidget.ts` (1,312 lines)**
  - **Complexity:** Medium

- [ ] **[P3] Refactor `src/widgets/builtin/commerce/StorefrontLayoutWidget.ts` (1,266 lines)**
  - **Complexity:** Medium

- [ ] **[P3] Refactor `src/ai/providers/ModelRegistry.ts` (1,243 lines)**
  - **Complexity:** Medium

- [ ] **[P3] Refactor `src/widgets/builtin/LiveTextEditorWidget.ts` (1,233 lines)**
  - **Complexity:** Medium

- [ ] **[P3] Review `src/types/domain.ts` (1,223 lines)**
  - [ ] Split into domain-specific type files if needed
  - **Complexity:** Small (types are OK to be large)

---

## Phase 3: Architecture (Store Consolidation) - Week 6-10

### 3.1 Canvas Stores (8 → 3)

- [ ] **[P2] Consolidate Canvas stores**
  - [ ] Create `useCanvasCoreStore.ts` - viewport, pan, zoom, mode
  - [ ] Create `useCanvasEntitiesStore.ts` - widgets, stickers, layers, groups
  - [ ] Create `useCanvasEditingStore.ts` - selection, transform, history, clipboard
  - [ ] Add backward-compatible aliases in `index.ts`
  - [ ] Migrate consumers incrementally
  - [ ] Deprecate old stores
  - [ ] Delete old stores after migration period

**Current stores to consolidate:**
- `useCanvasStore.ts`
- `useCanvasExtendedStore.ts` (872 lines)
- `useCanvasEntityStore.ts` (1,166 lines)
- `useCanvasHistoryStore.ts`
- `useCanvasRouterStore.ts`
- `useCanvasAppearanceStore.ts`
- `useSelectionStore.ts`
- `useTransformStore.ts`

**Complexity:** Large

### 3.2 Settings Stores (8 → 2)

- [ ] **[P2] Consolidate Settings stores**
  - [ ] Create `useAppearanceStore.ts` - theme, skin, grid, viewport mode
  - [ ] Create `usePreferencesStore.ts` - API keys, shortcuts, haptics
  - [ ] Migrate consumers
  - [ ] Deprecate and delete old stores

**Current stores:**
- `useThemeStore.ts` (617 lines)
- `useSkinStore.ts`
- `useApiSettingsStore.ts`
- `useKeyboardShortcutsStore.ts`
- `useHapticPreferencesStore.ts`
- `useDevicePreviewStore.ts`
- `useGridStore.ts`
- `useViewportModeStore.ts`

**Complexity:** Medium

### 3.3 Social Stores (7 → 2)

- [ ] **[P2] Consolidate Social stores**
  - [ ] Create `useSocialGraphStore.ts` - following, followers, presence, blocks
  - [ ] Create `useSocialContentStore.ts` - feed, DMs, comments, notifications
  - [ ] Migrate consumers
  - [ ] Deprecate and delete old stores

**Current stores:**
- `useSocialStore.ts` (730 lines)
- `useFeedStore.ts` (711 lines)
- `useFollowStore.ts`
- `useDirectMessageStore.ts` (704 lines)
- `usePresenceStore.ts` (694 lines)
- `useCommentsStore.ts` (632 lines)
- `usePublicProfileStore.ts`

**Complexity:** Large

### 3.4 UI/Layout Stores (8 → 4)

- [ ] **[P2] Split useLibraryStore (936 lines, 30+ fields)**
  - [ ] Create `useLibraryCoreStore.ts` - tabs, search, filters
  - [ ] Create `useLibraryContentStore.ts` - widgets, stickers, pipelines
  - [ ] Keep usage tracking in separate module
  - [ ] Migrate consumers

- [ ] **[P3] Consolidate remaining UI stores**
  - [ ] Create `usePanelLayoutStore.ts`
  - [ ] Review and merge tab/panel stores
  - [ ] Migrate consumers

**Current stores:**
- `usePanelsStore.ts` (932 lines)
- `useLibraryStore.ts` (936 lines) - **PRIORITY SPLIT**
- `usePropertiesDockerStore.ts`
- `useDatabaseManagerStore.ts`
- `useLayerStore.ts` (544 lines)
- `useTabsStore.ts`
- `useFullscreenPreviewStore.ts`
- `useLandingStore.ts`

**Complexity:** Large

### 3.5 Spatial Stores (5 → 2)

- [ ] **[P3] Consolidate Spatial stores**
  - [ ] Create `useSpatialCoreStore.ts` - mode, environment, stickers
  - [ ] Create `useSpatialPhysicsStore.ts` - collision, VR tools
  - [ ] Migrate consumers

**Current stores:**
- `useSpatialModeStore.ts` (609 lines)
- `useSpatialEnvironmentStore.ts` (891 lines)
- `useSpatialStickerStore.ts` (594 lines)
- `useCollisionStore.ts` (660 lines)
- `useVRToolHubStore.ts`

**Complexity:** Medium

### 3.6 AI Stores (5 → 2)

- [ ] **[P3] Consolidate AI stores**
  - [ ] Create `useAILearningStore.ts` - reflection, memory, prompts
  - [ ] Create `useAIGenerationStore.ts` - metrics, robot AI
  - [ ] Migrate consumers

**Current stores:**
- `useAIReflectionStore.ts` (526 lines)
- `useAIMemoryStore.ts`
- `usePromptVersionStore.ts` (663 lines)
- `useGenerationMetricsStore.ts` (577 lines)
- `useRobotAIStore.ts`

**Complexity:** Medium

### 3.7 Data Stores (6 → 2-3)

- [ ] **[P3] Consolidate Data stores**
  - [ ] Keep `useAssetStore.ts` - add vault/collections
  - [ ] Create `useSchemaStore.ts` - registry, data API
  - [ ] Keep `useDocumentStore.ts` for Halo
  - [ ] Migrate consumers

**Current stores:**
- `useAssetStore.ts` (543 lines)
- `useContentVaultStore.ts` (600 lines)
- `useSchemaRegistryStore.ts`
- `useDataAPIStore.ts`
- `useHaloDocumentStore.ts` (602 lines)
- `useCollectionsStore.ts`

**Complexity:** Medium

---

## Phase 4: Testing & Documentation - Ongoing

### 4.1 Security Tests

- [ ] **[P1] Add tests for sanitization utility**
  - [ ] Test escapeHtml with XSS payloads
  - [ ] Test sanitizeUrl with javascript: URLs
  - [ ] Test sanitizeSvg with script tags
  - **Complexity:** Medium

### 4.2 Integration Tests

- [ ] **[P2] Add tests for refactored components**
  - [ ] Test CompanionWidget after split
  - [ ] Test CanvasPage after split
  - **Complexity:** Medium

### 4.3 Store Migration Tests

- [ ] **[P2] Add tests for consolidated stores**
  - [ ] Test backward compatibility aliases
  - [ ] Test state persistence after migration
  - **Complexity:** Medium

---

## Summary Checklist

### Phase 1: Security (15 tasks)
- [ ] 1.1 Create sanitization utility (1 task)
- [ ] 1.2 Fix widget XSS (6 tasks)
- [ ] 1.3 Fix React XSS (4 tasks)
- [ ] 1.4 Audit remaining innerHTML (1 task)

### Phase 2: Code Quality (18 tasks)
- [ ] 2.1 TypeScript strict mode (1 task)
- [ ] 2.2 Refactor Priority 1 files (4 tasks)
- [ ] 2.3 Refactor Priority 2 files (10 tasks)

### Phase 3: Architecture (12 tasks)
- [ ] 3.1 Canvas stores (1 task)
- [ ] 3.2 Settings stores (1 task)
- [ ] 3.3 Social stores (1 task)
- [ ] 3.4 UI/Layout stores (2 tasks)
- [ ] 3.5 Spatial stores (1 task)
- [ ] 3.6 AI stores (1 task)
- [ ] 3.7 Data stores (1 task)

### Phase 4: Testing (3 tasks)
- [ ] 4.1 Security tests
- [ ] 4.2 Integration tests
- [ ] 4.3 Store migration tests

**Total: 48 tasks**

---

## Priority Legend

| Priority | Meaning | Timeline |
|----------|---------|----------|
| P0 | Critical security issue | Immediate |
| P1 | High priority | Week 1-2 |
| P2 | Medium priority | Week 3-5 |
| P3 | Lower priority | Week 6-10 |

## Complexity Legend

| Complexity | Estimated Effort |
|------------|------------------|
| Small | 1-2 hours |
| Medium | 2-8 hours |
| Large | 1-3 days |
