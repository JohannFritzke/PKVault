using System.IO.Abstractions.TestingHelpers;
using Moq;
using PKVault.Core;
using PKVault.Core.SampleSave;

public class SampleSaveCleanupTests
{
    private static readonly string SamplePath = FileIOService.NormalizePath(SettingsService.DefaultSavePath);

    private static SettingsDTO Settings(string[] globs) => new(
        BuildID: default, RuntimeSystem: RuntimeSystem.WINDOWS, SourceProvider: SourceProvider.GithubRelease, FlatpakMigrated: false,
        Version: "", PkhexVersion: "", AppDirectory: "app", SettingsPath: "", UserId: "",
        SettingsMutable: new(
            DB_PATH: "db", SAVE_GLOBS: globs, PKM_EXTERNAL_GLOBS: [], STORAGE_PATH: "storage", BACKUP_PATH: "backup",
            LANGUAGE: "en", HIDE_CHEATS: false, SKIP_LEGALITY_CHECKS: false
        )
    );

    private static (SampleSaveCleanup cleanup, Mock<ISettingsService> settings, MockFileSystem fs, List<string> log) New(string[] globs, bool fileExists, bool backupFails = false)
    {
        var fs = new MockFileSystem();
        if (fileExists)
            fs.AddFile(SamplePath, new MockFileData([ 1, 2, 3 ]));
        var log = new List<string>();
        var settings = new Mock<ISettingsService>();
        settings.Setup(x => x.GetSettings()).Returns(Settings(globs));
        settings.Setup(x => x.UpdateSettings(It.IsAny<SettingsMutableDTO>(), false, true, It.IsAny<DataUpdateFlags>()))
            .Callback(() => log.Add("settings"))
            .Returns(Task.CompletedTask);
        var cleanup = new SampleSaveCleanup(settings.Object, fs, () =>
        {
            if (backupFails)
                throw new IOException("disk full");
            log.Add(fs.File.Exists(SamplePath) ? "backup with sample" : "backup without sample");
            return Task.CompletedTask;
        });
        return (cleanup, settings, fs, log);
    }

    [Fact]
    public async Task Sample_BackedUpThenRemovedFromListAndDeleted()
    {
        var (cleanup, settings, fs, log) = New([ SettingsService.DefaultSavePath, "D:/saves/*.sav" ], fileExists: true);

        Assert.True(await cleanup.Run());

        Assert.Equal([ "backup with sample", "settings" ], log);
        settings.Verify(x => x.UpdateSettings(
            It.Is<SettingsMutableDTO>(s => s.SAVE_GLOBS.SequenceEqual(new[] { "D:/saves/*.sav" })),
            false, true, It.IsAny<DataUpdateFlags>()), Times.Once);
        Assert.False(fs.File.Exists(SamplePath));
    }

    [Fact]
    public async Task NotInList_NothingTouched()
    {
        var (cleanup, settings, fs, log) = New([ "D:/saves/*.sav" ], fileExists: true);

        Assert.False(await cleanup.Run());

        Assert.Empty(log);
        settings.Verify(x => x.UpdateSettings(It.IsAny<SettingsMutableDTO>(), It.IsAny<bool>(), It.IsAny<bool>(), It.IsAny<DataUpdateFlags>()), Times.Never);
        // the file is only removed together with its list entry
        Assert.True(fs.File.Exists(SamplePath));
    }

    [Fact]
    public async Task InListButFileMissing_OnlyRemovedFromList()
    {
        var (cleanup, _, _, log) = New([ SettingsService.DefaultSavePath ], fileExists: false);

        Assert.True(await cleanup.Run());

        Assert.Equal([ "settings" ], log);
    }

    [Fact]
    public async Task BackupFails_NothingRemoved()
    {
        var (cleanup, settings, fs, _) = New([ SettingsService.DefaultSavePath ], fileExists: true, backupFails: true);

        Assert.False(await cleanup.Run());

        settings.Verify(x => x.UpdateSettings(It.IsAny<SettingsMutableDTO>(), It.IsAny<bool>(), It.IsAny<bool>(), It.IsAny<DataUpdateFlags>()), Times.Never);
        Assert.True(fs.File.Exists(SamplePath));
    }
}
