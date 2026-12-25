# Net Aave Interest Rate Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show the net Aave interest rate over time, all assets combined, on the Borrow page.

**Architecture:** A pure Domain calculator turns the stored `LendingDay` rows and daily prices into one net rate per day. `BorrowQueryService` feeds it and serves `GET /api/borrow/net-rate`; a new panel charts the answer. No migration, no RPC calls, no new data source.

**Tech Stack:** C# / .NET 10, xUnit, ASP.NET Core; React 19, TypeScript, Tailwind 4, recharts, TanStack Query.

**Spec:** [docs/superpowers/specs/2026-12-25-net-borrow-rate-design.md](../specs/2026-12-25-net-borrow-rate-design.md)

## Global Constraints

- `net = (interest USD - supply yield USD) / debt USD * 365 * 100`. Debt is the previous day's `BorrowedTokens` at the day's price. Never subtract the two percentages directly.
- Aave only. Everything supplied counts, whether or not it is switched on as collateral. No manual loans, LP income or gas.
- Days are UTC, as stored. Today is never a point on the line.
- A day that cannot be computed is null and breaks the line. It is never zero and never interpolated.
- Prices come from the existing `LoadPricesAsync` / `PriceBook`, including its rule that a day without a price uses the nearest earlier one.
- Logic lives in C# with xUnit tests (the frontend has no test runner). Tests never call the network.
- Do not commit; the owner commits and pushes.
- Never run servers on ports 5080 or 5173, and never open the owner's database for writing.

## Review Focus

- One wallet synced later than the other: the unsynced days are null, not a rate from half the balances (Task 1).
- A loan repaid in full and opened again later: the closed days are null, and the reopening is not a gap (Task 1).
- A new collateral asset added midway: its first day adds no yield, and the day still counts (Task 1).
- An asset with no price at all: the days it matters on are null, not 0% yield (Task 1).
- A wallet with no Aave debt, or no Aave history: an empty answer, no division by zero, and no panel (Tasks 2 and 3).

---

### Task 1: The calculator

**Files:**
- Create: `backend/src/LpDashboard.Domain/Metrics/NetBorrowRateCalculator.cs`
- Test: `backend/tests/LpDashboard.Domain.Tests/NetBorrowRateTests.cs`

**Interfaces (produces):**

```csharp
/// One asset of one wallet at the end of one UTC day. Key identifies wallet and asset.
public sealed record NetRateRow(string Key, DateOnly Date, decimal SuppliedTokens, decimal BorrowedTokens,
    decimal YieldTokens, decimal InterestTokens, decimal? PriceUsd);

/// Percent per year of the debt. NetPercent = LoanPercent - OffsetPercent.
public sealed record NetRate(decimal LoanPercent, decimal OffsetPercent)
{
    public decimal NetPercent => LoanPercent - OffsetPercent;
}

public sealed record NetRateDay(DateOnly Date, NetRate? Rate);

public static class NetBorrowRateCalculator
{
    public static IReadOnlyList<NetRateDay> Daily(IReadOnlyCollection<NetRateRow> rows, DateOnly today);
    public static NetRate? From(decimal debtUsd, decimal interestPerDayUsd, decimal yieldPerDayUsd); // null when debtUsd <= 0
}
```

**Rules for `Daily`:**
- One entry per calendar day, from the first to the last day that has a rate, both before `today`. Empty when no day has one.
- For day D, take each key's latest row before D. If that row has a balance (supplied or borrowed above 0) and is not dated D-1, or the key has no row on D, day D is null.
- A key whose latest earlier row is empty, or that has none, adds nothing on D.
- Otherwise add `InterestTokens * price` and `YieldTokens * price` from the row on D, and `BorrowedTokens * price on D` from the row on D-1. If the price is null and any of those token amounts is above 0, day D is null.

- [ ] **Step 1: Write the failing tests**

| Test | Setup | Assertion |
|---|---|---|
| `Yield_is_measured_against_the_debt` | Debt $10,000, collateral $15,000, loan at 4.40%, supply at 1.40%, one day | Loan 4.40, offset 2.10, net 2.30 (rounded to 6 decimals) |
| `Net_is_negative_when_collateral_earns_more` | Debt $1,000 at 3%, collateral $10,000 at 1% | Net -7 |
| `Wallets_and_assets_combine_by_dollars` | Two wallets with debts $1,000 at 2% and $3,000 at 6%, no yield | Net 5 |
| `Today_is_left_out` | Rows for D-1, D and today | Last entry is D |
| `A_missing_day_breaks_the_line` | Rows for days 1, 2, 4, 5 | Days 2 and 5 have a rate; 3 and 4 are null |
| `A_wallet_synced_later_leaves_the_day_empty` | Wallet A has days 1 to 3, wallet B days 1 to 2 | The last entry is day 2 |
| `Reopened_loan_is_not_a_gap` | Debt on days 1 and 2, zero on day 3, no rows on 4 and 5, debt on 6 and 7 | Days 2, 3 and 7 have a rate; 4 to 6 are null |
| `New_collateral_adds_nothing_on_its_first_day` | Debt on days 1 to 3; WETH rows from day 2 | Day 2 has offset 0; day 3 has offset above 0 |
| `Missing_price_leaves_the_day_empty` | As the first test, collateral price null | Empty result |
| `No_debt_has_no_rate` | Collateral only | Empty result, and `From(0, 0, 5)` is null |

