import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal
} from '@angular/core';
import { InspectionStore } from '../../../application/stores/inspection.store';
import { NotificationStore } from '../../../application/stores/notification.store';
import {
  AiRoomAnalysisResponse,
  ChecklistItemUpsertRequest,
  InspectionItemCondition,
  InspectionPhotoResponse,
  InspectionRoomResponse,
  PhotoUploadStage
} from '../../../domain/models/inspection.model';

interface DraftChecklistItem {
  localKey: string;
  id: string | null;
  category: string;
  condition: InspectionItemCondition;
  observations: string;
  isAiSuggested: boolean;
}

interface ConditionButtonOption {
  value: InspectionItemCondition;
  label: string;
  activeClass: string;
}

const TOP_ROW_CONDITIONS: ReadonlyArray<ConditionButtonOption> = [
  {
    value: InspectionItemCondition.Good,
    label: 'Bom',
    activeClass: 'bg-[#10B981]/20 border-[#10B981] text-[#10B981] font-bold'
  },
  {
    value: InspectionItemCondition.Regular,
    label: 'Regular',
    activeClass: 'bg-[#F59E0B]/20 border-[#F59E0B] text-[#F59E0B] font-bold'
  },
  {
    value: InspectionItemCondition.Poor,
    label: 'Ruim',
    activeClass: 'bg-[#EF4444]/20 border-[#EF4444] text-[#EF4444] font-bold'
  }
];

const BOTTOM_ROW_CONDITIONS: ReadonlyArray<ConditionButtonOption> = [
  {
    value: InspectionItemCondition.NotApplicable,
    label: 'Não se aplica',
    activeClass: 'bg-[#71717A]/25 border-[#71717A] text-[#E4E4E7] font-bold'
  },
  {
    value: InspectionItemCondition.NotTested,
    label: 'Não testado',
    activeClass: 'bg-[#64748B]/25 border-[#64748B] text-[#CBD5E1] font-bold'
  }
];

