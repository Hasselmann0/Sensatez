namespace Sensatez.Infra.AI;

public sealed class GeminiOptions
{
    public const string SectionName = "Ai";

    public string ApiKey { get; set; } = string.Empty;
    public string Model { get; set; } = "gemini-3.5-flash-lite";
    public int TimeoutSeconds { get; set; } = 45;
    public int MaxPhotosPerRequest { get; set; } = 6;

    public bool IsConfigured => !string.IsNullOrWhiteSpace(ApiKey);
}
