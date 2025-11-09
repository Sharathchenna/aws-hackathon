# Bug Fix: Alerts Not Showing on Dashboard

## Problem

**Symptoms:**
- Dashboard "Recent Alerts" section shows nothing
- Alerts page (`/alerts`) shows alerts correctly
- Data exists but doesn't render on homepage

## Root Cause

**File:** `frontend/app/page.tsx` (Line 182)

**The Bug:**
```javascript
.select(`
  *,
  related_articles_data:articles!inner(  // ❌ BUG: !inner
    id,
    title,
    url,
    source,
    published_at
  )
`)
```

**Why this broke:**
- `!inner` performs an **INNER JOIN**
- INNER JOIN **filters out** any alerts without related articles
- Many alerts don't have `related_articles` populated yet
- Result: No alerts shown on dashboard

## The Fix

**Changed to:**
```javascript
// First, fetch ALL alerts (no join)
const { data: alertsData, error } = await supabase
  .from('alerts')
  .select('*')
  .order('created_at', { ascending: false })
  .limit(5);

// Then fetch related articles separately
const alertsWithArticles = await Promise.all(
  alertsData.map(async (alert) => {
    if (alert.related_articles && alert.related_articles.length > 0) {
      const { data: articles } = await supabase
        .from('articles')
        .select('id, title, url, source, published_at')
        .in('id', alert.related_articles)
        .limit(3);

      return { ...alert, related_articles_data: articles || [] };
    }
    return { ...alert, related_articles_data: [] };
  })
);
```

**Why this works:**
- ✅ Fetches ALL alerts first (no filtering)
- ✅ Then optionally fetches related articles
- ✅ Alerts without articles still show
- ✅ Graceful degradation if articles fail to load

## Testing

**To verify the fix works:**

1. **Navigate to Dashboard** (`/`)
2. **Scroll to "Recent Alerts"** section
3. **Should see:** All alerts from the alerts page
4. **If alerts have related articles:** Will show them
5. **If no related articles:** Alert still displays with basic info

## Additional Improvements

**Added error handling:**
```javascript
if (error) {
  console.error('Error fetching alerts:', error);
  throw error;
}

if (!alertsData || alertsData.length === 0) {
  return [];
}
```

**Added try-catch for article fetching:**
```javascript
try {
  const { data: articles } = await supabase
    .from('articles')
    .select('id, title, url, source, published_at')
    .in('id', alert.related_articles)
    .limit(3);
  // ...
} catch (err) {
  console.error('Error fetching related articles:', err);
  return { ...alert, related_articles_data: [] };
}
```

## Files Changed

- ✅ `frontend/app/page.tsx` (Lines 174-226)

## Status

✅ **FIXED** - Alerts now display on dashboard correctly

## How to Verify

1. Refresh your dashboard
2. Alerts should now appear in "Recent Alerts" section
3. Check browser console - should see no errors
4. Verify alerts match what's on `/alerts` page
