namespace LpDashboard.Domain.Metrics;

/// <summary>
/// One asset of one wallet at the end of one UTC day. <see cref="Key"/> identifies wallet and asset. Yield and interest are what
/// built up that day on the previous day's balance.
/// </summary>
public sealed record NetRateRow(
    string Key, DateOnly Date, decimal SuppliedTokens, decimal BorrowedTokens, decimal YieldTokens, decimal InterestTokens, decimal? PriceUsd)
{
    public bool HasBalance => SuppliedTokens > 0 || BorrowedTokens > 0;
}

/// <summary>Percent per year of the debt: what the loan costs, and how much of that the supply yield pays back.</summary>
public sealed record NetRate(decimal LoanPercent, decimal OffsetPercent)
{
    /// <summary>Below zero when the collateral earned more than the loan cost.</summary>
    public decimal NetPercent => LoanPercent - OffsetPercent;
}

/// <summary><see cref="Rate"/> is null when the day cannot be worked out.</summary>
public sealed record NetRateDay(DateOnly Date, NetRate? Rate);

/// <summary>One asset's current balances in USD and its yearly rates without compounding.</summary>
public sealed record NetCostBalance(decimal SuppliedUsd, decimal BorrowedUsd, decimal SupplyAprPercent, decimal BorrowAprPercent);

/// <summary>What the loans cost per year at the current balances and rates, in USD and without compounding.</summary>
/// <param name="CompoundedNetUsd">The same net cost with each rate compounded over the year, which is how Aave quotes rates.</param>
public sealed record NetBorrowCost(decimal SuppliedUsd, decimal DebtUsd, decimal InterestUsd, decimal YieldUsd, decimal CompoundedNetUsd)
{
    /// <summary>Below zero when the collateral earns more than the loan costs.</summary>
    public decimal NetUsd => InterestUsd - YieldUsd;

    /// <summary>The owner's own money on Aave.</summary>
    public decimal NetWorthUsd => SuppliedUsd - DebtUsd;

    public decimal PercentOfDebt => NetUsd / DebtUsd * 100m;

    /// <summary>Null when nothing of the supply is left after the debt.</summary>
    public decimal? PercentOfNetWorth => NetWorthUsd > 0 ? NetUsd / NetWorthUsd * 100m : null;

    /// <summary>Aave's "Net APY": compounded, and from the owner's side, so a cost is below zero.</summary>
    public decimal? AaveNetApyPercent => NetWorthUsd > 0 ? -CompoundedNetUsd / NetWorthUsd * 100m : null;
}

/// <summary>
/// net rate = (interest - supply yield) / debt, per year. The two percentages are not subtracted directly: collateral and debt
/// differ in size, so a percent earned on the one is not a percent paid on the other.
/// </summary>
public static class NetBorrowRateCalculator
{
    /// <summary>
    /// One entry per calendar day from the first to the last day with a rate. Today is left out because it is still open. A day is
    /// null when a balance has no row on it or on the day before, when a price it needs is missing, or when nothing was owed.
    /// <paramref name="isKnown"/> rules out days the rows do not fully describe.
    /// </summary>
    public static IReadOnlyList<NetRateDay> Daily(
        IReadOnlyCollection<NetRateRow> rows, DateOnly today, Func<DateOnly, bool>? isKnown = null)
    {
        var closed = rows.Where(r => r.Date < today).ToList();
        if (closed.Count == 0) return [];

        var byDate = closed.ToLookup(r => r.Date);
        var latest = new Dictionary<string, NetRateRow>();
        var days = new List<NetRateDay>();
        var last = closed.Max(r => r.Date);
        for (var day = closed.Min(r => r.Date); day <= last; day = day.AddDays(1))
        {
            var current = byDate[day].ToDictionary(r => r.Key);
            days.Add(new NetRateDay(day, isKnown?.Invoke(day) == false ? null : RateOf(day, latest.Values, current)));
            foreach (var (key, row) in current) latest[key] = row;
        }

        var first = days.FindIndex(d => d.Rate is not null);
        return first < 0 ? [] : days.GetRange(first, days.FindLastIndex(d => d.Rate is not null) - first + 1);
    }

    /// <summary>The yearly cost at the current balances and rates. Null without debt.</summary>
    public static NetBorrowCost? Current(IReadOnlyCollection<NetCostBalance> balances)
    {
        var debt = balances.Sum(b => b.BorrowedUsd);
        if (debt <= 0) return null;

        return new NetBorrowCost(
            balances.Sum(b => b.SuppliedUsd),
            debt,
            balances.Sum(b => b.BorrowedUsd * b.BorrowAprPercent / 100m),
            balances.Sum(b => b.SuppliedUsd * b.SupplyAprPercent / 100m),
            balances.Sum(b => b.BorrowedUsd * Compounded(b.BorrowAprPercent) - b.SuppliedUsd * Compounded(b.SupplyAprPercent)));
    }

    /// <summary>The yearly fraction after compounding. Aave compounds every second, which is continuous for all practical purposes.</summary>
    private static decimal Compounded(decimal aprPercent) => (decimal)(Math.Exp((double)aprPercent / 100) - 1);

    /// <summary>Null without debt: there is nothing to express the cost against.</summary>
    public static NetRate? From(decimal debtUsd, decimal interestPerDayUsd, decimal yieldPerDayUsd) =>
        debtUsd <= 0 ? null : new NetRate(PerYear(interestPerDayUsd, debtUsd), PerYear(yieldPerDayUsd, debtUsd));

    private static decimal PerYear(decimal perDayUsd, decimal debtUsd) => perDayUsd / debtUsd * 365m * 100m;

    private static NetRate? RateOf(DateOnly day, IEnumerable<NetRateRow> latest, Dictionary<string, NetRateRow> current)
    {
        decimal debt = 0, interest = 0, yield = 0;
        // An empty earlier row is a closed position, so only balances are expected to continue.
        foreach (var previous in latest.Where(r => r.HasBalance))
        {
            if (previous.Date != day.AddDays(-1) || !current.TryGetValue(previous.Key, out var row)) return null;

            if (row.PriceUsd is { } price)
            {
                debt += previous.BorrowedTokens * price;
                interest += row.InterestTokens * price;
                yield += row.YieldTokens * price;
            }
            else if (previous.BorrowedTokens > 0 || row.InterestTokens > 0 || row.YieldTokens > 0)
            {
                return null;
            }
        }
        return From(debt, interest, yield);
    }
}
