# Widget Lab Roadmap

> Comprehensive plan for completing the Widget Lab feature set

## Executive Summary

The Widget Lab has solid foundations for visualization and pipeline management, but lacks critical testing automation, validation tooling, and publishing workflows. This roadmap organizes remaining work into 4 phases over an estimated timeline.

---

## Phase 1: Core Testing Infrastructure

**Goal:** Enable developers to test widgets thoroughly before deployment

### 1.1 Lifecycle Hook Testing UI
- [ ] Create `LifecycleTestPanel` component
  - [ ] Add "Test Lifecycle" button in Inspector
  - [ ] Display lifecycle hook sequence visualization
  - [ ] Show timing information for each hook
  - [ ] Highlight hooks that throw errors
- [ ] Implement lifecycle test runner service
  - [ ] Create `LifecycleTestService.ts` in `/src/widget-lab/services/`
  - [ ] Add `testOnMount()` - verify mount completes without error
  - [ ] Add `testOnDestroy()` - verify cleanup happens properly
  - [ ] Add `testOnDataChange()` - verify data reactivity
  - [ ] Add `testSequence()` - verify mount→dataChange→destroy order
- [ ] Add lifecycle event inspection
  - [ ] Hook into widget lifecycle in sandbox
  - [ ] Log lifecycle events to Debug Console
  - [ ] Add "Lifecycle" tab to Debug Console

### 1.2 Event Simulation/Injection UI
- [ ] Create `EventSimulatorPanel` component
  - [ ] Add to Inspector as new tab "Events"
  - [ ] List all registered event handlers for selected widget
  - [ ] Add "Trigger" button for each event type
- [ ] Implement mock event injection
  - [ ] Create `EventSimulatorService.ts`
  - [ ] Add `simulateClick(target, options)` method
  - [ ] Add `simulateHover(target, options)` method
  - [ ] Add `simulateKeyboard(target, key, modifiers)` method
  - [ ] Add `simulateCustomEvent(eventName, payload)` method
- [ ] Build event payload editor
  - [ ] JSON editor for custom payloads
  - [ ] Preset payloads for common events
  - [ ] Payload history for re-testing
- [ ] Add rapid-fire/stress test mode
  - [ ] Configure event frequency (events/second)
  - [ ] Configure event count
  - [ ] Show dropped event detection

### 1.3 Data Binding Test Scenarios
- [ ] Create `DataBindingTestPanel` component
  - [ ] Add to Inspector "Bindings" tab as sub-section
  - [ ] Show current data binding configuration
  - [ ] Display validation status for each binding
- [ ] Implement test scenario presets
  - [ ] "Empty Data" - inject `[]` or `null`
  - [ ] "Single Record" - inject minimal valid data
  - [ ] "Large Dataset" - inject 1000+ records
  - [ ] "Missing Fields" - inject data with `undefined` values
  - [ ] "Type Mismatch" - inject wrong types (string for number, etc.)
  - [ ] "Unicode/Special Chars" - test i18n handling
- [ ] Add mock data injection UI
  - [ ] Create `MockDataEditor` component
  - [ ] JSON editor with schema validation
  - [ ] "Generate Sample Data" from schema
  - [ ] Import from JSON file
- [ ] Implement live data update testing
  - [ ] "Simulate Update" button
  - [ ] Configurable update frequency
  - [ ] Track widget re-render count

---

## Phase 2: Hierarchy & Prefab Testing

**Goal:** Validate parent-child relationships and pre-configured widget groups

### 2.1 Hierarchy Testing Tools
- [ ] Create `HierarchyTestPanel` component
  - [ ] Add button in Outliner context menu: "Run Hierarchy Tests"
  - [ ] Display hierarchy test results inline
  - [ ] Highlight failing relationships in Node Graph
