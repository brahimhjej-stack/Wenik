# Customer design and daily dice release

The customer Home uses the approved white WENIK logo and purple, magenta, orange and gold palette. Home scrolls fully; Partners, Gifts, WEN QR and Me remain separate destinations. IZA remains available from Home. Partner and gift data, reservations, memberships, QR access and existing draw behavior keep their existing handlers.

## Daily dice

- Five free rolls per customer per Beirut calendar day, regardless of device timezone.
- Server-generated uniform die, with 0.25 Point per dot (0.25–1.50 per roll).
- Customer-row lock serializes concurrent rolls and existing gift redemptions.
- Persisted request UUID recovers interrupted requests without consuming another roll or awarding twice.
- Private RLS tables are inaccessible directly; authenticated, self-scoped RPC wrappers expose status, roll and exact balance.
- Quarter Points accumulate in a private total. Completed whole Points enter the existing integer ledger as `earn` entries. The exact balance RPC adds the remaining quarter fraction. Existing redemption prices and functions are unchanged.
- No deposits, purchases, paid plays or automatic charges are introduced.

## Verification

`node --test tests/daily-dice.test.mjs tests/whish-qr-ui.test.js tests/whish-membership-ui.test.js`: 12 tests passed. All customer inline scripts, external JavaScript and native TypeScript passed syntax/type checks. Existing gift, partner and QR handlers were compared with their originals. Android and iOS Metro exports succeeded. Browser QA checked Home and game dialog using a local isolated fixture. Database integration test ran in a rolled-back transaction, preserving customer balances. Private-table no-policy notices are intentional default deny; clients have no table grants.

The migration was applied to the existing WENIK Supabase project. Publish web source through the existing GitHub/Vercel integration. Native source targets the existing `mobile-app` branch and requires a new signed app build; a web deployment does not update an installed native binary.
