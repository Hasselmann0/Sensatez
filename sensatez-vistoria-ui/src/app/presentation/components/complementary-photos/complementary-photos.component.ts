import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal
} from '@angular/core';
import { InspectionStore } from '../../../application/stores/inspection.store';
import {
  InspectionDetailResponse,
  InspectionPhotoResponse,
  InspectionStatus,
  PhotoUploadStage
} from '../../../domain/models/inspection.model';

@Component({
  selector: 'app-complementary-photos',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="flex flex-col gap-3.5 pb-4 max-w-md mx-auto w-full">
      @if (isLocked()) {
        <div class="px-3.5 py-2.5 rounded-[12px] bg-[#EF4444]/10 border border-[#EF4444]/35 flex items-center gap-2.5">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#EF4444" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="shrink-0" aria-hidden="true">
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
          <p class="font-body text-[12px] leading-4 text-[#FCA5A5]">
            Vistoria cancelada — envio e edição de fotos complementares bloqueados.
          </p>
        </div>
      }

      <!-- Cabeçalho Seção 7 -->
      <div class="p-4 rounded-[14px] bg-[var(--dark-card)] border border-[var(--dark-border)] flex flex-col gap-2">
        <div class="flex items-start justify-between gap-2">
          <div class="flex flex-col gap-0.5">
            <span class="font-body text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--brand-gold)]">
              Seção 7 do Laudo
            </span>
            <h2 class="font-display text-[16px] font-bold text-[var(--dark-text)]">
              Registro Fotográfico Complementar
            </h2>
          </div>

          <span class="py-1 px-2.5 rounded-[7px] bg-[var(--brand-gold)]/15 border border-[var(--brand-gold)]/30 text-[var(--brand-gold)] font-display text-[11px] font-bold shrink-0">
            {{ photos().length }} {{ photos().length === 1 ? 'foto' : 'fotos' }}
          </span>
        </div>

        <p class="font-body text-[12px] leading-[18px] text-[var(--dark-muted)]">
          Registre chaves, controles, medidores de água/energia/gás, caixa de correio ou detalhes gerais do imóvel.
        </p>
      </div>

      <!-- Botões Grandes de Captura (Tirar Foto / Galeria >= 48px) -->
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
          [disabled]="isLocked()"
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
          [disabled]="isLocked()"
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

      <!-- Grade 2 Colunas -->
      @if (photos().length === 0 && pendingExtraUploads().length === 0) {
        <div class="p-6 rounded-[14px] bg-[var(--dark-card)] border border-dashed border-[var(--dark-border)] text-center flex flex-col items-center gap-2">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--dark-muted)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
            <circle cx="8.5" cy="8.5" r="1.5" />
            <polyline points="21 15 16 10 5 21" />
          </svg>
          <p class="font-body text-[12px] leading-[18px] text-[var(--dark-muted)]">
            Nenhuma foto complementar registrada ainda. Use <strong class="text-[var(--dark-text)]">Tirar Foto</strong> ou <strong class="text-[var(--dark-text)]">Galeria</strong> para adicionar.
          </p>
        </div>
      } @else {
        <div class="grid grid-cols-2 gap-2.5">
          @for (photo of photos(); track photo.id; let idx = $index) {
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

                <!-- Badge FOTO EXTRA 0X -->
                <div class="absolute top-1.5 left-1.5 py-0.5 px-1.5 rounded-[5px] bg-[#0D0D10]/85 backdrop-blur-sm">
                  <span class="font-body text-[10px] font-bold leading-3.5 text-[var(--brand-gold)]">
                    FOTO EXTRA {{ formatPhotoNumber(idx + 1) }}
                  </span>
                </div>

                <!-- Botão Excluir -->
                @if (!isLocked() && confirmDeletePhotoId() !== photo.id) {
                  <button
                    type="button"
                    (click)="requestDeletePhoto(photo.id)"
                    [disabled]="inspectionStore.deletingPhotoId() === photo.id"
                    aria-label="Excluir foto complementar"
                    class="absolute top-1 right-1 min-w-[44px] min-h-[44px] rounded-[9px] flex items-start justify-end p-1"
                  >
                    <span class="size-7 rounded-[7px] bg-[#0D0D10]/80 hover:bg-[#EF4444] text-[var(--dark-text)] flex items-center justify-center backdrop-blur-sm transition">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <line x1="18" y1="6" x2="6" y2="18" />
                        <line x1="6" y1="6" x2="18" y2="18" />
                      </svg>
                    </span>
                  </button>
                }

                <!-- Confirmação Inline -->
                @if (confirmDeletePhotoId() === photo.id && !isLocked()) {
                  <div class="absolute inset-0 bg-[#0D0D10]/90 backdrop-blur-sm p-2 flex flex-col items-center justify-center gap-2 text-center">
                    <span class="font-body text-[11px] font-semibold text-white">
                      Excluir foto?
                    </span>
                    <div class="flex items-center gap-1.5 w-full">
                      <button
                        type="button"
                        (click)="cancelDeletePhoto()"
                        class="min-h-[44px] flex-1 rounded-[8px] bg-[var(--dark-elevated)] border border-[var(--dark-border)] text-[11px] font-semibold text-[var(--dark-text)]"
                      >
                        Não
                      </button>
                      <button
                        type="button"
                        (click)="confirmAndDeletePhoto(photo.id)"
                        [disabled]="inspectionStore.deletingPhotoId() === photo.id"
                        class="min-h-[44px] flex-1 rounded-[8px] bg-[#EF4444] text-[11px] font-bold text-white disabled:opacity-60"
                      >
                        {{ inspectionStore.deletingPhotoId() === photo.id ? '...' : 'Sim' }}
                      </button>
                    </div>
                  </div>
                }
              </div>

              <!-- Input editável Ambiente / local -->
              <div class="flex items-center gap-1">
                <label [attr.for]="'extra-caption-' + photo.id" class="sr-only">
                  Ambiente ou local da Foto Extra {{ formatPhotoNumber(idx + 1) }}
                </label>
                <input
                  [id]="'extra-caption-' + photo.id"
                  type="text"
                  maxlength="300"
                  [value]="getPhotoCaption(photo)"
                  [disabled]="isLocked()"
                  (input)="onPhotoCaptionInput(photo.id, $event)"
                  (blur)="savePhotoCaption(photo)"
                  (keydown.enter)="savePhotoCaption(photo)"
                  placeholder="Ambiente / local..."
                  class="min-h-[44px] w-full min-w-0 px-2.5 rounded-[8px] bg-[var(--dark-bg)] border border-[var(--dark-border)] font-body text-[11px] font-medium leading-4 text-[var(--dark-text)] placeholder:text-[var(--dark-muted)]/70 focus:outline-none focus:border-[var(--brand-gold)] disabled:opacity-60 transition"
                />

                @if (inspectionStore.savingPhotoId() === photo.id) {
                  <span class="min-w-[44px] min-h-[44px] shrink-0 flex items-center justify-center" aria-label="Salvando legenda">
                    <span class="size-3.5 rounded-full border-2 border-[var(--brand-gold)]/30 border-t-[var(--brand-gold)] animate-spin"></span>
                  </span>
                } @else if (isPhotoCaptionDirty(photo) && !isLocked()) {
                  <button
                    type="button"
                    (mousedown)="$event.preventDefault()"
                    (click)="savePhotoCaption(photo)"
                    aria-label="Salvar ambiente ou local"
                    title="Salvar"
                    class="min-w-[44px] min-h-[44px] shrink-0 rounded-[8px] bg-[var(--brand-gold)]/20 border border-[var(--brand-gold)] text-[var(--brand-gold)] flex items-center justify-center active:scale-95 transition"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  </button>
                }
              </div>
            </article>
          }

          @for (pending of pendingExtraUploads(); track pending.localId; let pIdx = $index) {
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

                <!-- Badge FOTO EXTRA 0X -->
                <div class="absolute top-1.5 left-1.5 z-10 py-0.5 px-1.5 rounded-[5px] bg-[#0D0D10]/85 backdrop-blur-sm">
                  <span class="font-body text-[10px] font-bold leading-3.5 text-[var(--brand-gold)]">
                    FOTO EXTRA {{ formatPhotoNumber(photos().length + pIdx + 1) }}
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
              <div class="min-h-[44px] w-full px-2.5 rounded-[8px] bg-[var(--dark-bg)]/60 border border-[var(--dark-border)]/70 flex items-center">
                <span class="font-body text-[11px] font-medium leading-4 text-[var(--dark-muted)] truncate">
                  {{ pending.localDetail }}
                </span>
              </div>
            </article>
          }
        </div>
      }
    </section>
  `
})
export class ComplementaryPhotosComponent {
  protected readonly inspectionStore = inject(InspectionStore);

  readonly inspection = input.required<InspectionDetailResponse>();
  readonly readonlyMode = input<boolean>(false);

  protected readonly photoCaptions = signal<Record<string, string>>({});
  protected readonly confirmDeletePhotoId = signal<string | null>(null);

  protected readonly isLocked = computed(
    () => this.readonlyMode() || this.inspection().status === InspectionStatus.Cancelled
  );

  protected readonly photos = computed<InspectionPhotoResponse[]>(() =>
    [...(this.inspection().complementaryPhotos ?? [])].sort(
      (a, b) => a.sortOrder - b.sortOrder
    )
  );
  protected readonly pendingExtraUploads = computed(() =>
    this.inspectionStore
      .pendingPhotoUploads()
      .filter(u => u.inspectionId === this.inspection().id && u.isComplementary)
  );

  private loadedInspectionId: string | null = null;

  constructor() {
    effect(
      () => {
        const detail = this.inspection();
        if (!detail) return;

        const list = detail.complementaryPhotos ?? [];
        if (this.loadedInspectionId !== detail.id) {
          this.loadedInspectionId = detail.id;
          const map: Record<string, string> = {};
          for (const photo of list) {
            map[photo.id] = photo.localDetail;
          }
          this.photoCaptions.set(map);
          this.confirmDeletePhotoId.set(null);
        } else {
          this.syncNewPhotoCaptions(list);
        }
      },
      { allowSignalWrites: true }
    );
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

  protected onFilesSelected(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const files = inputEl.files ? Array.from(inputEl.files) : [];
    inputEl.value = '';

    if (!files.length || this.isLocked()) {
      return;
    }

    this.inspectionStore.enqueueRoomPhotos(
      this.inspection().id,
      null,
      'Complementar',
      files,
      { isComplementary: true, existingPhotoCount: this.photos().length }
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

  protected onPhotoCaptionInput(photoId: string, event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.photoCaptions.update(map => ({ ...map, [photoId]: value }));
  }

  protected savePhotoCaption(photo: InspectionPhotoResponse): void {
    if (this.isLocked()) return;

    const raw = this.photoCaptions()[photo.id];
    if (raw === undefined) return;

    const trimmed = raw.trim();
    if (!trimmed) {
      this.photoCaptions.update(map => ({ ...map, [photo.id]: photo.localDetail }));
      return;
    }

    if (trimmed === photo.localDetail.trim()) {
      return;
    }

    this.inspectionStore.updatePhoto(
      this.inspection().id,
      photo.id,
      { localDetail: trimmed, sortOrder: photo.sortOrder },
      updated => {
        this.photoCaptions.update(map => ({ ...map, [updated.id]: updated.localDetail }));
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
    if (this.isLocked()) return;
    this.inspectionStore.deletePhoto(this.inspection().id, photoId, () => {
      this.confirmDeletePhotoId.set(null);
      this.photoCaptions.update(map => {
        const next = { ...map };
        delete next[photoId];
        return next;
      });
    });
  }
}