- [ ] Implement transform inheritance tests
  - [ ] Create `HierarchyTestService.ts`
  - [ ] Add `testMoveParent()` - verify children follow
  - [ ] Add `testRotateParent()` - verify local space rotation
  - [ ] Add `testScaleParent()` - verify proportional scaling
  - [ ] Add `testVisibilityInheritance()` - verify hiding cascades
- [ ] Implement lifecycle coordination tests
  - [ ] Add `testDestroyParent()` - verify children cleanup
  - [ ] Add `testMountOrder()` - verify parent mounts first
  - [ ] Add `testUnmountOrder()` - verify children unmount first
- [ ] Implement reparenting tests
  - [ ] Add `testReparent()` - verify transform updates
  - [ ] Add `testOrphanPrevention()` - verify no orphaned children
- [ ] Add event bubbling tests
  - [ ] Add `testEventBubbling()` - verify events reach parent
  - [ ] Add `testEventStopping()` - verify stopPropagation works

### 2.2 Prefab Testing Framework
- [ ] Create `PrefabTestPanel` component
  - [ ] List available prefabs
  - [ ] "Test Prefab" button for each
  - [ ] Show prefab composition diagram
- [ ] Implement prefab test runner
  - [ ] Create `PrefabTestService.ts`
  - [ ] Add `loadPrefab(prefabDefinition)` method
  - [ ] Add `testPrefabIntegrity()` - verify all widgets present
  - [ ] Add `testPrefabPipelines()` - verify internal connections
  - [ ] Add `testPrefabConfiguration()` - verify default values
- [ ] Add prefab snapshot testing
  - [ ] Capture prefab state as JSON snapshot
  - [ ] Compare snapshots across versions
  - [ ] Visual diff for prefab changes

### 2.3 Z-Index and Stacking Tests
- [ ] Add `testZIndexOrder()` - verify stacking order
- [ ] Add visual z-index debugger overlay
- [ ] Add "Bring to Front" / "Send to Back" test actions

---

## Phase 3: Protocol Compliance & Validation

**Goal:** Ensure widgets meet all quality and protocol standards

### 3.1 Protocol Compliance Checker
- [ ] Create `ProtocolCompliancePanel` component
  - [ ] Add as new tab in Inspector: "Compliance"
  - [ ] Show pass/fail status for each check
  - [ ] Link to documentation for failed checks
- [ ] Implement compliance validation service
  - [ ] Create `ProtocolComplianceService.ts`
  - [ ] Add manifest validation
    - [ ] Check `id` field present and valid format
    - [ ] Check `name` field present
    - [ ] Check `version` field follows semver
    - [ ] Check `kind` field is valid widget type
  - [ ] Add data binding validation
    - [ ] Check `requiredFields` declared
    - [ ] Check `optionalFields` declared
    - [ ] Verify data/view separation (no embedded storage)
  - [ ] Add pipeline I/O validation
    - [ ] Check input ports declared with types
    - [ ] Check output ports declared with types
    - [ ] Verify event naming conventions
  - [ ] Add lifecycle validation
    - [ ] Check required hooks implemented
    - [ ] Verify hooks don't throw unhandled errors
  - [ ] Add state persistence validation
    - [ ] Verify state is UI-only (no data storage)
    - [ ] Check no direct localStorage access

### 3.2 Theme Token Audit
- [ ] Create `ThemeAuditPanel` component
  - [ ] Show list of all style declarations
  - [ ] Flag hardcoded colors (hex, rgb, hsl)
  - [ ] Flag hardcoded font sizes
  - [ ] Flag hardcoded spacing values
- [ ] Implement theme audit service
  - [ ] Create `ThemeAuditService.ts`
  - [ ] Parse widget CSS/styles
  - [ ] Detect non-token values
  - [ ] Suggest token replacements
- [ ] Add theme switching preview
  - [ ] Toggle light/dark mode in preview
  - [ ] Custom theme injection for testing
  - [ ] Side-by-side theme comparison

### 3.3 File Size & Complexity Validation
- [ ] Add file size checker
  - [ ] Warn if widget file > 500 lines
  - [ ] Suggest modularization strategies
