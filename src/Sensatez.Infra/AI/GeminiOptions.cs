namespace Sensatez.Infra.AI;

public sealed class GeminiOptions
{
    public const string SectionName = "Ai";

    public string ApiKey { get; set; } = string.Empty;
    public string Model { get; set; } = "gemini-3.5-flash-lite";
    public int TimeoutSeconds { get; set; } = 45;
    public int MaxPhotosPerRequest { get; set; } = 6;
    public int BatchSize { get; set; } = 6;
    public int MaxTotalPhotosPerAnalysis { get; set; } = 30;
    public int MaxTransientRetries { get; set; } = 2;
    public int JobTtlMinutes { get; set; } = 15;
    public int MaxConcurrentJobs { get; set; } = 2;
    public string[] FallbackModels { get; set; } = ["gemini-2.5-flash-lite"];

    public bool IsConfigured => !string.IsNullOrWhiteSpace(ApiKey);
}
