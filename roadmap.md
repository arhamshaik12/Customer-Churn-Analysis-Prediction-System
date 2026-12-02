# Migration roadmap

- [x] Rebuild the five Churn Signal screens and responsive navigation.
- [x] Recreate CSV validation, calculated portfolio metrics, three-model evaluation, customer profiles, and exports.
- [x] Add private dataset storage, row-level ownership, sign-in, and protected upload entry points using the marked defaults.
- [x] Verify signed-out access, route metadata, report/snapshot downloads, sample analytics, and background model training.
- [x] Continue with the existing defaults: private analyst uploads and sign-in-only accounts, without extra profile details.
- [ ] Audit the attached functional-repair brief; improve dataset management, customer details, and dependable exports without redesigning.
- [ ] Re-check all ZIP screens and key upload, model, and export flows; fix any issues and rerun verification.
- [ ] Import production records if the source MongoDB contains data to carry over.
- [ ] Verify signed-in save/read and cross-account isolation; an authorized test session is still needed.
- [ ] Restore the actual IBM Telco default only after its source CSV is provided; the ZIP has no full source dataset.
- [x] Finalize the migration ledger and commit the completed code changes.
