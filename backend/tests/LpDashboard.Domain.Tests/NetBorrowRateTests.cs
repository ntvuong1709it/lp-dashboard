using LpDashboard.Domain.Metrics;

namespace LpDashboard.Domain.Tests;

public class NetBorrowRateTests
{
    private static readonly DateOnly Today = new(2026, 12, 25);

    /// <summary>Day 1 is well before today, so only the tests about today deal with it.</summary>
    private static DateOnly Day(int n) => new DateOnly(2026, 12, 1).AddDays(n - 1);

    /// <summary>A loan in a $1 token that accrued a day of interest at the given rate.</summary>
    private static NetRateRow Debt(int day, decimal debt, decimal apr, string key = "a:usdc") =>
        new(key, Day(day), 0, debt, 0, debt * apr / 100m / 365m, 1m);

    /// <summary>Collateral in a $1 token that earned a day of yield at the given rate.</summary>
    private static NetRateRow Supply(int day, decimal supplied, decimal apr, string key = "a:weth", decimal? price = 1m) =>
        new(key, Day(day), supplied, 0, supplied * apr / 100m / 365m, 0, price);

    private static IReadOnlyList<NetRateDay> Daily(params NetRateRow[] rows) => NetBorrowRateCalculator.Daily(rows, Today);

    private static decimal? Net(NetRateDay day) => day.Rate is { } r ? Math.Round(r.NetPercent, 6) : null;

    private static int[] DaysWithARate(IEnumerable<NetRateDay> days) => days.Where(d => d.Rate is not null).Select(d => d.Date.Day).ToArray();

    [Fact]
    public void Yield_is_measured_against_the_debt()
    {
        var day = Assert.Single(Daily(Debt(1, 10_000, 4.40m), Debt(2, 10_000, 4.40m), Supply(1, 15_000, 1.40m), Supply(2, 15_000, 1.40m)));

        Assert.Equal(Day(2), day.Date);
        Assert.Equal(4.40m, Math.Round(day.Rate!.LoanPercent, 6));
        Assert.Equal(2.10m, Math.Round(day.Rate.OffsetPercent, 6));
        Assert.Equal(2.30m, Net(day));
    }

    [Fact]
    public void Net_is_negative_when_collateral_earns_more() =>
        Assert.Equal(-7m, Net(Assert.Single(Daily(Debt(1, 1_000, 3), Debt(2, 1_000, 3), Supply(1, 10_000, 1), Supply(2, 10_000, 1)))));

    [Fact]
    public void Wallets_and_assets_combine_by_dollars() =>
        Assert.Equal(5m, Net(Assert.Single(Daily(
            Debt(1, 1_000, 2), Debt(2, 1_000, 2), Debt(1, 3_000, 6, "b:usdc"), Debt(2, 3_000, 6, "b:usdc")))));

    [Fact]
    public void Interest_is_measured_against_the_balance_it_accrued_on()
    {
        // 1,000 owed overnight, then 9,000 more borrowed: the day's interest came from the 1,000.
        var row = Debt(2, 1_000, 5) with { BorrowedTokens = 10_000 };

        Assert.Equal(5m, Net(Assert.Single(Daily(Debt(1, 1_000, 5), row))));
    }

    [Fact]
    public void Today_is_left_out()
    {
        var days = NetBorrowRateCalculator.Daily([Debt(1, 1_000, 5), Debt(2, 1_000, 5), Debt(3, 1_000, 5)], Day(3));

        Assert.Equal([2], DaysWithARate(days));
        Assert.Equal(Day(2), days[^1].Date);
    }

    [Fact]
    public void A_missing_day_breaks_the_line()
    {
        var days = Daily(Debt(1, 1_000, 5), Debt(2, 1_000, 5), Debt(4, 1_000, 5), Debt(5, 1_000, 5));

        Assert.Equal([2, 3, 4, 5], days.Select(d => d.Date.Day));
        Assert.Equal([2, 5], DaysWithARate(days));
    }