- [ ] **Step 2: Run** `dotnet test backend/tests/LpDashboard.Domain.Tests --filter NetBorrowRateTests`. Expected: build FAIL, types not defined.
- [ ] **Step 3: Implement** the file to the rules above.
- [ ] **Step 4: Run the same command.** Expected: PASS.

### Task 2: Query and endpoint

**Files:**
- Modify: `backend/src/LpDashboard.Application/Borrow/BorrowDtos.cs`, `BorrowQueryService.cs`
- Modify: `backend/src/LpDashboard.Api/Controllers/BorrowController.cs`
- Test: `backend/tests/LpDashboard.Domain.Tests/BorrowIntegrationTests.cs`

**Interfaces:**
- Consumes: Task 1.
- Produces:

```csharp
public sealed record NetRatePointDto(DateOnly Date, decimal? LoanPercent, decimal? OffsetPercent, decimal? NetPercent);

/// Average, lowest and highest cover the days shown. Now uses balances and rates from the last sync.
public sealed record NetRateHistoryDto(decimal? NowPercent, decimal? AveragePercent, decimal? LowestPercent,
    decimal? HighestPercent, IReadOnlyList<NetRatePointDto> Points);

public Task<NetRateHistoryDto> GetNetRateAsync(IReadOnlyCollection<string> owners, int? days, CancellationToken ct);
```

- `GET /api/borrow/net-rate?owner=&days=`, with the same `OwnerParam` check and 400 answer as `Summary`.

**Decisions:**
- Read `lending.ListReservesAsync` and `ListDaysAsync` directly. Do not call `LoadAsync`; it also loads positions and LP income.
- `days` null means the whole history, not capped at `MaxDays`. A value below 1 counts as 1. A window of N covers the N days ending yesterday.
- Load prices from the first day needed to today. Run the calculator on rows from one day before the window, so its first day has a previous day.
- The row key is chain, owner and reserve. Take the price key from the matching `LendingReserve`; a row without one has a null price.
- `NowPercent` calls `From` with today's prices and the stored APRs: `tokens * price * APR / 100 / 365`. Null if a held asset has no price.

- [ ] **Step 1: Write the failing tests** in `BorrowIntegrationTests`:
  - `NetRate_CombinesInterestAndSupplyYield`: after `SetUpTwoDays` and a sync, there is one point, 2026-11-06, with loan 36.5 (10 on 10,000), offset 7.3 (0.001 WETH at $2,000) and net 29.2, rounded to 6 decimals. Average, lowest and highest are 29.2. Now is 4 (6% on 10,000 minus 1% on 20,000).
  - `NetRate_WithoutAave_IsEmpty`: a wallet with nothing stored gives no points and null figures.
- [ ] **Step 2: Run** `dotnet test backend/tests/LpDashboard.Domain.Tests --filter BorrowIntegrationTests`. Expected: build FAIL.
- [ ] **Step 3: Implement** the DTOs, the method and the endpoint.
- [ ] **Step 4: Run the same command.** Expected: PASS.

### Task 3: The panel

**Files:**
- Create: `frontend/src/components/borrow/NetRatePanel.tsx`
- Modify: `frontend/src/api/types.ts` (`NetRatePointDto`, `NetRateHistoryDto`), `frontend/src/api/client.ts` (`useNetRate(owner: string | null, days: number | null)`, key `["borrow", "net-rate", owner, days]`, `placeholderData: keepPreviousData`)
- Modify: `frontend/src/components/borrow/BorrowDetails.tsx` (in `safety`, right after `CollateralSection`)

**Decisions:**
- Title "Net Aave interest rate". A `Segmented` with 30d, 90d and All; starts at 90d, kept with `usePersistentState`.
- Figures above the chart: now, average, and range (lowest to highest), with `formatPercent`.
- Line on `netPercent`, `connectNulls={false}`, `theme.a`. A solid line at 0 and a dashed line at the average.
- Tooltip rows: "Loan rate", "Collateral yield, as a share of the loan" with a minus sign, "Net rate".
- Caption: "What your Aave loan costs after the yield on your collateral, as a share of the loan. Below 0%, the collateral earns more than the loan costs."
- No panel when `nowPercent` is null and `points` is empty. With fewer than two points: "Rate history is still building up. It needs at least two full days."
- Skeleton and `ErrorText` as in `CollateralSection`.

- [ ] **Step 1: Implement** the types, hook, panel and placement.
- [ ] **Step 2: Run** `npm run build` in `frontend`. Expected: no TypeScript errors.

### Task 4: Check on real data

- [ ] **Step 1: Run at the same time** `dotnet test backend/LpDashboard.slnx` and `npm run build` in `frontend`. Expected: all pass.
- [ ] **Step 2: Start a scratch instance** on port 5199 with `ASPNETCORE_ENVIRONMENT=Production` (no RPC or Telegram settings, so it cannot sync or alert), `--webroot frontend/dist`, and a copy of `data/lpdashboard.db` in the scratchpad. Set `Auth__ResetPassword` so the copy, and only the copy, gets a throwaway password.
- [ ] **Step 3: Compare** `/api/borrow/net-rate` for both wallets with the figures worked out separately: average 1.44%, lowest -1.92%, highest 5.99% over the days to 2026-12-10. Accept 0.1 points on the average. Explain any larger difference before going on.
- [ ] **Step 4: Look at the panel** in light and dark, at desktop width and 390px, with each period. Hover a day and check that loan minus offset equals net. Check the console for errors.
- [ ] **Step 5: Clean up:** stop the instance and delete the database copy.
- [ ] **Step 6: Update the docs:** one sentence on the panel in README "Borrow", and in HANDOVER's "Borrow tracking" row.
