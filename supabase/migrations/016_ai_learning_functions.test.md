# SQL Patterns Documentation - AI Learning Functions

This document captures the SQL patterns and strategies used in migration `016_ai_learning_functions.sql`, demonstrating the ToolPracticeService concept for learning from implementation experience.

## SQL Patterns Used

### 1. RETURNS TABLE Pattern
Used for functions that return multiple rows with a defined structure.

```sql
CREATE OR REPLACE FUNCTION get_learning_pattern_stats(...)
RETURNS TABLE (
  total_patterns BIGINT,
  patterns_by_type JSONB,
  avg_confidence REAL,
  ...
)
```

**When to use**: When the function needs to return multiple columns and potentially multiple rows, similar to a SELECT query result.

### 2. CTE (Common Table Expressions) for Complex Aggregations
Used WITH clauses to break down complex queries into readable steps.

```sql
WITH type_counts AS (
  SELECT type, COUNT(*)::BIGINT as count
  FROM ai_memory m
  WHERE m.user_id = p_user_id
  GROUP BY type
),
aggregates AS (
  SELECT COUNT(*) as total, AVG(importance) as avg_imp
  FROM ai_memory
  WHERE user_id = p_user_id
)
SELECT ... FROM aggregates a;
```

**Why this works**: CTEs make the query more readable, allow reuse of subqueries, and help PostgreSQL optimize the execution plan.

### 3. COALESCE for NULL Safety
Ensures functions return sensible defaults even when no data exists.

```sql
COALESCE(t.total, 0)::BIGINT,
COALESCE((SELECT jsonb_object_agg(...)), '{}'::JSONB)
```

**Pattern**: Always wrap aggregations that might return NULL, especially for new users with no data.

### 4. pgvector Cosine Similarity
Using the `<=>` operator for cosine distance, then converting to similarity.

```sql
1 - (m.embedding <=> p_embedding) as similarity
...
WHERE 1 - (m.embedding <=> p_embedding) > p_match_threshold
ORDER BY m.embedding <=> p_embedding
```

**Key insight**: pgvector's `<=>` returns DISTANCE (0 = identical), so we subtract from 1 to get SIMILARITY (1 = identical).

### 5. SECURITY DEFINER for RLS Bypass
Internal functions that need to access data across RLS boundaries.

```sql
LANGUAGE plpgsql SECURITY DEFINER
```

**Trade-off**: Bypasses RLS for performance and simplicity, but must validate user_id parameter manually to prevent unauthorized access.

### 6. GET DIAGNOSTICS for Row Counts
Capturing how many rows were affected by DML statements.

```sql
DECLARE
  deleted_count INTEGER;
BEGIN
  DELETE FROM ai_learning_records WHERE ...;
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
```

**Use case**: Essential for prune/cleanup functions to report how much was actually cleaned.

### 7. Dynamic Confidence Adjustment
Asymmetric adjustment for success vs failure.

```sql
-- Success: small increase, max 1.0
confidence = LEAST(confidence + 0.02, 1.0)

-- Failure: larger decrease, min 0.0
confidence = GREATEST(confidence - 0.05, 0.0)
```

**Reasoning**: Failures should have more impact than successes to quickly demote bad patterns. Uses LEAST/GREATEST to enforce bounds.

### 8. Interval Arithmetic for Date Comparison
Dynamic interval construction for configurable time periods.

```sql
last_used_at < now() - (p_decay_days || ' days')::INTERVAL
```

**Pattern**: Concatenate integer with unit string, then cast to INTERVAL for flexible date math.

## Strategies That Worked Well

### 1. Function Overloading via Different Signatures
Instead of adding flags to existing functions, created new specialized functions:
- `search_ai_memory` - basic search
- `search_ai_memory_by_type` - filtered search

This keeps each function focused and avoids conditional complexity.

### 2. Batch Operations
The `batch_increment_memory_access` function accepts an array of UUIDs, reducing round trips for bulk operations.

```sql
UPDATE ai_memory
SET access_count = access_count + 1
WHERE id = ANY(p_memory_ids);
```

### 3. Self-Documenting Functions
Added COMMENT ON FUNCTION for each function to explain purpose without cluttering the code.

### 4. Defensive Validation
Check existence before operating:

```sql
IF NOT EXISTS (SELECT 1 FROM ai_learning_records WHERE id = p_pattern_id) THEN
  RAISE EXCEPTION 'Pattern not found: %', p_pattern_id;
END IF;
```

## Anti-Patterns Avoided

1. **LATERAL JOIN for simple aggregations** - The original `get_ai_memory_stats` used LATERAL which was overly complex and returned incorrect results. CTEs were simpler and correct.

2. **SELECT * in functions** - Always specified exact columns to avoid breaking changes if table structure changes.

3. **Missing NULL handling** - Always used COALESCE for aggregations that could return NULL on empty datasets.

## Testing Approach

To test these functions:

```sql
-- Test increment_pattern_usage
SELECT increment_pattern_usage(
  'some-uuid'::UUID,
  true
);

-- Test get_ai_memory_stats
SELECT * FROM get_ai_memory_stats(
  auth.uid(),
  'my-widget-id'
);

-- Test semantic search
SELECT * FROM search_ai_memory(
  auth.uid(),
  'my-widget-id',
  '[0.1, 0.2, ...]'::vector(1536),
  0.7,
  10
);
```

## Future Improvements

1. Consider adding indexes on `ai_learning_records.last_used_at` for decay operations
2. Add composite index on `(user_id, widget_id, learning_type)` for filtered pattern lookups
3. Consider materialized view for frequently-accessed stats
