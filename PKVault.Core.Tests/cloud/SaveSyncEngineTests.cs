using PKVault.Core.Cloud.SaveSync;
using static PKVault.Core.Cloud.SaveSync.SaveSyncDecision;

public class SaveSyncEngineTests
{
    private static readonly string A = new('a', 64);
    private static readonly string B = new('b', 64);
    private static readonly string C = new('c', 64);

    private static LocalSave Local(string sha, int play = 100) => new(sha, play);
    private static SaveBase Base(string id, string sha, int play = 100) => new(id, sha, play);
    private static CloudSave Cloud(string id, string sha, int play = 100, bool enabled = true) =>
        new("1", enabled, new SaveVersion(id, sha, play, null, null, "PC", "f.sav", DateTime.UnixEpoch));

    private static SaveSyncDecision Decide(LocalSave? local, SaveBase? b, CloudSave? cloud, bool excluded = false) =>
        SaveSyncEngine.Decide(local, b, cloud, excluded);

    [Fact]
    public void NothingChanged() => Assert.Equal(NOTHING, Decide(Local(A), Base("v1", A), Cloud("v1", A)));

    [Fact]
    public void OnlyLocalChanged_Upload() => Assert.Equal(UPLOAD, Decide(Local(B, 200), Base("v1", A), Cloud("v1", A)));

    [Fact]
    public void OnlyCloudChanged_Download() => Assert.Equal(DOWNLOAD, Decide(Local(A), Base("v1", A), Cloud("v2", B, 200)));

    [Theory]
    [InlineData(200, 300)]  // cloud has more play time
    [InlineData(300, 200)]  // this computer has more play time: still asks (both directions)
    public void BothChanged_Conflict(int localPlay, int cloudPlay) =>
        Assert.Equal(CONFLICT, Decide(Local(B, localPlay), Base("v1", A), Cloud("v2", C, cloudPlay)));

    [Fact]
    public void BothChangedToSameContent_Link() => Assert.Equal(LINK, Decide(Local(B), Base("v1", A), Cloud("v2", B)));

    [Fact]
    public void NewVersionWithSameContent_Link() => Assert.Equal(LINK, Decide(Local(A), Base("v1", A), Cloud("v2", A)));

    [Fact]
    public void PlayTimeWentDown_ConflictTime() => Assert.Equal(CONFLICT_TIME, Decide(Local(B, 50), Base("v1", A, 100), Cloud("v1", A, 100)));

    [Fact]
    public void FirstContact_Equal_Link() => Assert.Equal(LINK, Decide(Local(A), null, Cloud("v1", A)));

    [Fact]
    public void FirstContact_Different_Ask() => Assert.Equal(FIRST_CONTACT, Decide(Local(A), null, Cloud("v1", B)));

    [Fact]
    public void NewSave_Upload() => Assert.Equal(UPLOAD, Decide(Local(A), null, null));

    [Fact]
    public void NotOnThisComputer_Import() => Assert.Equal(IMPORT, Decide(null, null, Cloud("v1", A)));

    [Fact]
    public void RemovedHereWhileOn_ImportedAgain() => Assert.Equal(IMPORT, Decide(null, Base("v1", A), Cloud("v1", A)));

    [Fact]
    public void NowhereWithContent_Nothing() => Assert.Equal(NOTHING, Decide(null, null, null));

    [Fact]
    public void Disabled_NeitherSentNorImported()
    {
        Assert.Equal(DISABLED, Decide(Local(B), Base("v1", A), Cloud("v1", A, enabled: false)));
        Assert.Equal(DISABLED, Decide(null, null, Cloud("v1", A, enabled: false)));
    }

    [Fact]
    public void DeletedFromCloud_StaysOffHere() => Assert.Equal(CLOUD_DELETED, Decide(Local(A), Base("v1", A), null));

    [Fact]
    public void ExcludedHere_NotSent() => Assert.Equal(EXCLUDED, Decide(Local(A), null, null, excluded: true));

    [Fact]
    public void Conflicts()
    {
        Assert.True(SaveSyncEngine.IsConflict(CONFLICT));
        Assert.True(SaveSyncEngine.IsConflict(CONFLICT_TIME));
        Assert.True(SaveSyncEngine.IsConflict(FIRST_CONTACT));
        Assert.False(SaveSyncEngine.IsConflict(DOWNLOAD));
    }
}