    [Fact]
    public void A_wallet_synced_later_leaves_the_day_empty()
    {
        var days = Daily(
            Debt(1, 1_000, 2), Debt(2, 1_000, 2), Debt(3, 1_000, 2),
            Debt(1, 3_000, 6, "b:usdc"), Debt(2, 3_000, 6, "b:usdc"));

        Assert.Equal(Day(2), Assert.Single(days).Date);
    }

    [Fact]
    public void Reopened_loan_is_not_a_gap()
    {
        var days = Daily(Debt(1, 1_000, 5), Debt(2, 1_000, 5), Debt(3, 1_000, 5) with { BorrowedTokens = 0 }, Debt(6, 1_000, 0), Debt(7, 1_000, 5));

        Assert.Equal([2, 3, 4, 5, 6, 7], days.Select(d => d.Date.Day));
        Assert.Equal([2, 3, 7], DaysWithARate(days));
    }

    [Fact]
    public void New_collateral_adds_nothing_on_its_first_day()
    {
        var days = Daily(Debt(1, 1_000, 5), Debt(2, 1_000, 5), Debt(3, 1_000, 5), Supply(2, 1_000, 1), Supply(3, 1_000, 1));

        Assert.Equal(0m, days[0].Rate!.OffsetPercent);
        Assert.Equal(1m, Math.Round(days[1].Rate!.OffsetPercent, 6));
    }

    [Fact]
    public void Missing_price_leaves_the_day_empty() =>
        Assert.Empty(Daily(Debt(1, 10_000, 4), Debt(2, 10_000, 4), Supply(1, 15_000, 1, price: null), Supply(2, 15_000, 1, price: null)));

    [Fact]
    public void No_debt_has_no_rate()
    {
        Assert.Empty(Daily(Supply(1, 1_000, 1), Supply(2, 1_000, 1)));
        Assert.Empty(Daily());
        Assert.Null(NetBorrowRateCalculator.From(0, 0, 5));
    }

    [Fact]
    public void Current_MatchesAavesNetApy()
    {
        // Read off Aave's dashboard on 2026-12-26, where it showed a net APY of -4.67%.
        static decimal Apr(double apyPercent) => (decimal)(Math.Log(1 + apyPercent / 100) * 100);
        var cost = NetBorrowRateCalculator.Current(
        [
            new NetCostBalance(16_994.72m, 0, 0, 0),
            new NetCostBalance(142_750m, 0, Apr(1.42), 0),
            new NetCostBalance(0, 101_050m, 0, Apr(4.72))
        ])!;

        Assert.Equal(-4.67m, Math.Round(cost.AaveNetApyPercent!.Value, 2));
        Assert.Equal(2.62m, Math.Round(cost.PercentOfDebt, 2));
        Assert.Equal(4.51m, Math.Round(cost.PercentOfNetWorth!.Value, 2));
    }

    [Fact]
    public void Current_CollateralEarnsMore_IsACostBelowZeroAndAPositiveNetApy()
    {
        var cost = NetBorrowRateCalculator.Current([new NetCostBalance(10_000, 1_000, 3, 5)])!;

        Assert.Equal(-250m, cost.NetUsd);
        Assert.Equal(-25m, cost.PercentOfDebt);
        Assert.True(cost.AaveNetApyPercent > 0);
    }

    [Fact]
    public void Current_WithoutNetWorth_HasNoShareOfIt()
    {
        var cost = NetBorrowRateCalculator.Current([new NetCostBalance(1_000, 1_000, 1, 5)])!;

        Assert.Equal(4m, cost.PercentOfDebt);
        Assert.Null(cost.PercentOfNetWorth);
        Assert.Null(cost.AaveNetApyPercent);
    }

    [Fact]
    public void Current_WithoutDebt_IsNull() =>
        Assert.Null(NetBorrowRateCalculator.Current([new NetCostBalance(1_000, 0, 1, 5)]));
}
