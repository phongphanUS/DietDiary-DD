# Manual browser QA

Start the development server with `npm.cmd run dev`, then open
`/tests/manual/catalog/` on the development URL printed by Vite.

- Use `?catalogPages=1` to exercise pagination with 53 sample rows. Search
  for `chuoii` to see an approximate match.
- Use `?private=1` to show the private catalog tab with an empty fixture.
- Search for `uc ga` to trigger a simulated connection error on the first
  attempt. Direct diary entry also simulates one lost response.
- Saving the original version of a catalog item simulates a source update.
  Review the refreshed nutrition before retrying the same operation.

The fixture uses local sample data and resets on reload. Run the separate
hosted QA checks to verify Supabase, Google sign-in, or live integrations.
