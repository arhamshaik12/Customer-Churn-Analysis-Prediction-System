# Migration roadmap

## Requested focused fixes
- [ ] Keep the existing dashboard snapshot export unchanged and verify it still downloads.
- [ ] Repair business report downloads without changing report content or file type.
- [ ] Show each selected customer’s available source fields and risk details; verify different records.
- [ ] Verify report downloads using the supplied IBM Telco CSV and confirm uploaded datasets remain supported.

- [x] Rebuild the five Churn Signal screens and responsive navigation.
- [x] Recreate CSV validation, calculated portfolio metrics, three-model evaluation, customer profiles, and exports.
- [x] Add private dataset storage, row-level ownership, sign-in, and protected upload entry points using the marked defaults.
- [x] Verify signed-out access, route metadata, report/snapshot downloads, sample analytics, and background model training.
- [x] Continue with the existing defaults: private analyst uploads and sign-in-only accounts, without extra profile details.
- [ ] Repair current-data exports, complete customer profiles, and safe add/switch/delete/restore dataset management without redesigning.
- [ ] Verify all five screens, CSV validation/activation, model invalidation, customer selection, downloads, responsive behavior, and regression tests.
- [ ] Import production records if the source MongoDB contains data to carry over.
- [ ] Verify signed-in save/read and cross-account isolation; an authorized test session is still needed.
- [ ] Restore the actual IBM Telco default only after its source CSV is provided; the ZIP has no full source dataset.
- [ ] Finalize the migration ledger and commit the completed code changes.
