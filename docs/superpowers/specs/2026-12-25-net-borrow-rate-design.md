# Net Aave interest rate over time: design

Date: 2026-12-25. Status: approved. Size: small change.
Replaces the earlier draft with one supply-rate chart per collateral asset.

## Intent

The user wants to know the net interest rate they have to pay on Aave, over time: the loan's rate minus what the
collateral earns, with all assets combined into one figure.

## Goals

- One line: the net rate per day, across every asset supplied and borrowed on Aave in the selected wallets.
- Use the daily data the sync already stores.

## Non-goals

- Separate charts per asset (dropped).
- LP income, gas and manual loans. LP income against interest is already on the page.
- Rates from before the wallet first used Aave. Alerts, forecasts, advice.

## The figure

`net rate = (interest paid in USD - supply yield earned in USD) / debt in USD * 365 * 100`

Percentages are not subtracted directly, because collateral and debt differ in size. On 2026-12-10 the loan cost 4.40%
and the collateral earned 1.40%, but the collateral was 1.5 times the debt. So its yield was worth 2.10% of the debt, and
the net rate was 2.30%, not 3.00%.

A negative net rate means the collateral earned more than the loan cost.

## Approaches

1. **Saved data, weighted by dollars (proposed).** Uses stored daily balances, interest and yield. The user already
   chose saved data as the source.
2. **Loan rate minus supply rate, unweighted.** Simpler, but overstates the cost whenever collateral exceeds debt.
3. **Reuse `/api/borrow/daily`.** It has daily interest and yield, but no debt, and it mixes in manual loans, LP income
   and gas.

## What the user sees

Borrow page, "Collateral and safety" tab, a new panel under "Collateral and debt over time":

```
Net Aave interest rate        [30d] [90d] [All]
now 2.3%    average 1.4%    range -1.9% to 6.0%
  6% |                      /\
  3% |        /\        /\_/  \__
  0% |--\____/--\______/---------   below 0 = you earn more than you pay
```

- Hovering a day shows: loan rate, minus collateral yield as a share of the debt, equals net rate.
- Average is the simple average of the days shown. "Now" uses balances and rates from the last sync.
- With no Aave debt now or in the stored history, the panel is not shown.

## How it works

- For each day, sum over wallets and assets: `InterestTokens * price`, `YieldTokens * price`, and the debt the interest
  accrued on (the previous day's `BorrowedTokens * price`). All prices are that day's.
- A day is left out, and the line breaks, when the previous day's row or an asset has no price at all, or there was no
  debt. A missing price never counts as zero. A single day without a price uses the nearest earlier one, as the rest of the
  page does.
- Today is left out of the line, because the day is still open. So is any day a sync has not
  read the close of (after the wallet's `HistoryThrough`): its row is partial and would show a false dip.
- When several wallets are combined, a day counts only if every wallet's history covers it. Otherwise one wallet's rate would
  pass for the combined one.
- **Backend:** a pure calculator in `Domain/Metrics`, a method on `BorrowQueryService` that reuses its price loading, and
  `GET /api/borrow/net-rate?owner=&days=` (no `days` means all), with the same owner check as the other endpoints. Days are
  UTC, as stored. No migration and no RPC calls. Prices come from the existing price service.
- **Frontend:** a component in `components/borrow/`, a hook in `api/client.ts`, types in `api/types.ts`, and the existing
  Recharts theme.

## Checks

- Unit tests: the worked example above; collateral earning more than the loan costs gives a negative rate; several assets
  and wallets combine; a gap, a missing price, no debt and today are left out.
- Integration test: sync, then query.
- Full backend test suite and the frontend build.
- On a copy of the real database, compare with the figures already worked out from it (288 days to 2026-12-10): average
  1.44%, lowest -1.92%, highest 5.99%. Small differences from price timing are expected. Look at the panel in the browser.

## Builder's calls (proposed, not requested)

- Everything supplied on Aave counts, not only assets switched on as collateral. Today they are the same.
- Aave only; manual loans stay out.
- Own period switch, because the page's window has no "All". Hover breakdown, zero line, placement.

## Left to the builder

Names, chart height, and wording of the empty state.
