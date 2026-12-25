using LpDashboard.Infrastructure.Persistence;
using Microsoft.AspNetCore.Mvc;

namespace LpDashboard.Api.Controllers;

/// <summary><see cref="SizeBytes"/> is null when the size is not known (any database but SQLite).</summary>
public sealed record DatabaseDto(long? SizeBytes);

[ApiController]
[Route("api/database")]
public sealed class DatabaseController(AppDbContext db) : ControllerBase
{
    /// <summary>Size of the database on disk. Kept off /health, which is open without a login.</summary>
    [HttpGet]
    public DatabaseDto Get() => new(DatabaseSize.Bytes(db));
}
