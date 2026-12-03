# Functional repair plan

## User-facing changes
- Make report and dashboard exports reflect the active dataset, current metrics, and any model evaluation; provide loading and result feedback.
- Make each customer row open the correct, complete profile with risk, available source fields, and a working return action.
- Add safe dataset management: validate and save new CSVs without losing existing files, switch datasets, confirm deletion, restore the clearly labeled sample, and refresh analyses consistently.
- Preserve the current visual design and keep the sample distinct from the original IBM Telco data, which is not present in the ZIP.

## Technical approach
- Keep dataset state and owner-scoped Cloud operations in the shared churn provider; invalidate model results whenever the active dataset changes.
- Keep report/snapshot construction in the churn library and assert current metrics/model results with focused tests.
- Verify real browser downloads, multiple customer profiles, CSV activation/deletion/switching, model regression, responsive layout, and current build/test signals.

## Deferred source data
- The original IBM Telco CSV must be supplied before the app can honestly restore that specific dataset. Until then, restoration will use only the existing synthetic sample, labeled as such.