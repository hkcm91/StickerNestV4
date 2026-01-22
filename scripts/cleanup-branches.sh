#!/bin/bash
# Branch Cleanup Script for StickerNestV4
# Generated: 2026-01-22
#
# This script deletes branches that have been merged into main.
# Run with: bash scripts/cleanup-branches.sh

set -e

echo "=== StickerNestV4 Branch Cleanup ==="
echo ""

# Branches that are MERGED into main and safe to delete
MERGED_BRANCHES=(
    "claude/add-graphic-novel-panels-wlYxJ"
    "claude/fix-follow-button-KF8zu"
    "claude/fix-image-tool-canvas-bbhIS"
    "feature/button-entity-tool"
    "feature/widget-edit-notes"
    "fix/demo-data-query"
    "fix/supabase-only-auth"
)

# Branches with UNMERGED work - DO NOT DELETE
# - claude/fix-mobile-element-drag-qLwUO (has mobile drag fix commit)
# - dependabot/npm_and_yarn/server/minor-and-patch-2867aa9077 (has dependency updates)

echo "The following merged branches will be deleted:"
for branch in "${MERGED_BRANCHES[@]}"; do
    echo "  - $branch"
done
echo ""

read -p "Continue with deletion? (y/N): " confirm
if [[ "$confirm" != "y" && "$confirm" != "Y" ]]; then
    echo "Aborted."
    exit 0
fi

echo ""
echo "Deleting merged branches..."
for branch in "${MERGED_BRANCHES[@]}"; do
    echo "Deleting: $branch"
    git push origin --delete "$branch" 2>/dev/null || echo "  (already deleted or not found)"
done

echo ""
echo "=== Cleanup complete! ==="
echo ""
echo "Remaining branches to review:"
echo "  - claude/fix-mobile-element-drag-qLwUO (unmerged mobile fix)"
echo "  - dependabot/npm_and_yarn/server/minor-and-patch-2867aa9077 (dependency updates)"