- [ ] Add complexity metrics
  - [ ] Cyclomatic complexity per function
  - [ ] Dependency count
  - [ ] Bundle size estimation

### 3.4 Accessibility Validation
- [ ] Create `AccessibilityPanel` component
  - [ ] Run automated a11y checks
  - [ ] Show WCAG compliance level
  - [ ] List actionable fixes
- [ ] Implement accessibility tests
  - [ ] Create `AccessibilityTestService.ts`
  - [ ] Add keyboard navigation test
  - [ ] Add focus management test
  - [ ] Add ARIA attribute validation
  - [ ] Add color contrast check
  - [ ] Add screen reader compatibility check

---

## Phase 4: Publishing & Marketplace Workflows

**Goal:** Prepare widgets for release to Widgitte marketplace

### 4.1 Publishing Readiness Checks
- [ ] Create `PublishReadinessPanel` component
  - [ ] Show comprehensive pre-publish checklist
  - [ ] Block publish if critical issues exist
  - [ ] Show warnings for recommended improvements
- [ ] Implement readiness validation
  - [ ] Create `PublishReadinessService.ts`
  - [ ] Run all compliance checks
  - [ ] Verify all tests pass
  - [ ] Check documentation completeness
  - [ ] Validate asset bundling
  - [ ] Check license declaration

### 4.2 Versioning Guidance
- [ ] Create `VersioningPanel` component
  - [ ] Show current version
  - [ ] Analyze changes since last version
  - [ ] Suggest version bump (major/minor/patch)
- [ ] Implement version analysis
  - [ ] Create `VersioningService.ts`
  - [ ] Detect breaking changes → suggest major bump
  - [ ] Detect new features → suggest minor bump
  - [ ] Detect bug fixes only → suggest patch bump
  - [ ] Generate changelog from commits

### 4.3 Test Report Generation
- [ ] Create report generator service
  - [ ] Create `TestReportService.ts`
  - [ ] Generate Widget Test Report format
  - [ ] Generate Hierarchy Test Report format
  - [ ] Generate Pipeline Test Report format
- [ ] Add report export options
  - [ ] Export as Markdown
  - [ ] Export as JSON
  - [ ] Export as PDF (optional)
- [ ] Add report history
  - [ ] Store reports per widget version
  - [ ] Compare reports across versions
  - [ ] Track improvement over time

### 4.4 Marketplace Preview
- [ ] Create `MarketplacePreviewPanel` component
  - [ ] Show how widget will appear in Widgitte
  - [ ] Preview widget card
  - [ ] Preview detail page
  - [ ] Preview screenshots/demo
- [ ] Add marketplace metadata editor
  - [ ] Description (short & long)
  - [ ] Tags/categories
  - [ ] Screenshots upload
  - [ ] Demo canvas configuration

### 4.5 Packaging Validation
- [ ] Create `PackagingPanel` component
  - [ ] Show bundle contents
  - [ ] Validate all assets included
  - [ ] Check for missing dependencies
- [ ] Implement packaging service
  - [ ] Create `PackagingService.ts`
  - [ ] Bundle widget code
  - [ ] Bundle required assets
  - [ ] Generate manifest
  - [ ] Create distributable package

---

## Phase 5: Advanced Features (Future)

**Goal:** Enhanced developer experience and collaboration

### 5.1 Performance Profiling
- [ ] Add render time tracking
- [ ] Add memory usage monitoring
- [ ] Add bundle size analysis
- [ ] Create performance recommendations

### 5.2 Automated Test Generation
- [ ] Generate tests from widget definition
- [ ] Generate edge case tests automatically
- [ ] Generate regression tests from bug reports

### 5.3 Widget Version Diffing
- [ ] Visual diff between widget versions
- [ ] Code diff with syntax highlighting
- [ ] Breaking change detection

