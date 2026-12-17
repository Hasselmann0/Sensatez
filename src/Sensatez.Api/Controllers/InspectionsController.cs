using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Sensatez.Application.AI;
using Sensatez.Application.DTOs.Requests;
using Sensatez.Application.DTOs.Responses;
using Sensatez.Application.Services;
using Sensatez.Domain.Enums;

namespace Sensatez.Api.Controllers;

[Authorize]
[ApiController]
[Route("api/inspections")]
public class InspectionsController(
    IInspectionService inspectionService,
    IInspectionAiService inspectionAiService,
    IInspectionAiJobService inspectionAiJobService) : ControllerBase
{
    [HttpGet("room-templates")]
    public ActionResult<IReadOnlyList<RoomTemplateResponse>> GetRoomTemplates()
    {
        return Ok(inspectionService.GetRoomTemplates());
    }

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<InspectionSummaryResponse>>> GetAll(
        [FromQuery] Guid? propertyId = null,
        [FromQuery] InspectionStatus? status = null,
        [FromQuery] InspectionType? type = null,
        [FromQuery] string? search = null,
        CancellationToken ct = default)
    {
        var inspections = await inspectionService.GetAllAsync(propertyId, status, type, search, ct);
        return Ok(inspections);
    }

    [HttpPost]
    public async Task<ActionResult<InspectionDetailResponse>> Create(
        [FromBody] CreateInspectionRequest request,
        CancellationToken ct = default)
    {
        var inspectorUserId = GetAuthenticatedUserId();
        var response = await inspectionService.CreateAsync(request, inspectorUserId, ct);
        return CreatedAtAction(nameof(GetById), new { id = response.Id }, response);
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<InspectionDetailResponse>> GetById(Guid id, CancellationToken ct = default)
    {
        var inspection = await inspectionService.GetByIdAsync(id, ct);
        return Ok(inspection);
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<InspectionDetailResponse>> Update(
        Guid id,
        [FromBody] UpdateInspectionRequest request,
        CancellationToken ct = default)
    {
        var inspection = await inspectionService.UpdateAsync(id, request, ct);
        return Ok(inspection);
    }

    [HttpPatch("{id:guid}/status")]
    public async Task<ActionResult<InspectionDetailResponse>> UpdateStatus(
        Guid id,
        [FromBody] UpdateInspectionStatusRequest request,
        CancellationToken ct = default)
    {
        var inspection = await inspectionService.UpdateStatusAsync(id, request, ct);
        return Ok(inspection);
    }

    [HttpPost("{id:guid}/rooms")]
    public async Task<ActionResult<InspectionRoomResponse>> AddRoom(
        Guid id,
        [FromBody] CreateInspectionRoomRequest request,
        CancellationToken ct = default)
    {
        var room = await inspectionService.AddRoomAsync(id, request, ct);
        return StatusCode(StatusCodes.Status201Created, room);
    }

    [HttpPut("{id:guid}/rooms/{roomId:guid}")]
    public async Task<ActionResult<InspectionRoomResponse>> UpdateRoom(
        Guid id,
        Guid roomId,
        [FromBody] UpdateInspectionRoomRequest request,
        CancellationToken ct = default)
    {
        var room = await inspectionService.UpdateRoomAsync(id, roomId, request, ct);
        return Ok(room);
    }

    [HttpDelete("{id:guid}/rooms/{roomId:guid}")]
    public async Task<IActionResult> DeleteRoom(Guid id, Guid roomId, CancellationToken ct = default)
    {
        await inspectionService.DeleteRoomAsync(id, roomId, ct);
        return NoContent();
    }

    [HttpPost("{id:guid}/rooms/{roomId:guid}/analyze-ai")]
    [EnableRateLimiting("ai-vision")]
    public async Task<ActionResult<AiRoomAnalysisResponse>> AnalyzeRoomWithAi(
        Guid id,
        Guid roomId,
        CancellationToken ct = default)
    {
        var analysis = await inspectionAiService.AnalyzeRoomAsync(id, roomId, ct);
        return Ok(analysis);
    }

    [HttpPost("{id:guid}/rooms/{roomId:guid}/analyze-ai/jobs")]
    [EnableRateLimiting("ai-vision")]
    public async Task<ActionResult<AiRoomAnalysisJobResponse>> EnqueueRoomAnalysisWithAi(
        Guid id,
        Guid roomId,
        CancellationToken ct = default)
    {
        var userId = GetAuthenticatedUserId();
        var job = await inspectionAiJobService.EnqueueRoomAnalysisAsync(id, roomId, userId, ct);
        return StatusCode(StatusCodes.Status202Accepted, job);
    }

    [HttpGet("{id:guid}/rooms/{roomId:guid}/analyze-ai/jobs/{jobId:guid}")]
    [EnableRateLimiting("ai-job-poll")]
    public ActionResult<AiRoomAnalysisJobResponse> GetRoomAnalysisJobStatus(
        Guid id,
        Guid roomId,
        Guid jobId)
    {
        var userId = GetAuthenticatedUserId();
        var job = inspectionAiJobService.GetJobStatus(id, roomId, jobId, userId);
        return Ok(job);
    }

    [HttpPost("{id:guid}/photos/upload-url")]
    [EnableRateLimiting("storage-upload")]
    public async Task<ActionResult<PresignedUrlResponse>> RequestPhotoUploadUrl(
        Guid id,
        [FromBody] RequestPhotoUploadUrlRequest request,
        CancellationToken ct = default)
    {
        var response = await inspectionService.RequestPhotoUploadUrlAsync(id, request, ct);
        return Ok(response);
    }

    [HttpPost("{id:guid}/photos/confirm")]
    [EnableRateLimiting("storage-confirm")]
    public async Task<ActionResult<InspectionPhotoResponse>> ConfirmPhotoUpload(
        Guid id,
        [FromBody] ConfirmPhotoUploadRequest request,
        CancellationToken ct = default)
    {
        var photo = await inspectionService.ConfirmPhotoUploadAsync(id, request, ct);
        return StatusCode(StatusCodes.Status201Created, photo);
    }

    [HttpPatch("{id:guid}/photos/{photoId:guid}")]
    public async Task<ActionResult<InspectionPhotoResponse>> UpdatePhoto(
        Guid id,
        Guid photoId,
        [FromBody] UpdatePhotoRequest request,
        CancellationToken ct = default)
    {
        var photo = await inspectionService.UpdatePhotoAsync(id, photoId, request, ct);
        return Ok(photo);
    }

    [HttpDelete("{id:guid}/photos/{photoId:guid}")]
    public async Task<IActionResult> DeletePhoto(Guid id, Guid photoId, CancellationToken ct = default)
    {
        await inspectionService.DeletePhotoAsync(id, photoId, ct);
        return NoContent();
    }

    [HttpPut("{id:guid}/occurrences")]
    public async Task<ActionResult<IReadOnlyList<InspectionOccurrenceResponse>>> UpdateOccurrences(
        Guid id,
        [FromBody] UpdateOccurrencesRequest request,
        CancellationToken ct = default)
    {
        var occurrences = await inspectionService.UpdateOccurrencesAsync(id, request, ct);
        return Ok(occurrences);
    }

    [HttpPost("{id:guid}/pdf/upload-url")]
    [EnableRateLimiting("storage-upload")]
    public async Task<ActionResult<PresignedUrlResponse>> RequestPdfUploadUrl(
        Guid id,
        [FromBody] RequestPdfUploadUrlRequest request,
        CancellationToken ct = default)
    {
        var response = await inspectionService.RequestPdfUploadUrlAsync(id, request, ct);
        return Ok(response);
    }

    [HttpPost("{id:guid}/pdf/confirm")]
    [EnableRateLimiting("storage-confirm")]
    public async Task<ActionResult<DownloadUrlResponse>> ConfirmPdfUpload(
        Guid id,
        [FromBody] ConfirmPdfUploadRequest request,
        CancellationToken ct = default)
    {
        var response = await inspectionService.ConfirmPdfUploadAsync(id, request, ct);
        return Ok(response);
    }

    [HttpGet("{id:guid}/pdf/download-url")]
    public async Task<ActionResult<DownloadUrlResponse>> GetPdfDownloadUrl(
        Guid id,
        CancellationToken ct = default)
    {
        var response = await inspectionService.GetPdfDownloadUrlAsync(id, ct);
        return Ok(response);
    }

    private Guid GetAuthenticatedUserId()
    {
        var userIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? User.FindFirstValue("sub");

        if (!Guid.TryParse(userIdClaim, out var userId))
        {
            throw new UnauthorizedAccessException("Usuário autenticado não identificado.");
        }

        return userId;
    }
}
