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
import { NotificationStore } from '../../../application/stores/notification.store';
import {
  INSPECTION_STATUS_META,
  INSPECTION_TYPE_META,
  InspectionDetailResponse,
  InspectionItemCondition,
  InspectionStatus
} from '../../../domain/models/inspection.model';
import { SensatezPdfGeneratorService } from '../../../infrastructure/pdf/sensatez-pdf-generator.service';
import { PdfPreviewModalComponent } from '../pdf-preview-modal/pdf-preview-modal.component';

@Component({
  selector: 'app-agreements-review',
  standalone: true,
  imports: [PdfPreviewModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="flex flex-col gap-3.5 pb-6 max-w-md mx-auto w-full">
      @if (isLocked()) {
        <div class="px-3.5 py-2.5 rounded-[12px] bg-[#EF4444]/10 border border-[#EF4444]/35 flex items-center gap-2.5">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#EF4444" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="shrink-0" aria-hidden="true">
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
          <p class="font-body text-[12px] leading-4 text-[#FCA5A5]">
            Vistoria cancelada — edição e finalização bloqueadas. Você ainda pode gerar uma prévia do PDF.
          </p>
        </div>
      }

      <!-- Seção 8: Observações e Acordos entre as Partes -->
      <article class="p-4 rounded-[14px] bg-[var(--dark-card)] border border-[var(--dark-border)] flex flex-col gap-3">
        <div class="flex items-start justify-between gap-2">
          <div class="flex flex-col gap-0.5">
            <span class="font-body text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--brand-gold)]">
              Seção 8 do Laudo
            </span>
            <h2 class="font-display text-[15px] font-bold text-[var(--dark-text)]">
              Observações e Acordos entre as Partes
            </h2>
          </div>

          @if (isDirty()) {
            <span class="inline-flex items-center gap-1.5 text-[11px] font-body font-semibold text-[#F59E0B] shrink-0">
              <span class="size-1.5 rounded-full bg-[#F59E0B]"></span>
              Não salvo
            </span>
          } @else if (justSaved()) {
            <span class="inline-flex items-center gap-1 text-[11px] font-body font-semibold text-[#10B981] shrink-0">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              Salvo
            </span>
          }
        </div>

        <label for="agreements-notes-input" class="sr-only">
          Observações e Acordos entre as Partes
        </label>
        <textarea
          id="agreements-notes-input"
          rows="4"
          maxlength="4000"
          [value]="draftAgreements()"
          [disabled]="isLocked()"
          (input)="onAgreementsInput($event)"
          placeholder="Registre acordos de entrega de chaves, prazos de reparo combinados, observações sobre medidores ou ressalvas das partes..."
          class="w-full py-2.5 px-3 rounded-[10px] bg-[var(--dark-bg)] border border-[var(--dark-border)] font-body text-[13px] leading-[19px] text-[var(--dark-text)] placeholder:text-[var(--dark-muted)]/60 focus:outline-none focus:border-[var(--brand-gold)] resize-y disabled:opacity-60 transition"
        ></textarea>

        @if (!isLocked()) {
          <button
            type="button"
            (click)="saveAgreements()"
            [disabled]="inspectionStore.savingAgreements() || !isDirty()"
            class="min-h-[46px] w-full px-4 rounded-[12px] bg-[var(--dark-elevated)] border border-[var(--dark-border)] hover:border-[var(--brand-gold)] text-[var(--dark-text)] font-display text-[13px] font-bold flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-50 transition"
          >
            @if (inspectionStore.savingAgreements()) {
              <span class="size-4 rounded-full border-2 border-[var(--brand-gold)]/30 border-t-[var(--brand-gold)] animate-spin"></span>
              <span>Salvando observações...</span>
            } @else {
              <span>Salvar Observações</span>
            }
          </button>
        }
      </article>

      <!-- Card Resumo da Vistoria -->
      <article class="p-4 rounded-[14px] bg-[var(--dark-card)] border border-[var(--dark-border)] flex flex-col gap-3.5">
        <div class="flex items-center justify-between gap-2">
          <h2 class="font-display text-[15px] font-bold text-[var(--dark-text)]">
            Resumo da Vistoria
          </h2>
          <span class="py-0.5 px-2 rounded-[6px] font-body text-[11px] font-bold" [class]="statusMeta().badgeClass">
            {{ statusMeta().label }}
          </span>
        </div>

        <!-- Dados Principais -->
        <div class="p-3 rounded-[12px] bg-[var(--dark-elevated)] border border-[var(--dark-border)] flex flex-col gap-2 text-[12px] font-body">
          <div class="flex flex-col gap-0.5">
            <span class="text-[10px] uppercase tracking-[0.05em] text-[var(--dark-muted)]">Imóvel</span>
            <span class="font-semibold text-[var(--dark-text)] leading-[17px]">
              {{ formattedAddress() }}
            </span>
            @if (inspection().propertySnapshot.code) {
              <span class="text-[11px] font-semibold text-[var(--brand-gold)]">
                Cód. {{ inspection().propertySnapshot.code }} • {{ typeLabel() }}
              </span>
            }
          </div>

          <div class="h-px bg-[var(--dark-border)]"></div>

          <div class="grid grid-cols-1 gap-1.5">
            <div class="flex items-baseline justify-between gap-2">
              <span class="text-[var(--dark-muted)] shrink-0">Locador:</span>
              <span class="text-[var(--dark-text)] font-medium text-right truncate">
                {{ inspection().propertySnapshot.ownerName || '—' }}
              </span>
            </div>
            <div class="flex items-baseline justify-between gap-2">
              <span class="text-[var(--dark-muted)] shrink-0">Locatário:</span>
              <span class="text-[var(--dark-text)] font-medium text-right truncate">
                {{ inspection().propertySnapshot.tenantName || 'Não vinculado' }}
              </span>
            </div>
            <div class="flex items-baseline justify-between gap-2">
              <span class="text-[var(--dark-muted)] shrink-0">Vistoriador:</span>
              <span class="text-[var(--dark-text)] font-medium text-right truncate">
                {{ inspection().inspectorName || '—' }}
              </span>
            </div>
          </div>
        </div>

        <!-- Métricas -->
        <div class="grid grid-cols-3 gap-2">
          <div class="p-3 rounded-[10px] bg-[var(--dark-elevated)] border border-[var(--dark-border)] flex flex-col gap-0.5">
            <span class="font-body text-[10px] uppercase tracking-[0.05em] text-[var(--dark-muted)]">Ambientes</span>
            <span class="font-display text-[18px] font-bold text-[var(--dark-text)]">{{ roomsCount() }}</span>
          </div>
          <div class="p-3 rounded-[10px] bg-[var(--dark-elevated)] border border-[var(--dark-border)] flex flex-col gap-0.5">
            <span class="font-body text-[10px] uppercase tracking-[0.05em] text-[var(--dark-muted)]">Fotos totais</span>
            <span class="font-display text-[18px] font-bold text-[var(--brand-gold)]">{{ inspectionStore.totalPhotosCount() }}</span>
          </div>
          <div class="p-3 rounded-[10px] bg-[var(--dark-elevated)] border border-[var(--dark-border)] flex flex-col gap-0.5">
            <span class="font-body text-[10px] uppercase tracking-[0.05em] text-[var(--dark-muted)]">Ocorrências</span>
            <span class="font-display text-[18px] font-bold text-[var(--dark-text)]">{{ occurrencesCount() }}</span>
          </div>
        </div>

        <!-- Aviso se houver itens 'Não testado' -->
        @if (notTestedSummary().count > 0) {
          <div class="p-3 rounded-[12px] bg-[#F59E0B]/12 border border-[#F59E0B]/40 flex items-start gap-2.5">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#F59E0B" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="shrink-0 mt-0.5" aria-hidden="true">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
            <div class="flex flex-col gap-0.5">
              <span class="font-display text-[12px] font-bold text-[#F59E0B]">
                {{ notTestedSummary().count }}
                {{ notTestedSummary().count === 1 ? 'item marcado como "Não testado"' : 'itens marcados como "Não testado"' }}
              </span>
              <p class="font-body text-[11px] leading-4 text-[var(--dark-text)]/90">
                Ambientes: {{ notTestedSummary().roomNames.join(', ') }}. Revise antes de emitir o laudo definitivo, se necessário.
              </p>
            </div>
          </div>
        }
      </article>

      <!-- Card PDF Oficial da Sensatez (9 Seções) -->
      <article class="p-4 rounded-[14px] bg-[var(--dark-card)] border border-[var(--dark-border)] flex flex-col gap-3">
        <div class="flex items-start justify-between gap-2">
          <div class="flex flex-col gap-0.5">
            <span class="font-body text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--brand-gold)]">
              Seção 9 • Emissão e Nuvem
            </span>
            <h2 class="font-display text-[15px] font-bold text-[var(--dark-text)]">
              PDF Oficial da Sensatez (9 Seções)
            </h2>
          </div>

          @if (safePdfDownloadUrl()) {
            <span class="py-1 px-2 rounded-[6px] bg-[#10B981]/15 border border-[#10B981]/35 font-body text-[10px] font-bold text-[#10B981] shrink-0">
              PDF arquivado no R2
            </span>
          }
        </div>

        <p class="font-body text-[12px] leading-[18px] text-[var(--dark-muted)]">
          Gera o Termo de Vistoria completo com capa, critérios, ambientes, grade de fotos, ocorrências, fotos extras, acordos e bloco de assinaturas.
        </p>

        @if (safePdfDownloadUrl(); as downloadUrl) {
          <a
            [href]="downloadUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="min-h-[46px] px-4 rounded-[12px] bg-[#10B981]/12 border border-[#10B981]/45 hover:bg-[#10B981]/20 text-[#10B981] font-display text-[13px] font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            <span>Abrir / Baixar PDF arquivado</span>
          </a>
        }

        @if (r2FallbackNotice(); as r2Warning) {
          <div class="p-3 rounded-[10px] bg-[#F59E0B]/12 border border-[#F59E0B]/40 flex items-start gap-2">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#F59E0B" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="shrink-0 mt-0.5" aria-hidden="true">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            <p class="font-body text-[11px] leading-4 text-[var(--dark-text)]">
              {{ r2Warning }}
            </p>
          </div>
        }

        <div class="flex flex-col gap-2.5 pt-1">
          @if (inspectionStore.uploadingPhotos()) {
            <div class="p-3 rounded-[10px] bg-[#F59E0B]/12 border border-[#F59E0B]/40 flex items-start gap-2">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#F59E0B" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="shrink-0 mt-0.5" aria-hidden="true">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
              <p class="font-body text-[11px] leading-4 text-[#FCD34D]">
                Aguarde o envio das fotos em segundo plano terminar antes de gerar o PDF.
              </p>
            </div>
          }

          <!-- Botão secundário: Gerar Prévia do PDF -->
          <button
            type="button"
            (click)="generatePreviewPdf()"
            [disabled]="isBusy() || inspectionStore.uploadingPhotos()"
            class="min-h-[48px] w-full px-4 rounded-[12px] bg-[var(--dark-elevated)] border border-[var(--dark-border)] hover:border-[var(--brand-gold)] text-[var(--dark-text)] font-display text-[13px] font-bold flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-55 transition"
          >
            @if (inspectionStore.generatingPdf() && !finalizingFlow()) {
              <span class="size-4 rounded-full border-2 border-[var(--brand-gold)]/30 border-t-[var(--brand-gold)] animate-spin"></span>
              <span>Gerando prévia do PDF...</span>
            } @else {
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--brand-gold)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="16" y1="13" x2="8" y2="13" />
                <line x1="16" y1="17" x2="8" y2="17" />
              </svg>
              <span>Gerar Prévia do PDF</span>
            }
          </button>

          <!-- Botão primário dourado: Finalizar Vistoria e Arquivar PDF -->
          @if (!isLocked()) {
            <button
              type="button"
              (click)="finalizeAndArchivePdf()"
              [disabled]="isBusy() || inspectionStore.uploadingPhotos()"
              class="min-h-[48px] w-full px-4 rounded-[12px] bg-[var(--brand-gold)] hover:bg-[var(--brand-gold-dark)] text-[var(--dark-bg)] font-display text-[14px] font-bold flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-55 transition"
            >
              @if (finalizingFlow()) {
                <span class="size-4 rounded-full border-2 border-[var(--dark-bg)]/30 border-t-[var(--dark-bg)] animate-spin"></span>
                <span>{{ finalizeStepLabel() }}</span>
              } @else {
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                  <polyline points="22 4 12 14.01 9 11.01" />
                </svg>
                <span>Finalizar Vistoria e Arquivar PDF</span>
              }
            </button>
          }

          <!-- Botão discreto: Reabrir como Rascunho -->
          @if (isCompleted() && !isLocked()) {
            <button
              type="button"
              (click)="reopenAsDraft()"
              [disabled]="isBusy()"
              class="min-h-[44px] w-full px-4 rounded-[10px] bg-transparent border border-[var(--dark-border)] hover:border-[var(--dark-muted)] text-[var(--dark-muted)] hover:text-[var(--dark-text)] font-body text-[12px] font-semibold flex items-center justify-center gap-1.5 active:scale-[0.98] disabled:opacity-50 transition"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <polyline points="1 4 1 10 7 10" />
                <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
              </svg>
              <span>Reabrir como Rascunho</span>
            </button>
          }
        </div>
      </article>
    </section>

    @if (previewPdfBlob(); as blob) {
      <app-pdf-preview-modal
        [pdfBlob]="blob"
        [filename]="previewPdfFilename()"
        [title]="'Laudo — ' + (inspection().propertySnapshot.code || 'Vistoria')"
        (closed)="closePreviewModal()"
      />
    }
  `
})
export class AgreementsReviewComponent {
  protected readonly inspectionStore = inject(InspectionStore);
  private readonly notificationStore = inject(NotificationStore);
  private readonly pdfGenerator = inject(SensatezPdfGeneratorService);

  readonly inspection = input.required<InspectionDetailResponse>();
  readonly readonlyMode = input<boolean>(false);

  protected readonly draftAgreements = signal<string>('');
  protected readonly isDirty = signal<boolean>(false);
  protected readonly justSaved = signal<boolean>(false);
  protected readonly finalizingFlow = signal<boolean>(false);
  protected readonly r2FallbackNotice = signal<string | null>(null);
  protected readonly previewPdfBlob = signal<Blob | null>(null);
  protected readonly previewPdfFilename = signal<string>('laudo-vistoria.pdf');

  protected readonly isLocked = computed(
    () => this.readonlyMode() || this.inspection().status === InspectionStatus.Cancelled
  );
  protected readonly isCompleted = computed(
    () => this.inspection().status === InspectionStatus.Completed
  );
  protected readonly isBusy = computed(
    () =>
      this.finalizingFlow() ||
      this.inspectionStore.savingAgreements() ||
      this.inspectionStore.generatingPdf() ||
      this.inspectionStore.archivingPdf() ||
      this.inspectionStore.saving()
  );

  protected readonly finalizeStepLabel = computed(() => {
    if (this.inspectionStore.savingAgreements()) return 'Salvando observações...';
    if (this.inspectionStore.generatingPdf()) return 'Gerando PDF oficial...';
    if (this.inspectionStore.archivingPdf()) return 'Arquivando PDF no R2...';
    return 'Finalizando vistoria...';
  });

  protected readonly statusMeta = computed(
    () => INSPECTION_STATUS_META[this.inspection().status] ?? INSPECTION_STATUS_META[InspectionStatus.Draft]
  );

  protected readonly typeLabel = computed(
    () => INSPECTION_TYPE_META[this.inspection().type]?.label ?? 'Vistoria'
  );

  protected readonly roomsCount = computed(() => this.inspection().rooms?.length ?? 0);
  protected readonly occurrencesCount = computed(
    () => this.inspection().occurrences?.length ?? 0
  );

  protected readonly safePdfDownloadUrl = computed<string | null>(() => {
    const raw = this.inspection().pdfDownloadUrl?.trim();
    if (!raw) return null;

    try {
      const parsed = new URL(raw);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : null;
    } catch {
      return null;
    }
  });

  protected readonly formattedAddress = computed(() => {
    const snap = this.inspection().propertySnapshot;
    const streetPart = [snap.street, snap.number ? `nº ${snap.number}` : '']
      .filter(Boolean)
      .join(', ');
    const compPart = snap.complement ? ` – ${snap.complement}` : '';
    const cityPart = [snap.neighborhood, snap.city && snap.state ? `${snap.city}/${snap.state}` : snap.city]
      .filter(Boolean)
      .join(' • ');
    return [streetPart + compPart, cityPart].filter(Boolean).join(' — ') || 'Imóvel sem endereço';
  });

  protected readonly notTestedSummary = computed(() => {
    const rooms = this.inspection().rooms ?? [];
    let count = 0;
    const roomNames: string[] = [];

    for (const room of rooms) {
      let roomHasNotTested = false;
      for (const item of room.checklistItems ?? []) {
        if (item.condition === InspectionItemCondition.NotTested) {
          count++;
          roomHasNotTested = true;
        }
      }
      if (roomHasNotTested) {
        roomNames.push(room.name);
      }
    }

    return { count, roomNames };
  });

  private loadedInspectionId: string | null = null;
  private savedTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    effect(
      () => {
        const detail = this.inspection();
        if (!detail) return;

        if (this.loadedInspectionId !== detail.id) {
          this.loadedInspectionId = detail.id;
          this.draftAgreements.set(detail.agreementsAndNotes ?? '');
          this.isDirty.set(false);
          this.justSaved.set(false);
          this.r2FallbackNotice.set(null);
        }
      },
      { allowSignalWrites: true }
    );
  }

  protected onAgreementsInput(event: Event): void {
    this.draftAgreements.set((event.target as HTMLTextAreaElement).value);
    this.isDirty.set(true);
    this.justSaved.set(false);
  }

  protected async saveAgreements(): Promise<void> {
    if (this.isLocked()) return;

    const updated = await this.inspectionStore.updateAgreementsAsync(
      this.inspection(),
      this.draftAgreements()
    );
    if (!updated) return;

    this.draftAgreements.set(updated.agreementsAndNotes ?? '');
    this.isDirty.set(false);
    this.triggerSavedBadge();
  }

  protected async generatePreviewPdf(): Promise<void> {
    if (this.isBusy() || this.inspectionStore.uploadingPhotos()) return;

    this.inspectionStore.setGeneratingPdf(true);
    try {
      const current = this.inspection();
      const fresh = (await this.inspectionStore.loadInspectionByIdAsync(current.id)) ?? current;
      const previewModel: InspectionDetailResponse = this.isDirty()
        ? { ...fresh, agreementsAndNotes: this.draftAgreements().trim() || null }
        : fresh;

      const blob = await this.pdfGenerator.generateBlob(previewModel);
      this.previewPdfFilename.set(this.pdfGenerator.getSuggestedFilename(previewModel));
      this.previewPdfBlob.set(blob);
    } catch {
      this.notificationStore.error('Não foi possível gerar a prévia do PDF.');
    } finally {
      this.inspectionStore.setGeneratingPdf(false);
    }
  }

  protected closePreviewModal(): void {
    this.previewPdfBlob.set(null);
  }

  protected async finalizeAndArchivePdf(): Promise<void> {
    if (this.isLocked() || this.isBusy() || this.inspectionStore.uploadingPhotos()) return;

    this.finalizingFlow.set(true);
    this.r2FallbackNotice.set(null);

    try {
      let current = this.inspection();

      if (this.isDirty()) {
        const saved = await this.inspectionStore.updateAgreementsAsync(
          current,
          this.draftAgreements(),
          { notifySuccess: false }
        );
        if (!saved) {
          return;
        }
        current = saved;
        this.draftAgreements.set(saved.agreementsAndNotes ?? '');
        this.isDirty.set(false);
      }

      this.inspectionStore.setGeneratingPdf(true);
      let pdfBlob: Blob;
      try {
        const freshForPdf = (await this.inspectionStore.loadInspectionByIdAsync(current.id)) ?? current;
        pdfBlob = await this.pdfGenerator.downloadPdf(freshForPdf);
      } catch {
        this.notificationStore.error('Não foi possível gerar o PDF oficial da vistoria.');
        return;
      } finally {
        this.inspectionStore.setGeneratingPdf(false);
      }

      const archived = await this.inspectionStore.archivePdfBlobAsync(current.id, pdfBlob);
      if (!archived) {
        this.r2FallbackNotice.set(
          'O PDF foi baixado localmente, mas o arquivamento na nuvem (R2) não pôde ser concluído neste ambiente.'
        );
        this.notificationStore.warning(
          'PDF baixado localmente; arquivamento no R2 indisponível no momento.'
        );
      }

      if (current.status !== InspectionStatus.Completed) {
        const completed = await this.inspectionStore.updateStatusAsync(
          current.id,
          InspectionStatus.Completed,
          { notifySuccess: false }
        );
        if (!completed) return;
      }

      this.notificationStore.success(
        archived
          ? 'Vistoria finalizada e PDF oficial arquivado com sucesso!'
          : 'Vistoria finalizada e PDF oficial baixado localmente.'
      );
    } finally {
      this.inspectionStore.setGeneratingPdf(false);
      this.finalizingFlow.set(false);
    }
  }

  protected async reopenAsDraft(): Promise<void> {
    if (this.isLocked() || this.isBusy()) return;

    await this.inspectionStore.updateStatusAsync(
      this.inspection().id,
      InspectionStatus.Draft
    );
  }

  private triggerSavedBadge(): void {
    this.justSaved.set(true);
    if (this.savedTimer) {
      clearTimeout(this.savedTimer);
    }
    this.savedTimer = setTimeout(() => {
      this.justSaved.set(false);
    }, 3500);
  }
}