### 5.4 Collaborative Lab Sessions
- [ ] Multi-user lab editing
- [ ] Real-time cursor sharing
- [ ] Shared test results
- [ ] Team review workflow

### 5.5 Marketplace Integration
- [ ] Direct publish to Widgitte
- [ ] Update existing widgets
- [ ] Download usage statistics
- [ ] Respond to user reviews

---

## Implementation Priority Matrix

| Feature | Impact | Effort | Priority |
|---------|--------|--------|----------|
| Lifecycle Hook Testing | High | Medium | P0 |
| Event Simulation UI | High | Medium | P0 |
| Data Binding Test Scenarios | High | Low | P0 |
| Protocol Compliance Checker | High | Medium | P1 |
| Hierarchy Testing Tools | Medium | Medium | P1 |
| Theme Token Audit | Medium | Low | P1 |
| Test Report Generation | Medium | Low | P1 |
| Publishing Readiness Checks | High | Medium | P2 |
| Prefab Testing Framework | Medium | Medium | P2 |
| Accessibility Validation | Medium | Medium | P2 |
| Versioning Guidance | Low | Low | P2 |
| Marketplace Preview | Low | Medium | P3 |
| Performance Profiling | Medium | High | P3 |
| Automated Test Generation | High | High | P3 |

---

## File Structure for New Components

```
src/widget-lab/
├── components/
│   └── v2/
│       ├── testing/
│       │   ├── LifecycleTestPanel.tsx
│       │   ├── EventSimulatorPanel.tsx
│       │   ├── DataBindingTestPanel.tsx
│       │   ├── HierarchyTestPanel.tsx
│       │   ├── PrefabTestPanel.tsx
│       │   └── MockDataEditor.tsx
│       ├── validation/
│       │   ├── ProtocolCompliancePanel.tsx
│       │   ├── ThemeAuditPanel.tsx
│       │   ├── AccessibilityPanel.tsx
│       │   └── ValidationChecklistPanel.tsx
│       └── publishing/
│           ├── PublishReadinessPanel.tsx
│           ├── VersioningPanel.tsx
│           ├── MarketplacePreviewPanel.tsx
│           └── PackagingPanel.tsx
├── services/
│   ├── LifecycleTestService.ts
│   ├── EventSimulatorService.ts
│   ├── HierarchyTestService.ts
│   ├── PrefabTestService.ts
│   ├── ProtocolComplianceService.ts
│   ├── ThemeAuditService.ts
│   ├── AccessibilityTestService.ts
│   ├── PublishReadinessService.ts
│   ├── VersioningService.ts
│   ├── TestReportService.ts
│   └── PackagingService.ts
└── types/
    ├── testing.types.ts
    ├── validation.types.ts
    └── publishing.types.ts
```

---

## Success Metrics

### Phase 1 Complete When:
- [ ] Developers can test all widget lifecycle hooks from UI
- [ ] Developers can simulate any event type with custom payloads
- [ ] Developers can test widgets with various data scenarios

### Phase 2 Complete When:
- [ ] All hierarchy test scenarios from agent spec are automated
- [ ] Prefab testing produces actionable reports
- [ ] Transform inheritance is visually debuggable

### Phase 3 Complete When:
- [ ] All protocol compliance checks are automated
- [ ] Theme token violations are auto-detected
- [ ] Accessibility issues are flagged before publish

### Phase 4 Complete When:
- [ ] One-click readiness check before publishing
- [ ] Semantic versioning is guided automatically
- [ ] Test reports are exportable in standard formats

---

## Dependencies & Prerequisites

### External Dependencies Needed:
- `@axe-core/react` - Accessibility testing (Phase 3)
- `css-tree` or similar - CSS parsing for theme audit (Phase 3)

### Internal Prerequisites:
- Widget Protocol documentation must be finalized
- Event naming conventions must be documented
- Theme token list must be complete

---

## Changelog

| Date | Version | Changes |
|------|---------|---------|
| 2026-02-02 | 1.0.0 | Initial roadmap created |
