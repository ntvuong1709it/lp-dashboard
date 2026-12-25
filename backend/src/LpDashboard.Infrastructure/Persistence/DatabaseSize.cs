using Microsoft.EntityFrameworkCore;

namespace LpDashboard.Infrastructure.Persistence;

public static class DatabaseSize
{
    /// <summary>
    /// Bytes the SQLite database takes on disk: the main file plus the write-ahead log, where recent writes sit in WAL mode.
    /// Null for other databases and when there is no file.
    /// </summary>
    public static long? Bytes(AppDbContext db)
    {
        if (!db.Database.IsSqlite()) return null;

        var file = new FileInfo(db.Database.GetDbConnection().DataSource);
        if (!file.Exists) return null;

        var log = new FileInfo(file.FullName + "-wal");
        return file.Length + (log.Exists ? log.Length : 0);
    }
}