@Component({
  selector: 'app-room-editor',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col gap-3.5 pb-4">
      @if (readonlyMode()) {
        <div class="px-3.5 py-2.5 rounded-[12px] bg-[#EF4444]/10 border border-[#EF4444]/35 flex items-center gap-2.5">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#EF4444" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="shrink-0" aria-hidden="true">
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
          <p class="font-body text-[12px] leading-4 text-[#FCA5A5]">
            Vistoria cancelada — edição de fotos, IA e checklist bloqueada.
          </p>
        </div>
      }

      <!-- Header do Ambiente (5.X + Nome Editável + Excluir Inline) -->
      <section class="p-3.5 rounded-[14px] bg-[var(--dark-card)] border border-[var(--dark-border)] flex flex-col gap-2.5">
        <div class="flex items-center gap-2">
          <span class="shrink-0 px-2.5 py-1.5 rounded-[8px] bg-[var(--brand-gold)]/15 border border-[var(--brand-gold)]/35 font-display text-[13px] font-bold leading-4 text-[var(--brand-gold)]">
            5.{{ roomIndex() }}
          </span>

          <div class="flex-1 min-w-0">
            <label [attr.for]="'room-name-' + room().id" class="sr-only">
              Nome do ambiente
            </label>
            <input
              [id]="'room-name-' + room().id"
              type="text"
              maxlength="120"
              [value]="draftName()"
              [disabled]="readonlyMode()"
              (input)="onRoomNameInput($event)"
              placeholder="Nome do ambiente..."
              class="min-h-[42px] w-full px-3 rounded-[10px] bg-[var(--dark-elevated)] border border-[var(--dark-border)] font-display text-[14px] font-semibold text-[var(--dark-text)] placeholder:text-[var(--dark-muted)] focus:outline-none focus:border-[var(--brand-gold)] disabled:opacity-60 transition"
            />
          </div>

          @if (!readonlyMode()) {
            <button
              type="button"
              (click)="toggleConfirmDeleteRoom()"
              [disabled]="isDeletingThisRoom()"
              aria-label="Excluir ambiente"
              title="Excluir ambiente"
              class="min-w-[42px] min-h-[42px] rounded-[10px] bg-[var(--dark-elevated)] border border-[var(--dark-border)] hover:border-[#EF4444]/60 text-[var(--dark-muted)] hover:text-[#EF4444] flex items-center justify-center shrink-0 active:scale-95 disabled:opacity-50 transition"
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                <path d="M10 11v6" />
                <path d="M14 11v6" />
                <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
              </svg>
            </button>
          }
        </div>

        <div class="flex items-center justify-between gap-2 text-[11px] font-body text-[var(--dark-muted)]">
          <span>
            {{ room().photos.length }} {{ room().photos.length === 1 ? 'foto' : 'fotos' }} •
            {{ draftItems().length }} {{ draftItems().length === 1 ? 'item' : 'itens' }}
          </span>

          @if (isDirty()) {
            <span class="inline-flex items-center gap-1.5 text-[#F59E0B] font-semibold">
              <span class="size-1.5 rounded-full bg-[#F59E0B]"></span>
              Alterações não salvas
            </span>
          } @else if (justSaved()) {
            <span class="inline-flex items-center gap-1 text-[#10B981] font-semibold">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              Ambiente salvo
            </span>
          }
        </div>

        <!-- Confirmação Inline Segura de Exclusão de Ambiente -->
        @if (confirmDeleteRoom() && !readonlyMode()) {
          <div class="p-3 rounded-[10px] bg-[#EF4444]/10 border border-[#EF4444]/40 flex flex-col gap-2.5">
            <p class="font-body text-[12px] leading-4 text-[#FCA5A5]">
              Remover o ambiente <strong class="text-[var(--dark-text)]">{{ draftName() || room().name }}</strong> e todas as fotos vinculadas? Esta ação não pode ser desfeita.
            </p>
            <div class="flex items-center gap-2">
              <button
                type="button"
                (click)="cancelDeleteRoom()"
                [disabled]="isDeletingThisRoom()"
                class="min-h-[40px] flex-1 px-3 rounded-[8px] bg-[var(--dark-elevated)] border border-[var(--dark-border)] font-body text-[12px] font-semibold text-[var(--dark-text)] active:scale-[0.98] transition"
              >
                Cancelar
              </button>
              <button
                type="button"
                (click)="confirmAndDeleteRoom()"
                [disabled]="isDeletingThisRoom()"
                class="min-h-[40px] flex-1 px-3 rounded-[8px] bg-[#EF4444] text-white font-display text-[12px] font-bold flex items-center justify-center gap-1.5 active:scale-[0.98] disabled:opacity-60 transition"
              >
                @if (isDeletingThisRoom()) {
                  <span class="size-3.5 rounded-full border-2 border-white/30 border-t-white animate-spin"></span>
                  <span>Excluindo...</span>
                } @else {
                  <span>Sim, excluir</span>
                }
              </button>
            </div>
          </div>
        }
      </section>

      <!-- Captura de Fotos (2 botões >= 48px lado a lado — Opção 1B) -->
      <section class="flex flex-col gap-2.5">
        <input
          #cameraInput
          type="file"
          accept="image/*"
          capture="environment"
          class="hidden"
          (change)="onFilesSelected($event)"
        />
        <input
          #galleryInput
          type="file"
          accept="image/*"
          multiple
          class="hidden"
          (change)="onFilesSelected($event)"
        />

        <div class="flex items-center gap-2.5">
          <button
            type="button"
            (click)="cameraInput.click()"
            [disabled]="readonlyMode()"
            class="min-h-[48px] h-12 flex items-center justify-center flex-1 rounded-[12px] gap-2 bg-[var(--brand-gold)] hover:bg-[var(--brand-gold-dark)] text-[var(--dark-bg)] font-display text-[14px] font-bold active:scale-[0.98] disabled:opacity-50 transition"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
              <circle cx="12" cy="13" r="4" />
            </svg>
            <span>Tirar Foto</span>
          </button>

          <button
            type="button"
            (click)="galleryInput.click()"
            [disabled]="readonlyMode()"
            class="min-h-[48px] h-12 flex items-center justify-center flex-1 rounded-[12px] gap-2 bg-[var(--dark-elevated)] border border-[var(--dark-border)] hover:border-[var(--brand-gold-dark)] text-[var(--dark-text)] font-display text-[14px] font-semibold active:scale-[0.98] disabled:opacity-50 transition"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
            <span>Galeria</span>
          </button>
        </div>

        <!-- Grade de Fotos (2 colunas — fiel à Opção 1B e ao PDF) -->
        @if (room().photos.length === 0 && pendingRoomUploads().length === 0) {
          <div class="p-4 rounded-[12px] bg-[var(--dark-card)] border border-dashed border-[var(--dark-border)] text-center flex flex-col items-center gap-1.5">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--dark-muted)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
              <circle cx="8.5" cy="8.5" r="1.5" />
              <polyline points="21 15 16 10 5 21" />
            </svg>
            <p class="font-body text-[12px] text-[var(--dark-muted)]">
              Nenhuma foto neste ambiente ainda. Use <strong class="text-[var(--dark-text)]">Tirar Foto</strong> ou <strong class="text-[var(--dark-text)]">Galeria</strong> para registrar.
            </p>
          </div>
        } @else {
          <div class="grid grid-cols-2 gap-2.5">
            @for (photo of room().photos; track photo.id; let idx = $index) {
              <article class="flex flex-col p-2 rounded-[12px] gap-2 bg-[var(--dark-card)] border border-[var(--dark-border)]">
                <!-- Thumbnail 4:3 -->
                <div class="relative aspect-[4/3] w-full rounded-[8px] overflow-hidden bg-[#1F242D]">
                  @if (photo.readUrl) {
                    <img
                      [src]="photo.readUrl"
                      [alt]="getPhotoCaption(photo)"
                      crossorigin="anonymous"
                      loading="lazy"
                      class="w-full h-full object-cover"
                    />
                  } @else {
                    <div class="w-full h-full flex items-center justify-center text-[var(--dark-muted)]">
                      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
                        <rect x="3" y="3" width="18" height="18" rx="2" />
                        <circle cx="8.5" cy="8.5" r="1.5" />
                        <path d="m21 15-5-5L5 21" />
                      </svg>
                    </div>
                  }

                  <!-- Pill FOTO 0X -->
                  <div class="absolute top-1.5 left-1.5 py-0.5 px-1.5 rounded-[5px] bg-[#0D0D10]/80 backdrop-blur-sm">
                    <span class="font-body text-[10px] font-bold leading-3.5 text-[var(--brand-gold)]">
                      FOTO {{ formatPhotoNumber(idx + 1) }}
                    </span>
                  </div>

                  <!-- Botão Excluir Foto -->
                  @if (!readonlyMode() && confirmDeletePhotoId() !== photo.id) {
                    <button
                      type="button"
                      (click)="requestDeletePhoto(photo.id)"
                      [disabled]="inspectionStore.deletingPhotoId() === photo.id"
                      aria-label="Excluir foto"
                      class="absolute top-1.5 right-1.5 size-7 rounded-[7px] bg-[#0D0D10]/80 hover:bg-[#EF4444] text-[var(--dark-text)] flex items-center justify-center backdrop-blur-sm active:scale-95 transition"
                    >
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <line x1="18" y1="6" x2="6" y2="18" />
                        <line x1="6" y1="6" x2="18" y2="18" />
                      </svg>
                    </button>
                  }

                  <!-- Confirmação Inline no Overlay da Foto -->
                  @if (confirmDeletePhotoId() === photo.id && !readonlyMode()) {
                    <div class="absolute inset-0 bg-[#0D0D10]/90 backdrop-blur-sm p-2 flex flex-col items-center justify-center gap-2 text-center">
                      <span class="font-body text-[11px] font-semibold text-white">
                        Excluir foto?
                      </span>
                      <div class="flex items-center gap-1.5 w-full">
                        <button
                          type="button"
                          (click)="cancelDeletePhoto()"
                          class="min-h-[34px] flex-1 rounded-[7px] bg-[var(--dark-elevated)] border border-[var(--dark-border)] text-[11px] font-semibold text-[var(--dark-text)]"
                        >
                          Não
                        </button>
                        <button
                          type="button"
                          (click)="confirmAndDeletePhoto(photo.id)"
                          [disabled]="inspectionStore.deletingPhotoId() === photo.id"
                          class="min-h-[34px] flex-1 rounded-[7px] bg-[#EF4444] text-[11px] font-bold text-white disabled:opacity-60"
                        >
                          {{ inspectionStore.deletingPhotoId() === photo.id ? '...' : 'Sim' }}
                        </button>
                      </div>
                    </div>
                  }
                </div>

                <!-- Input Local / detalhe com salvamento no blur ou botão -->
                <div class="flex items-center gap-1">
                  <label [attr.for]="'photo-caption-' + photo.id" class="sr-only">
                    Local ou detalhe da Foto {{ formatPhotoNumber(idx + 1) }}
                  </label>
                  <input
                    [id]="'photo-caption-' + photo.id"
                    type="text"
                    maxlength="200"
                    [value]="getPhotoCaption(photo)"
                    [disabled]="readonlyMode()"
                    (input)="onPhotoCaptionInput(photo.id, $event)"
                    (blur)="savePhotoCaption(photo)"
                    (keydown.enter)="savePhotoCaption(photo)"
                    placeholder="Local / detalhe..."
                    class="min-h-[36px] w-full min-w-0 px-2 rounded-[7px] bg-[var(--dark-bg)] border border-[var(--dark-border)] font-body text-[11px] font-medium leading-4 text-[var(--dark-text)] placeholder:text-[var(--dark-muted)]/70 focus:outline-none focus:border-[var(--brand-gold)] disabled:opacity-60 transition"
                  />

                  @if (inspectionStore.savingPhotoId() === photo.id) {
                    <span class="size-7 shrink-0 flex items-center justify-center" aria-label="Salvando legenda">
                      <span class="size-3.5 rounded-full border-2 border-[var(--brand-gold)]/30 border-t-[var(--brand-gold)] animate-spin"></span>
                    </span>
                  } @else if (isPhotoCaptionDirty(photo) && !readonlyMode()) {
                    <button
                      type="button"
                      (mousedown)="$event.preventDefault()"
                      (click)="savePhotoCaption(photo)"
                      aria-label="Salvar legenda da foto"
                      title="Salvar legenda"
                      class="size-8 shrink-0 rounded-[7px] bg-[var(--brand-gold)]/20 border border-[var(--brand-gold)] text-[var(--brand-gold)] flex items-center justify-center active:scale-95 transition"
                    >
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    </button>
                  }
                </div>
                @if (isAiSuggestedCaptionPending(photo) && !readonlyMode()) {
                  <span class="font-body text-[10px] font-semibold text-[var(--brand-gold)] leading-3.5 px-0.5">
                    Sugestão IA • revise e salve
                  </span>
                }
              </article>
            }

            @for (pending of pendingRoomUploads(); track pending.localId; let pIdx = $index) {
              <article
                [class]="pending.stage === 'error'
                  ? 'flex flex-col p-2 rounded-[12px] gap-2 bg-[var(--dark-card)] border border-[#EF4444]/60'
                  : 'flex flex-col p-2 rounded-[12px] gap-2 bg-[var(--dark-card)] border border-[var(--dark-border)]'"
              >
                <!-- Thumbnail 4:3 -->
                <div class="relative aspect-[4/3] w-full rounded-[8px] overflow-hidden bg-[#1F242D]">
                  <img
                    [src]="pending.previewUrl"
                    [alt]="pending.localDetail"
                    class="w-full h-full object-cover"
                  />

                  <!-- Pill FOTO 0X -->
                  <div class="absolute top-1.5 left-1.5 z-10 py-0.5 px-1.5 rounded-[5px] bg-[#0D0D10]/80 backdrop-blur-sm">
                    <span class="font-body text-[10px] font-bold leading-3.5 text-[var(--brand-gold)]">
                      FOTO {{ formatPhotoNumber(room().photos.length + pIdx + 1) }}
                    </span>
                  </div>

                  @if (pending.stage === 'error') {
                    <div class="absolute inset-0 bg-[#0D0D10]/85 p-2 flex flex-col items-center justify-center gap-2 text-center">
                      <span class="font-body text-[11px] font-semibold text-[#FCA5A5]">
                        Falha no envio
                      </span>
                      <div class="flex items-center gap-1.5 w-full">
                        <button
                          type="button"
                          (click)="inspectionStore.retryPendingUpload(pending.localId)"
                          class="min-h-[32px] flex-1 rounded-[7px] bg-[var(--brand-gold)] text-[11px] font-bold text-[var(--dark-bg)] active:scale-95 transition"
                        >
                          Tentar
                        </button>
                        <button
                          type="button"
                          (click)="inspectionStore.dismissPendingUpload(pending.localId)"
                          class="min-h-[32px] flex-1 rounded-[7px] bg-[var(--dark-elevated)] border border-[var(--dark-border)] text-[11px] font-semibold text-[var(--dark-text)] active:scale-95 transition"
                        >
                          Descartar
                        </button>
                      </div>
                    </div>
                  } @else {
                    <div class="absolute inset-0 bg-[#0D0D10]/72 backdrop-blur-[1px] flex flex-col items-center justify-center p-2.5 gap-1.5">
                      <span class="font-display text-[15px] font-bold text-[var(--dark-text)] tabular-nums leading-none">
                        {{ pending.progress }}%
                      </span>
                      <div class="w-full h-1.5 rounded-full bg-white/20 overflow-hidden">
                        <div
                          class="h-full rounded-full bg-[var(--brand-gold)] transition-all duration-150"
                          [style.width.%]="pending.progress"
                        ></div>
                      </div>
                      <span class="font-body text-[10px] font-semibold text-[var(--brand-gold)] leading-tight text-center">
                        {{ pendingStageLabel(pending.stage) }}
                      </span>
                    </div>
                  }
                </div>

                <!-- Legenda estática suave enquanto envia -->
                <div class="min-h-[36px] w-full px-2 rounded-[7px] bg-[var(--dark-bg)]/60 border border-[var(--dark-border)]/70 flex items-center">
                  <span class="font-body text-[11px] font-medium leading-4 text-[var(--dark-muted)] truncate">
                    {{ pending.localDetail }}
                  </span>
                </div>
              </article>
            }
          </div>
        }
      </section>

      <!-- Card Assistente IA (Opção 1B) -->
      <section class="flex flex-col gap-2">
        <div class="flex flex-col py-2.5 px-3 rounded-[12px] gap-1.5 bg-[var(--dark-card)] border border-[var(--dark-border)]">
          <label
            [attr.for]="'quick-notes-' + room().id"
            class="font-body text-[10px] font-semibold tracking-[0.06em] uppercase leading-3.5 text-[var(--dark-muted)]"
          >
            Notas rápidas de teste (para a IA)
          </label>
          <textarea
            [id]="'quick-notes-' + room().id"
            rows="2"
            maxlength="2000"
            [value]="draftQuickNotes()"
            [disabled]="readonlyMode()"
            (input)="onQuickNotesInput($event)"
            placeholder="Ex.: Descarga ok, torneira da pia pingando, tomada não testada..."
            class="w-full bg-transparent font-body text-[12px] leading-[18px] text-[var(--dark-text)] placeholder:text-[var(--dark-muted)]/65 focus:outline-none resize-none disabled:opacity-60"
          ></textarea>
        </div>

        @if (isAnalyzingThisRoom()) {
          @let job = currentRoomAiJob();
          <div
            role="status"
            aria-live="polite"
            [class]="isConsolidatingAi()
              ? 'rounded-[12px] p-3.5 bg-[var(--dark-card)] border border-[var(--brand-gold)]/70 flex flex-col gap-2.5'
              : 'rounded-[12px] p-3.5 bg-[var(--dark-card)] border border-[var(--brand-gold)]/55 flex flex-col gap-2.5'"
          >
            <!-- Linha 1: Header -->
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2 min-w-0">
                <span class="size-4 rounded-full border-2 border-[var(--brand-gold)]/30 border-t-[var(--brand-gold)] animate-spin shrink-0"></span>
                @if (isConsolidatingAi()) {
                  <span class="font-display text-[13px] font-bold text-[var(--brand-gold)] truncate">
                    Consolidando checklist...
                  </span>
                } @else if (job?.status === 'Queued') {
                  <span class="font-display text-[13px] font-bold text-[var(--dark-text)] truncate">
                    Preparando análise com IA...
                  </span>
                } @else {
                  <span class="font-display text-[13px] font-bold text-[var(--dark-text)] truncate">
                    Analisando fotos com IA
                  </span>
                }
              </div>

              @if (isConsolidatingAi() && job) {
                <span class="text-[11px] font-bold px-2 py-0.5 rounded-[6px] bg-[var(--status-bom)]/15 text-[var(--status-bom)] shrink-0">
                  {{ job.totalPhotos }}/{{ job.totalPhotos }} fotos
                </span>
              } @else if (job && job.totalBatches > 0) {
                <span class="text-[11px] font-bold px-2 py-0.5 rounded-[6px] bg-[var(--brand-gold)]/16 text-[var(--brand-gold)] shrink-0">
                  Lote {{ currentAiBatchDisplay() }}/{{ job.totalBatches }}
                </span>
              }
            </div>

            <!-- Linha 2: Barra de progresso linear -->
            <div class="w-full h-1.5 rounded-full overflow-hidden bg-[var(--dark-border)]">
              <div
                class="h-full rounded-full transition-all duration-500 bg-gradient-to-r from-[var(--brand-gold-dark)] to-[var(--brand-gold)]"
                [style.width.%]="aiProgressPercent()"
              ></div>
            </div>

            <!-- Linha 3: Contagem e % -->
            <div class="flex items-center justify-between font-body text-[11px] text-[var(--dark-muted)]">
              @if (isConsolidatingAi() && job) {
                <span>Unificando achados dos {{ job.totalBatches }} lotes</span>
              } @else if (job) {
                <span>{{ job.processedPhotos }} de {{ job.totalPhotos }} fotos analisadas</span>
              } @else {
                <span>Iniciando análise...</span>
              }
              <span class="font-semibold text-[var(--dark-text)] tabular-nums">{{ aiProgressPercent() }}%</span>
            </div>

            <!-- Linha 4: Subtexto de próxima etapa -->
            @if (job && !isConsolidatingAi() && job.totalBatches > 1) {
              <p class="font-body text-[11px] text-[var(--dark-muted)]">
                Próxima etapa: consolidação do checklist
              </p>
            }
          </div>
        } @else {
          <button
            type="button"
            (click)="analyzeWithAi()"
            [disabled]="readonlyMode() || room().photos.length === 0 || isAnalyzingThisRoom() || hasActivePendingUploadsInRoom()"
            class="min-h-[48px] flex items-center justify-between px-3.5 rounded-[12px] gap-2 border border-[var(--brand-gold)] bg-[var(--brand-gold)]/10 hover:bg-[var(--brand-gold)]/18 text-[var(--brand-gold)] font-display text-[14px] font-bold active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed transition"
          >
            <span class="flex items-center gap-2 min-w-0">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="shrink-0" aria-hidden="true">
                <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z" />
                <path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16z" />
              </svg>
              <span class="truncate">Analisar Ambiente com IA</span>
            </span>

            @if (room().photos.length > 0) {
              <span class="font-body text-[11px] font-semibold px-2 py-0.5 rounded-[6px] bg-[var(--brand-gold)]/16 text-[var(--dark-text)] shrink-0">
                {{ room().photos.length }} {{ room().photos.length === 1 ? 'foto' : 'fotos' }}
              </span>
            }
          </button>

          @if (room().photos.length === 0 && !readonlyMode()) {
            <p class="font-body text-[11px] text-[var(--dark-muted)] px-1">
              Envie ao menos 1 foto do ambiente para habilitar a análise automática com IA.
            </p>
          }

          @if (room().photos.length > aiMaxPhotosLimit && !readonlyMode()) {
            <p class="font-body text-[11px] text-[var(--dark-muted)] px-1">
              Este ambiente possui {{ room().photos.length }} fotos. A IA analisará as {{ aiMaxPhotosLimit }} primeiras em 5 lotes.
            </p>
          }
        }

        @if (aiReviewNotice()) {
          <div class="px-3.5 py-2.5 rounded-[10px] bg-[var(--brand-gold)]/12 border border-[var(--brand-gold)]/45 flex items-start gap-2">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--brand-gold)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="shrink-0 mt-0.5" aria-hidden="true">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="16" x2="12" y2="12" />
              <line x1="12" y1="8" x2="12.01" y2="8" />
            </svg>
            <p class="font-body text-[12px] leading-4 text-[var(--dark-text)]">
              {{ aiReviewNotice() }}
            </p>
          </div>
        }
      </section>

      <!-- Checklist Descritivo (Opção 1B) -->
      <section class="flex flex-col gap-3">
        <div class="flex items-center justify-between px-0.5">
          <h3 class="font-display text-[13px] font-bold tracking-[0.06em] uppercase text-[var(--brand-gold)]">
            Checklist Descritivo
          </h3>
          <span class="font-body text-[11px] text-[var(--dark-muted)]">
            {{ draftItems().length }} {{ draftItems().length === 1 ? 'categoria' : 'categorias' }}
          </span>
        </div>

        @for (item of draftItems(); track item.localKey; let i = $index) {
          <div class="flex flex-col p-3.5 rounded-[14px] gap-2.5 bg-[var(--dark-card)] border border-[var(--dark-border)]">
            <!-- Header do Item -->
            <div class="flex items-center justify-between gap-2">
              <div class="flex-1 min-w-0">
                <label [attr.for]="'item-cat-' + item.localKey" class="sr-only">
                  Categoria do item {{ i + 1 }}
                </label>
                <input
                  [id]="'item-cat-' + item.localKey"
                  type="text"
                  maxlength="150"
                  [value]="item.category"
                  [disabled]="readonlyMode()"
                  (input)="onItemCategoryInput(item.localKey, $event)"
                  placeholder="Nome da categoria..."
                  class="w-full bg-transparent font-display text-[14px] font-bold leading-5 text-[var(--dark-text)] placeholder:text-[var(--dark-muted)]/70 rounded-[6px] px-1 -mx-1 py-0.5 focus:outline-none focus:bg-[var(--dark-elevated)] focus:ring-1 focus:ring-[var(--brand-gold)] disabled:opacity-70 transition"
                />
              </div>

              <div class="flex items-center gap-1.5 shrink-0">
                @if (item.isAiSuggested) {
                  <span class="py-0.5 px-2 rounded-[6px] bg-[var(--brand-gold)]/18 border border-[var(--brand-gold)]/45 font-body text-[10px] font-bold leading-3.5 text-[var(--brand-gold)]">
                    Sugestão IA
                  </span>
                }

                @if (!readonlyMode()) {
                  <button
                    type="button"
                    (click)="removeChecklistItem(item.localKey)"
                    aria-label="Remover item do checklist"
                    title="Remover item"
                    class="size-8 rounded-[8px] text-[var(--dark-muted)] hover:text-[#EF4444] hover:bg-[#EF4444]/10 flex items-center justify-center active:scale-95 transition"
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <line x1="18" y1="6" x2="6" y2="18" />
                      <line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                  </button>
                }
              </div>
            </div>

            <!-- Grade Simétrica 3+2 para os 5 Critérios Oficiais (altura >= 40px) -->
            <div class="flex flex-col gap-1.5">
              <div class="grid grid-cols-3 gap-1.5">
                @for (option of topRowConditions; track option.value) {
                  <button
                    type="button"
                    (click)="setItemCondition(item.localKey, option.value)"
                    [disabled]="readonlyMode()"
                    [class]="conditionButtonClass(item.condition === option.value, option.activeClass)"
                  >
                    {{ option.label }}
                  </button>
                }
              </div>
              <div class="grid grid-cols-2 gap-1.5">
                @for (option of bottomRowConditions; track option.value) {
                  <button
                    type="button"
                    (click)="setItemCondition(item.localKey, option.value)"
                    [disabled]="readonlyMode()"
                    [class]="conditionButtonClass(item.condition === option.value, option.activeClass)"
                  >
                    {{ option.label }}
                  </button>
                }
              </div>
            </div>

            <!-- Observações do Item -->
            <div class="rounded-[8px] bg-[var(--dark-bg)] border border-[var(--dark-border)] focus-within:border-[var(--brand-gold)] transition">
              <label [attr.for]="'item-obs-' + item.localKey" class="sr-only">
                Observações de {{ item.category }}
              </label>
              <textarea
                [id]="'item-obs-' + item.localKey"
                rows="2"
                maxlength="2000"
                [value]="item.observations"
                [disabled]="readonlyMode()"
                (input)="onItemObservationsInput(item.localKey, $event)"
                placeholder="Observações técnicas do item..."
                class="w-full py-2 px-2.5 bg-transparent font-body text-[12px] leading-[18px] text-[var(--dark-text)] placeholder:text-[var(--dark-muted)]/60 focus:outline-none resize-y disabled:opacity-65"
              ></textarea>
            </div>
          </div>
        }

        <!-- Adicionar Item Personalizado -->
        @if (!readonlyMode()) {
          @if (addingCustomItem()) {
            <div class="p-3 rounded-[14px] bg-[var(--dark-card)] border border-[var(--brand-gold)]/50 flex flex-col gap-2.5">
              <label for="new-custom-item-category" class="font-body text-[11px] font-semibold text-[var(--brand-gold)]">
                Novo item personalizado do checklist
              </label>
              <input
                id="new-custom-item-category"
                type="text"
                maxlength="150"
                [value]="newCustomCategory()"
                (input)="onNewCustomCategoryInput($event)"
                (keydown.enter)="confirmAddCustomItem()"
                placeholder="Ex.: Ar-condicionado, Box blindex, Cortina..."
                class="min-h-[44px] w-full px-3 rounded-[10px] bg-[var(--dark-elevated)] border border-[var(--dark-border)] font-body text-[13px] text-[var(--dark-text)] placeholder:text-[var(--dark-muted)] focus:outline-none focus:border-[var(--brand-gold)]"
              />
              <div class="flex items-center gap-2">
                <button
                  type="button"
                  (click)="cancelAddCustomItem()"
                  class="min-h-[40px] flex-1 rounded-[10px] bg-[var(--dark-elevated)] border border-[var(--dark-border)] font-body text-[12px] font-semibold text-[var(--dark-muted)]"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  (click)="confirmAddCustomItem()"
                  [disabled]="!newCustomCategory().trim()"
                  class="min-h-[40px] flex-1 rounded-[10px] bg-[var(--brand-gold)] text-[var(--dark-bg)] font-display text-[12px] font-bold disabled:opacity-45"
                >
                  Adicionar
                </button>
              </div>
            </div>
          } @else {
            <button
              type="button"
              (click)="startAddCustomItem()"
              class="min-h-[46px] w-full rounded-[12px] bg-[var(--dark-card)] border border-dashed border-[var(--dark-border)] hover:border-[var(--brand-gold)] text-[var(--brand-gold)] font-display text-[13px] font-semibold flex items-center justify-center gap-1.5 active:scale-[0.99] transition"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              <span>Adicionar item personalizado</span>
            </button>
          }
        }
      </section>

      <!-- Barra Fixa Inferior: Salvar Ambiente -->
      @if (!readonlyMode()) {
        <div class="sticky bottom-0 z-10 -mx-5 px-5 pt-3 pb-3.5 bg-[var(--dark-bg)]/95 backdrop-blur-md border-t border-[var(--dark-border)] mt-1">
          <button
            type="button"
            (click)="saveRoom()"
            [disabled]="inspectionStore.savingRoom() || isAnalyzingThisRoom()"
            class="min-h-[48px] w-full rounded-[12px] bg-[var(--brand-gold)] hover:bg-[var(--brand-gold-dark)] text-[var(--dark-bg)] font-display text-[14px] font-bold flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-55 transition"
          >
            @if (inspectionStore.savingRoom()) {
              <span class="size-4 rounded-full border-2 border-[var(--dark-bg)]/30 border-t-[var(--dark-bg)] animate-spin"></span>
              <span>Salvando ambiente...</span>
            } @else if (justSaved() && !isDirty()) {
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              <span>Ambiente Salvo</span>
            } @else {
              @if (isDirty()) {
                <span class="size-2 rounded-full bg-[var(--dark-bg)]"></span>
              }
              <span>Salvar Ambiente</span>
            }
          </button>
        </div>
      }
    </div>
  `
})
export class RoomEditorComponent {
  protected readonly inspectionStore = inject(InspectionStore);
  private readonly notificationStore = inject(NotificationStore);

  readonly inspectionId = input.required<string>();
  readonly room = input.required<InspectionRoomResponse>();
  readonly roomIndex = input.required<number>();
  readonly readonlyMode = input<boolean>(false);

  readonly roomDeleted = output<string>();
  readonly dirtyChange = output<boolean>();

  protected readonly topRowConditions = TOP_ROW_CONDITIONS;
  protected readonly bottomRowConditions = BOTTOM_ROW_CONDITIONS;

  protected readonly draftName = signal<string>('');
  protected readonly draftQuickNotes = signal<string>('');
  protected readonly draftItems = signal<DraftChecklistItem[]>([]);
  protected readonly photoCaptions = signal<Record<string, string>>({});
  protected readonly aiSuggestedCaptionPhotoIds = signal<Record<string, boolean>>({});

  protected readonly isDirty = signal<boolean>(false);
  protected readonly justSaved = signal<boolean>(false);
  protected readonly aiReviewNotice = signal<string | null>(null);
  protected readonly confirmDeleteRoom = signal<boolean>(false);
  protected readonly confirmDeletePhotoId = signal<string | null>(null);
  protected readonly addingCustomItem = signal<boolean>(false);
  protected readonly newCustomCategory = signal<string>('');

  protected readonly aiMaxPhotosLimit = 30;

  protected readonly pendingRoomUploads = computed(() =>
    this.inspectionStore
      .pendingPhotoUploads()
      .filter(
        u =>
          u.inspectionId === this.inspectionId() &&
          !u.isComplementary &&
          u.roomId === this.room().id
      )
  );
  protected readonly hasActivePendingUploadsInRoom = computed(() =>
    this.pendingRoomUploads().some(u => u.stage !== 'error')
  );

  protected readonly isAnalyzingThisRoom = computed(
    () => this.inspectionStore.analyzingRoomId() === this.room().id
  );
  protected readonly isDeletingThisRoom = computed(
    () => this.inspectionStore.deletingRoomId() === this.room().id
  );
  protected readonly currentRoomAiJob = computed(() => {
    const job = this.inspectionStore.activeAiJob();
    return job && job.roomId === this.room().id ? job : null;
  });
  protected readonly aiProgressPercent = computed(() => {
    const job = this.currentRoomAiJob();
    if (!job) return 8;
    if (job.status === 'Completed') return 100;
    if (job.status === 'Consolidating') return 92;
    if (job.status === 'Queued') return 8;
    if (job.totalPhotos <= 0) return 15;
    const ratio = job.processedPhotos / job.totalPhotos;
    return Math.min(85, Math.max(12, Math.round(12 + ratio * 73)));
  });
  protected readonly isConsolidatingAi = computed(
    () => this.currentRoomAiJob()?.status === 'Consolidating'
  );
  protected readonly currentAiBatchDisplay = computed(() =>
    Math.max(1, this.currentRoomAiJob()?.currentBatch ?? 1)
  );

  private readonly destroyRef = inject(DestroyRef);
  private destroyed = false;
  private loadedRoomId: string | null = null;
  private localKeySeq = 0;
  private draftRevision = 0;
  private persistInFlight: Promise<boolean> | null = null;
  private trailingAutoSavePending = false;
  private savedTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.destroyed = true;
      if (this.savedTimer) {
        clearTimeout(this.savedTimer);
        this.savedTimer = null;
      }
    });

    effect(
      () => {
        const currentRoom = this.room();
        if (!currentRoom) return;

        if (this.loadedRoomId !== currentRoom.id) {
          this.loadedRoomId = currentRoom.id;
          this.hydrateFromRoom(currentRoom);
        } else {
          this.syncNewPhotoCaptions(currentRoom.photos);
        }
      },
      { allowSignalWrites: true }
    );
  }

  private hydrateFromRoom(room: InspectionRoomResponse): void {
    this.draftRevision++;
    this.trailingAutoSavePending = false;
    this.draftName.set(room.name);
    this.draftQuickNotes.set(room.inspectorQuickNotes ?? '');
    this.draftItems.set(
      [...room.checklistItems]
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map(item => ({
          localKey: item.id || `item-${++this.localKeySeq}`,
          id: item.id,
          category: item.category,
          condition: item.condition,
          observations: item.observations ?? '',
          isAiSuggested: item.isAiSuggested
        }))
    );

    const captions: Record<string, string> = {};
    for (const photo of room.photos) {
      captions[photo.id] = photo.localDetail;
    }
    this.photoCaptions.set(captions);
    this.aiSuggestedCaptionPhotoIds.set({});

    this.setDirty(false);
    this.justSaved.set(false);
    this.aiReviewNotice.set(null);
    this.confirmDeleteRoom.set(false);
    this.confirmDeletePhotoId.set(null);
    this.addingCustomItem.set(false);
    this.newCustomCategory.set('');
  }

  private syncNewPhotoCaptions(photos: InspectionPhotoResponse[]): void {
    const existing = this.photoCaptions();
    const next: Record<string, string> = {};
    let changed = false;

    for (const photo of photos) {
      if (photo.id in existing) {
        next[photo.id] = existing[photo.id];
      } else {
        next[photo.id] = photo.localDetail;
        changed = true;
      }
    }

    if (Object.keys(existing).length !== Object.keys(next).length) {
      changed = true;
    }

    if (changed) {
      this.photoCaptions.set(next);
    }
  }

  private setDirty(dirty: boolean): void {
    this.isDirty.set(dirty);
    if (dirty) {
      this.justSaved.set(false);
    }
    this.dirtyChange.emit(dirty);
  }

  protected onRoomNameInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.draftRevision++;
    this.draftName.set(value);
    this.setDirty(true);
  }

  protected onQuickNotesInput(event: Event): void {
    const value = (event.target as HTMLTextAreaElement).value;
    this.draftRevision++;
    this.draftQuickNotes.set(value);
    this.setDirty(true);
  }

  protected toggleConfirmDeleteRoom(): void {
    this.confirmDeleteRoom.update(v => !v);
  }

  protected cancelDeleteRoom(): void {
    this.confirmDeleteRoom.set(false);
  }

  protected confirmAndDeleteRoom(): void {
    const roomId = this.room().id;
    this.inspectionStore.deleteRoom(this.inspectionId(), roomId, () => {
      this.confirmDeleteRoom.set(false);
      this.roomDeleted.emit(roomId);
    });
  }

  protected onFilesSelected(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const files = inputEl.files ? Array.from(inputEl.files) : [];
    // Sempre limpar input.value para permitir tirar ou selecionar fotos novamente
    inputEl.value = '';

    if (!files.length || this.readonlyMode()) {
      return;
    }

    const currentRoom = this.room();
    const roomName = this.draftName().trim() || currentRoom.name;

    this.inspectionStore.enqueueRoomPhotos(
      this.inspectionId(),
      currentRoom.id,
      roomName,
      files,
      {
        isComplementary: false,
        existingPhotoCount: currentRoom.photos.length
      }
    );
  }

  protected pendingStageLabel(stage: PhotoUploadStage): string {
    switch (stage) {
      case 'queued':
        return 'Na fila...';
      case 'compressing':
        return 'Comprimindo...';
      case 'uploading':
        return 'Enviando...';
      case 'confirming':
        return 'Salvando...';
      default:
        return 'Erro no envio';
    }
  }

  protected formatPhotoNumber(index: number): string {
    return String(index).padStart(2, '0');
  }

  protected getPhotoCaption(photo: InspectionPhotoResponse): string {
    return this.photoCaptions()[photo.id] ?? photo.localDetail;
  }

  protected isPhotoCaptionDirty(photo: InspectionPhotoResponse): boolean {
    const draft = (this.photoCaptions()[photo.id] ?? photo.localDetail).trim();
    return draft.length > 0 && draft !== photo.localDetail.trim();
  }

  protected isAiSuggestedCaptionPending(photo: InspectionPhotoResponse): boolean {
    return Boolean(this.aiSuggestedCaptionPhotoIds()[photo.id]) && this.isPhotoCaptionDirty(photo);
  }

  protected onPhotoCaptionInput(photoId: string, event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.photoCaptions.update(map => ({ ...map, [photoId]: value }));
  }

  protected savePhotoCaption(photo: InspectionPhotoResponse): void {
    if (this.readonlyMode()) return;

    const raw = this.photoCaptions()[photo.id];
    if (raw === undefined) return;

    const trimmed = raw.trim();
    if (!trimmed) {
      // Backend exige LocalDetail não vazio; restaurar legenda anterior
      this.photoCaptions.update(map => ({ ...map, [photo.id]: photo.localDetail }));
      return;
    }

    if (trimmed === photo.localDetail.trim()) {
      return;
    }

    this.inspectionStore.updatePhoto(
      this.inspectionId(),
      photo.id,
      { localDetail: trimmed, sortOrder: photo.sortOrder },
      updated => {
        this.photoCaptions.update(map => ({ ...map, [updated.id]: updated.localDetail }));
        this.aiSuggestedCaptionPhotoIds.update(map => {
          if (!map[updated.id]) return map;
          const next = { ...map };
          delete next[updated.id];
          return next;
        });
      }
    );
  }

  protected requestDeletePhoto(photoId: string): void {
    this.confirmDeletePhotoId.set(photoId);
  }

  protected cancelDeletePhoto(): void {
    this.confirmDeletePhotoId.set(null);
  }

  protected confirmAndDeletePhoto(photoId: string): void {
    this.inspectionStore.deletePhoto(this.inspectionId(), photoId, () => {
      this.confirmDeletePhotoId.set(null);
      this.photoCaptions.update(map => {
        const next = { ...map };
        delete next[photoId];
        return next;
      });
      this.aiSuggestedCaptionPhotoIds.update(map => {
        if (!map[photoId]) return map;
        const next = { ...map };
        delete next[photoId];
        return next;
      });
    });
  }

  protected async analyzeWithAi(): Promise<void> {
    if (this.readonlyMode() || this.room().photos.length === 0 || this.hasActivePendingUploadsInRoom()) {
      return;
    }

    const currentRoom = this.room();
    const trimmedNotes = this.draftQuickNotes().trim();
    const persistedNotes = (currentRoom.inspectorQuickNotes ?? '').trim();

    // Salva alterações pendentes do rascunho (nome, notas rápidas ou categorias) antes de enviar à IA
    if (this.isDirty() || trimmedNotes !== persistedNotes) {
      const savedBeforeAi = await this.persistRoomDraft(false);
      if (!savedBeforeAi) {
        return;
      }
    }

    const analysis = await this.inspectionStore.analyzeRoomWithAiAsync(
      this.inspectionId(),
      currentRoom.id
    );

    if (!analysis || this.destroyed || this.room().id !== currentRoom.id) {
      return;
    }

    await this.applyAiAnalysis(analysis);
  }

  private async applyAiAnalysis(analysis: AiRoomAnalysisResponse): Promise<void> {
    const targetRoomId = this.room().id;
    const currentItems = [...this.draftItems()];
    const existingKeys = new Set(currentItems.map(item => this.normalizeText(item.category)));

    for (const suggestion of analysis.checklistSuggestions ?? []) {
      const normalizedCategory = this.normalizeText(suggestion.category);
      if (!normalizedCategory) continue;

      const matchIndex = currentItems.findIndex(
        item => this.normalizeText(item.category) === normalizedCategory
      );

      if (matchIndex >= 0) {
        currentItems[matchIndex] = {
          ...currentItems[matchIndex],
          condition: suggestion.suggestedCondition,
          observations: suggestion.suggestedObservations ?? currentItems[matchIndex].observations,
          isAiSuggested: true
        };
      } else if (!existingKeys.has(normalizedCategory)) {
        existingKeys.add(normalizedCategory);
        currentItems.push({
          localKey: `ai-${++this.localKeySeq}`,
          id: null,
          category: suggestion.category.trim(),
          condition: suggestion.suggestedCondition,
          observations: suggestion.suggestedObservations ?? '',
          isAiSuggested: true
        });
      }
    }

    this.draftRevision++;
    this.draftItems.set(currentItems);
    this.setDirty(true);

    // Salva automaticamente o checklist gerado pela IA no banco
    const checklistSaved = await this.persistRoomDraft(false, { silentValidation: true });

    if (this.destroyed || this.room().id !== targetRoomId) {
      return;
    }

    // Identifica legendas sugeridas pela IA para fotos que ainda possuem legenda genérica e salva automaticamente
    const roomPhotos = this.room().photos;
    const currentRoomName = this.draftName().trim() || this.room().name;
    const pendingCaptionUpdates: Record<string, string> = {};
    const batchCaptionPayload: Array<{ photoId: string; localDetail: string; sortOrder: number }> = [];

    for (const captionSuggestion of analysis.photoCaptionSuggestions ?? []) {
      const suggested = captionSuggestion.suggestedLocalDetail?.trim();
      if (!suggested) continue;

      const photo = roomPhotos.find(p => p.id === captionSuggestion.photoId);
      if (!photo) continue;

      const currentCaption = this.getPhotoCaption(photo);
      if (this.isGenericPhotoCaption(currentCaption, currentRoomName)) {
        pendingCaptionUpdates[photo.id] = suggested;
        batchCaptionPayload.push({
          photoId: photo.id,
          localDetail: suggested,
          sortOrder: photo.sortOrder
        });
      }
    }

    let savedCaptionsCount = 0;
    let pendingManualCaptionsCount = 0;

    if (batchCaptionPayload.length > 0) {
      this.photoCaptions.update(map => ({ ...map, ...pendingCaptionUpdates }));

      const savedPhotos = await this.inspectionStore.updatePhotoCaptionsBatchAsync(
        this.inspectionId(),
        batchCaptionPayload
      );

      if (this.destroyed || this.room().id !== targetRoomId) {
        return;
      }

      const savedIds = new Set(savedPhotos.map(p => p.id));
      savedCaptionsCount = savedIds.size;

      const failedFlags: Record<string, boolean> = {};
      for (const item of batchCaptionPayload) {
        if (!savedIds.has(item.photoId)) {
          failedFlags[item.photoId] = true;
          pendingManualCaptionsCount++;
        }
      }

      this.aiSuggestedCaptionPhotoIds.update(map => {
        const next = { ...map };
        for (const id of savedIds) {
          delete next[id];
        }
        return { ...next, ...failedFlags };
      });
    }

    if (checklistSaved) {
      this.flashJustSavedIndicator();
    }

    const captionsNote =
      savedCaptionsCount > 0 && pendingManualCaptionsCount === 0
        ? ` ${savedCaptionsCount} ${savedCaptionsCount === 1 ? 'legenda salva' : 'legendas salvas'} automaticamente.`
        : pendingManualCaptionsCount > 0
          ? ` ${savedCaptionsCount} salvas e ${pendingManualCaptionsCount} pendentes para confirmação manual.`
          : '';

    const saveSuffix = checklistSaved
      ? ' Checklist salvo automaticamente — se editar algo manualmente, clique em "Salvar Ambiente".'
      : ' Revise os itens abaixo e clique em "Salvar Ambiente".';

    let noticeMessage = `Análise da IA concluída.${captionsNote}${saveSuffix}`;
    if (analysis.analyzedPhotosCount && analysis.analyzedPhotosCount > 0) {
      const batches = analysis.batchesProcessed ?? 1;
      if (batches > 1) {
        if (analysis.totalPhotosInRoom && analysis.analyzedPhotosCount < analysis.totalPhotosInRoom) {
          noticeMessage = `Análise concluída para ${analysis.analyzedPhotosCount} de ${analysis.totalPhotosInRoom} fotos (${batches} lotes consolidados).${captionsNote}${saveSuffix}`;
        } else {
          noticeMessage = `Todas as ${analysis.analyzedPhotosCount} fotos (${batches} lotes) foram analisadas e consolidadas.${captionsNote}${saveSuffix}`;
        }
      } else {
        noticeMessage = `Análise concluída para ${analysis.analyzedPhotosCount} ${analysis.analyzedPhotosCount === 1 ? 'foto' : 'fotos'}.${captionsNote}${saveSuffix}`;
      }
    }

    this.aiReviewNotice.set(noticeMessage);
    this.notificationStore.success(
      checklistSaved
        ? 'Análise da IA aplicada e salva automaticamente! Se fizer edições manuais, clique em Salvar Ambiente.'
        : 'Sugestões da IA aplicadas! Revise os itens e clique em Salvar Ambiente.',
      'Assistente IA'
    );
  }

  private isGenericPhotoCaption(caption: string, roomName: string): boolean {
    const trimmed = caption.trim();
    if (!trimmed) return true;
    if (/^foto\s*\d+$/i.test(trimmed)) return true;
    if (/[—–-]\s*foto\s*\d+$/i.test(trimmed)) return true;
    if (/^foto\s+complementar\s*\d+$/i.test(trimmed)) return true;
    if (this.normalizeText(trimmed) === this.normalizeText(roomName)) return true;
    return false;
  }

  private normalizeText(value: string | null | undefined): string {
    return (value ?? '').trim().toLocaleLowerCase('pt-BR');
  }

  protected conditionButtonClass(isActive: boolean, activeClass: string): string {
    const base =
      'min-h-[42px] px-2 rounded-[8px] border font-body text-[12px] leading-4 flex items-center justify-center text-center active:scale-[0.98] disabled:opacity-60 transition';
    return isActive
      ? `${base} ${activeClass}`
      : `${base} bg-[var(--dark-elevated)] border-[var(--dark-border)] text-[var(--dark-muted)] font-semibold hover:text-[var(--dark-text)]`;
  }

  protected setItemCondition(localKey: string, condition: InspectionItemCondition): void {
    if (this.readonlyMode()) return;
    this.draftRevision++;
    this.draftItems.update(items =>
      items.map(item => (item.localKey === localKey ? { ...item, condition } : item))
    );
    this.setDirty(true);
    void this.autoSaveRoomDraft();
  }

  protected onItemCategoryInput(localKey: string, event: Event): void {
    const category = (event.target as HTMLInputElement).value;
    this.draftRevision++;
    this.draftItems.update(items =>
      items.map(item => (item.localKey === localKey ? { ...item, category } : item))
    );
    this.setDirty(true);
  }

  protected onItemObservationsInput(localKey: string, event: Event): void {
    const observations = (event.target as HTMLTextAreaElement).value;
    this.draftRevision++;
    this.draftItems.update(items =>
      items.map(item => (item.localKey === localKey ? { ...item, observations } : item))
    );
    this.setDirty(true);
  }

  protected removeChecklistItem(localKey: string): void {
    if (this.readonlyMode()) return;
    this.draftRevision++;
    this.draftItems.update(items => items.filter(item => item.localKey !== localKey));
    this.setDirty(true);
    void this.autoSaveRoomDraft();
  }

  protected startAddCustomItem(): void {
    this.newCustomCategory.set('');
    this.addingCustomItem.set(true);
  }

  protected cancelAddCustomItem(): void {
    this.addingCustomItem.set(false);
    this.newCustomCategory.set('');
  }

  protected onNewCustomCategoryInput(event: Event): void {
    this.newCustomCategory.set((event.target as HTMLInputElement).value);
  }

  protected confirmAddCustomItem(): void {
    const category = this.newCustomCategory().trim();
    if (!category) return;

    this.draftRevision++;
    this.draftItems.update(items => [
      ...items,
      {
        localKey: `custom-${++this.localKeySeq}`,
        id: null,
        category,
        condition: InspectionItemCondition.Good,
        observations: '',
        isAiSuggested: false
      }
    ]);
    this.addingCustomItem.set(false);
    this.newCustomCategory.set('');
    this.setDirty(true);
    void this.autoSaveRoomDraft();
  }

  protected async saveRoom(): Promise<void> {
    if (this.readonlyMode()) return;
    const saved = await this.persistRoomDraft(true);
    if (saved) {
      this.aiReviewNotice.set(null);
      this.flashJustSavedIndicator();
    }
  }

  private flashJustSavedIndicator(): void {
    this.justSaved.set(true);
    if (this.savedTimer) {
      clearTimeout(this.savedTimer);
    }
    this.savedTimer = setTimeout(() => {
      this.justSaved.set(false);
    }, 3500);
  }

  private async autoSaveRoomDraft(): Promise<boolean> {
    if (this.readonlyMode() || this.destroyed) {
      return false;
    }

    if (this.persistInFlight) {
      this.trailingAutoSavePending = true;
      return this.persistInFlight;
    }

    const saved = await this.persistRoomDraft(false, { silentValidation: true });
    if (saved && !this.destroyed && !this.isDirty()) {
      this.flashJustSavedIndicator();
    }
    return saved;
  }

  private async persistRoomDraft(
    notifySuccess: boolean,
    options?: { silentValidation?: boolean }
  ): Promise<boolean> {
    if (this.persistInFlight) {
      await this.persistInFlight;
    }

    const run = this.executePersistRoomDraft(notifySuccess, options);
    this.persistInFlight = run;

    try {
      return await run;
    } finally {
      if (this.persistInFlight === run) {
        this.persistInFlight = null;
      }

      if (this.trailingAutoSavePending && !this.destroyed && this.isDirty()) {
        this.trailingAutoSavePending = false;
        void this.autoSaveRoomDraft();
      }
    }
  }

  private async executePersistRoomDraft(
    notifySuccess: boolean,
    options?: { silentValidation?: boolean }
  ): Promise<boolean> {
    const silentValidation = options?.silentValidation ?? false;
    const trimmedName = this.draftName().trim();
    if (!trimmedName) {
      if (!silentValidation) {
        this.notificationStore.warning('Informe o nome do ambiente antes de salvar.');
      }
      return false;
    }

    const items = this.draftItems();
    const hasEmptyCategory = items.some(item => !item.category.trim());
    if (hasEmptyCategory) {
      if (!silentValidation) {
        this.notificationStore.warning(
          'Preencha ou remova os itens do checklist que estão sem categoria.'
        );
      }
      return false;
    }

    const checklistItems: ChecklistItemUpsertRequest[] = items.map((item, idx) => ({
      id: item.id,
      category: item.category.trim(),
      condition: item.condition,
      observations: item.observations.trim() || null,
      isAiSuggested: item.isAiSuggested,
      sortOrder: idx + 1
    }));

    const currentRoom = this.room();
    const targetRoomId = currentRoom.id;
    const capturedRevision = this.draftRevision;

    const updated = await this.inspectionStore.updateRoomAsync(
      this.inspectionId(),
      targetRoomId,
      {
        name: trimmedName,
        sortOrder: currentRoom.sortOrder,
        inspectorQuickNotes: this.draftQuickNotes().trim() || null,
        checklistItems
      },
      { notifySuccess }
    );

    if (!updated) {
      return false;
    }

    if (this.destroyed || this.room().id !== targetRoomId) {
      return true;
    }

    // Só sobrescreve o rascunho local e limpa dirty se não houve nova edição enquanto salvava
    if (this.draftRevision === capturedRevision) {
      this.draftName.set(updated.name);
      this.draftQuickNotes.set(updated.inspectorQuickNotes ?? '');
      this.draftItems.set(
        [...updated.checklistItems]
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map(item => ({
            localKey: item.id || `item-${++this.localKeySeq}`,
            id: item.id,
            category: item.category,
            condition: item.condition,
            observations: item.observations ?? '',
            isAiSuggested: item.isAiSuggested
          }))
      );
      this.setDirty(false);
    }

    return true;
  }
}
