using LpDashboard.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace LpDashboard.Domain.Tests;

public sealed class DatabaseSizeTests : IDisposable
{
    private readonly string _path = Path.Combine(Path.GetTempPath(), $"lpdash-size-{Guid.NewGuid():N}.db");

    [Fact]
    public void AddsTheWriteAheadLogToTheMainFile()
    {
        File.WriteAllBytes(_path, new byte[4096]);
        File.WriteAllBytes(_path + "-wal", new byte[1000]);

        Assert.Equal(5096, Measure($"Data Source={_path}"));
    }

    [Fact]
    public void WithoutAWriteAheadLog_IsTheMainFile()
    {
        File.WriteAllBytes(_path, new byte[4096]);

        Assert.Equal(4096, Measure($"Data Source={_path}"));
    }

    [Fact]
    public void WithoutAFile_IsUnknown()
    {
        Assert.Null(Measure($"Data Source={_path}"));
        Assert.Null(Measure("Data Source=:memory:"));
    }

    [Fact]
    public void Postgres_IsUnknown()
    {
        using var db = new AppDbContext(new DbContextOptionsBuilder<AppDbContext>().UseNpgsql("Host=localhost;Database=x").Options);

        Assert.Null(DatabaseSize.Bytes(db));
    }

    private static long? Measure(string connectionString)
    {
        using var db = new AppDbContext(new DbContextOptionsBuilder<AppDbContext>().UseSqlite(connectionString).Options);
        return DatabaseSize.Bytes(db);
    }

    public void Dispose()
    {
        File.Delete(_path);
        File.Delete(_path + "-wal");
    }
}
