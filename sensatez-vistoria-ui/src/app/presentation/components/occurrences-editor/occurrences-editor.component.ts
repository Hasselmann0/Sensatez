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
  InspectionDetailResponse,
  InspectionItemCondition,
  InspectionOccurrenceResponse,
  InspectionStatus,
  OccurrenceItemRequest
} from '../../../domain/models/inspection.model';

interface DraftOccurrenceItem {
  localKey: string;
  location: string;
  description: string;
  actionPlan: string;
}

@Component({
  selector: 'app-occurrences-editor',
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
            Vistoria cancelada — edição de ocorrências bloqueada.
          </p>
        </div>
      }

      <!-- Cabeçalho Seção 6 -->
      <div class="p-4 rounded-[14px] bg-[var(--dark-card)] border border-[var(--dark-border)] flex flex-col gap-3">
        <div class="flex items-start justify-between gap-2">
          <div class="flex flex-col gap-0.5">
            <span class="font-body text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--brand-gold)]">
              Seção 6 do Laudo
            </span>
            <h2 class="font-display text-[16px] font-bold text-[var(--dark-text)]">
              Quadro de Ocorrências e Pendências
            </h2>
          </div>

          <span class="py-1 px-2.5 rounded-[7px] bg-[var(--brand-gold)]/15 border border-[var(--brand-gold)]/30 text-[var(--brand-gold)] font-display text-[11px] font-bold shrink-0">
            {{ draftOccurrences().length }} {{ draftOccurrences().length === 1 ? 'item' : 'itens' }}
          </span>
        </div>

        <p class="font-body text-[12px] leading-[18px] text-[var(--dark-muted)]">
          Registre danos, avarias ou pendências identificadas nos ambientes e defina a providência ou prazo acordado.
        </p>

        @if (!isLocked()) {
          <div class="flex flex-col gap-2 pt-0.5">
            <!-- Botão destaque: Importar itens 'Ruim' automaticamente -->
            <button
              type="button"
              (click)="importPoorItems()"
              class="min-h-[48px] w-full px-3.5 rounded-[12px] border border-[var(--brand-gold)] bg-[var(--brand-gold)]/12 hover:bg-[var(--brand-gold)]/20 text-[var(--brand-gold)] font-display text-[13px] font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
              <span>Importar itens 'Ruim' automaticamente</span>
              @if (poorItemsCount() > 0) {
                <span class="px-1.5 py-0.5 rounded-[5px] bg-[var(--brand-gold)] text-[var(--dark-bg)] text-[10px] font-bold">
                  {{ poorItemsCount() }}
                </span>
              }
            </button>

            <button
              type="button"
              (click)="addManualOccurrence()"
              class="min-h-[44px] w-full px-3.5 rounded-[12px] bg-[var(--dark-elevated)] border border-[var(--dark-border)] hover:border-[var(--brand-gold-dark)] text-[var(--dark-text)] font-display text-[13px] font-semibold flex items-center justify-center gap-1.5 active:scale-[0.98] transition"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--brand-gold)" stroke-width="2.4" stroke-linecap="round" aria-hidden="true">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              <span>+ Nova Ocorrência</span>
            </button>
          </div>
        }

        <div class="flex items-center justify-between gap-2 text-[11px] font-body text-[var(--dark-muted)]">
          <span>Itens avaliados como Ruim no checklist: {{ poorItemsCount() }}</span>
          @if (isDirty()) {
            <span class="inline-flex items-center gap-1.5 text-[#F59E0B] font-semibold">
              <span class="size-1.5 rounded-full bg-[#F59E0B]"></span>
              Não salvo
            </span>
          } @else if (justSaved()) {
            <span class="inline-flex items-center gap-1 text-[#10B981] font-semibold">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              Salvo
            </span>
          }
        </div>
      </div>

      <!-- Lista Editável de Ocorrências -->
      @if (draftOccurrences().length === 0) {
        <div class="p-6 rounded-[14px] bg-[var(--dark-card)] border border-dashed border-[var(--dark-border)] flex flex-col items-center text-center gap-2">
          <div class="size-11 rounded-[12px] bg-[var(--dark-elevated)] border border-[var(--dark-border)] flex items-center justify-center text-[var(--dark-muted)]">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
          </div>
          <p class="font-display text-[14px] font-bold text-[var(--dark-text)]">
            Nenhuma ocorrência registrada
          </p>
          <p class="font-body text-[12px] leading-[18px] text-[var(--dark-muted)]">
            Importe os itens marcados como <strong class="text-[var(--dark-text)]">Ruim</strong> ou adicione manualmente caso existam avarias a destacar.
          </p>
        </div>
      } @else {
        <div class="flex flex-col gap-3">
          @for (occ of draftOccurrences(); track occ.localKey; let idx = $index) {
            <article class="p-3.5 rounded-[14px] bg-[var(--dark-card)] border border-[var(--dark-border)] flex flex-col gap-3">
              <!-- Topo do Card -->
              <div class="flex items-center justify-between gap-2">
                <span class="px-2.5 py-1 rounded-[7px] bg-[var(--brand-gold)]/15 border border-[var(--brand-gold)]/35 font-display text-[11px] font-bold text-[var(--brand-gold)]">
                  OCORRÊNCIA {{ formatIndex(idx + 1) }}
                </span>

                @if (!isLocked()) {
                  @if (confirmRemoveKey() === occ.localKey) {
                    <div class="flex items-center gap-1.5">
                      <span class="font-body text-[11px] text-[#FCA5A5]">Remover?</span>
                      <button
                        type="button"
                        (click)="cancelRemove()"
                        class="min-h-[44px] px-3 rounded-[8px] bg-[var(--dark-elevated)] border border-[var(--dark-border)] font-body text-[11px] font-semibold text-[var(--dark-text)]"
                      >
                        Não
                      </button>
                      <button
                        type="button"
                        (click)="confirmRemove(occ.localKey)"
                        class="min-h-[44px] px-3 rounded-[8px] bg-[#EF4444] font-display text-[11px] font-bold text-white"
                      >
                        Sim
                      </button>
                    </div>
                  } @else {
                    <button
                      type="button"
                      (click)="requestRemove(occ.localKey)"
                      aria-label="Remover ocorrência"
                      title="Remover ocorrência"
                      class="min-w-[44px] min-h-[44px] rounded-[10px] bg-[var(--dark-elevated)] border border-[var(--dark-border)] hover:border-[#EF4444]/60 text-[var(--dark-muted)] hover:text-[#EF4444] flex items-center justify-center active:scale-95 transition"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <polyline points="3 6 5 6 21 6" />
                        <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                        <path d="M10 11v6" />
                        <path d="M14 11v6" />
                      </svg>
                    </button>
                  }
                }
              </div>

              <!-- Ambiente / localização -->
              <div class="flex flex-col gap-1">
                <label
                  [attr.for]="'occ-loc-' + occ.localKey"
                  class="font-body text-[11px] font-semibold text-[var(--dark-muted)]"
                >
                  Ambiente / localização *
                </label>
                <input
                  [id]="'occ-loc-' + occ.localKey"
                  type="text"
                  maxlength="150"
                  [value]="occ.location"
                  [disabled]="isLocked()"
                  (input)="updateField(occ.localKey, 'location', $event)"
                  placeholder="Ex.: Cozinha — Torneira da pia"
                  class="min-h-[44px] w-full px-3 rounded-[10px] bg-[var(--dark-elevated)] border border-[var(--dark-border)] font-display text-[13px] font-semibold text-[var(--dark-text)] placeholder:text-[var(--dark-muted)]/60 focus:outline-none focus:border-[var(--brand-gold)] disabled:opacity-60 transition"
                />
              </div>

              <!-- Descrição da ocorrência -->
              <div class="flex flex-col gap-1">
                <label
                  [attr.for]="'occ-desc-' + occ.localKey"
                  class="font-body text-[11px] font-semibold text-[var(--dark-muted)]"
                >
                  Descrição da ocorrência / dano *
                </label>
                <textarea
                  [id]="'occ-desc-' + occ.localKey"
                  rows="2"
                  maxlength="1000"
                  [value]="occ.description"
                  [disabled]="isLocked()"
                  (input)="updateField(occ.localKey, 'description', $event)"
                  placeholder="Descreva o problema, risco, vazamento ou avaria encontrada..."
                  class="w-full py-2.5 px-3 rounded-[10px] bg-[var(--dark-bg)] border border-[var(--dark-border)] font-body text-[12px] leading-[18px] text-[var(--dark-text)] placeholder:text-[var(--dark-muted)]/60 focus:outline-none focus:border-[var(--brand-gold)] resize-y disabled:opacity-60 transition"
                ></textarea>
              </div>

              <!-- Providência / responsável / prazo -->
              <div class="flex flex-col gap-1">
                <label
                  [attr.for]="'occ-action-' + occ.localKey"
                  class="font-body text-[11px] font-semibold text-[var(--dark-muted)]"
                >
                  Providência / responsável / prazo
                </label>
                <input
                  [id]="'occ-action-' + occ.localKey"
                  type="text"
                  maxlength="300"
                  [value]="occ.actionPlan"
                  [disabled]="isLocked()"
                  (input)="updateField(occ.localKey, 'actionPlan', $event)"
                  placeholder="Ex.: Locador providenciará reparo em até 10 dias"
                  class="min-h-[44px] w-full px-3 rounded-[10px] bg-[var(--dark-bg)] border border-[var(--dark-border)] font-body text-[12px] text-[var(--dark-text)] placeholder:text-[var(--dark-muted)]/60 focus:outline-none focus:border-[var(--brand-gold)] disabled:opacity-60 transition"
                />
              </div>
            </article>
          }
        </div>
      }

      <!-- Barra Fixa Inferior: Salvar Ocorrências -->
      @if (!isLocked()) {
        <div class="sticky bottom-0 z-10 -mx-5 px-5 pt-3 pb-3.5 bg-[var(--dark-bg)]/95 backdrop-blur-md border-t border-[var(--dark-border)] mt-1">
          <button
            type="button"
            (click)="saveOccurrences()"
            [disabled]="inspectionStore.savingOccurrences()"
            class="min-h-[48px] w-full rounded-[12px] bg-[var(--brand-gold)] hover:bg-[var(--brand-gold-dark)] text-[var(--dark-bg)] font-display text-[14px] font-bold flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-55 transition"
          >
            @if (inspectionStore.savingOccurrences()) {
              <span class="size-4 rounded-full border-2 border-[var(--dark-bg)]/30 border-t-[var(--dark-bg)] animate-spin"></span>
              <span>Salvando ocorrências...</span>
            } @else if (justSaved() && !isDirty()) {
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              <span>Ocorrências Salvas</span>
            } @else {
              @if (isDirty()) {
                <span class="size-2 rounded-full bg-[var(--dark-bg)]"></span>
              }
              <span>Salvar Ocorrências</span>
            }
          </button>
        </div>
      }
    </section>
  `
})
export class OccurrencesEditorComponent {
  protected readonly inspectionStore = inject(InspectionStore);
  private readonly notificationStore = inject(NotificationStore);

  readonly inspection = input.required<InspectionDetailResponse>();
  readonly readonlyMode = input<boolean>(false);

  protected readonly draftOccurrences = signal<DraftOccurrenceItem[]>([]);
  protected readonly isDirty = signal<boolean>(false);
  protected readonly justSaved = signal<boolean>(false);
  protected readonly confirmRemoveKey = signal<string | null>(null);

  protected readonly isLocked = computed(
    () => this.readonlyMode() || this.inspection().status === InspectionStatus.Cancelled
  );

  protected readonly poorItemsCount = computed(() => {
    const rooms = this.inspection().rooms ?? [];
    let count = 0;
    for (const room of rooms) {
      for (const item of room.checklistItems ?? []) {
        if (item.condition === InspectionItemCondition.Poor) {
          count++;
        }
      }
    }
    return count;
  });

  private loadedInspectionId: string | null = null;
  private localKeySeq = 0;
  private savedTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    effect(
      () => {
        const detail = this.inspection();
        if (!detail) return;

        if (this.loadedInspectionId !== detail.id) {
          this.loadedInspectionId = detail.id;
          this.hydrateFromInspection(detail.occurrences ?? []);
        }
      },
      { allowSignalWrites: true }
    );
  }

  private hydrateFromInspection(occurrences: InspectionOccurrenceResponse[]): void {
    const sorted = [...occurrences].sort((a, b) => a.sortOrder - b.sortOrder);
    this.draftOccurrences.set(
      sorted.map(item => ({
        localKey: item.id || `occ-${++this.localKeySeq}`,
        location: item.location,
        description: item.description,
        actionPlan: item.actionPlan ?? ''
      }))
    );
    this.isDirty.set(false);
    this.justSaved.set(false);
    this.confirmRemoveKey.set(null);
  }

  protected formatIndex(index: number): string {
    return String(index).padStart(2, '0');
  }

  protected importPoorItems(): void {
    if (this.isLocked()) return;

    const current = this.draftOccurrences();
    const existingSignatures = new Set(
      current.map(item => this.buildSignature(item.location, item.description))
    );

    const rooms = [...(this.inspection().rooms ?? [])].sort(
      (a, b) => a.sortOrder - b.sortOrder
    );

    const imported: DraftOccurrenceItem[] = [];
    for (const room of rooms) {
      const items = [...(room.checklistItems ?? [])].sort(
        (a, b) => a.sortOrder - b.sortOrder
      );

      for (const item of items) {
        if (item.condition !== InspectionItemCondition.Poor) continue;

        const location = `${room.name} — ${item.category}`;
        const description = item.observations?.trim() || 'Item avaliado como Ruim';
        const signature = this.buildSignature(location, description);

        if (existingSignatures.has(signature)) continue;

        existingSignatures.add(signature);
        imported.push({
          localKey: `occ-${++this.localKeySeq}`,
          location,
          description,
          actionPlan: ''
        });
      }
    }

    if (imported.length === 0) {
      if (this.poorItemsCount() === 0) {
        this.notificationStore.info('Nenhum item está marcado como "Ruim" nos ambientes.');
      } else {
        this.notificationStore.info('Todos os itens "Ruim" já estão na lista de ocorrências.');
      }
      return;
    }

    this.draftOccurrences.set([...current, ...imported]);
    this.markDirty();
    this.notificationStore.success(
      imported.length === 1
        ? '1 item "Ruim" importado para o quadro de ocorrências.'
        : `${imported.length} itens "Ruim" importados para o quadro de ocorrências.`
    );
  }

  protected addManualOccurrence(): void {
    if (this.isLocked()) return;
    this.draftOccurrences.update(list => [
      ...list,
      {
        localKey: `occ-${++this.localKeySeq}`,
        location: '',
        description: '',
        actionPlan: ''
      }
    ]);
    this.markDirty();
  }

  protected updateField(
    localKey: string,
    field: 'location' | 'description' | 'actionPlan',
    event: Event
  ): void {
    const value = (event.target as HTMLInputElement | HTMLTextAreaElement).value;
    this.draftOccurrences.update(list =>
      list.map(item => (item.localKey === localKey ? { ...item, [field]: value } : item))
    );
    this.markDirty();
  }

  protected requestRemove(localKey: string): void {
    this.confirmRemoveKey.set(localKey);
  }

  protected cancelRemove(): void {
    this.confirmRemoveKey.set(null);
  }

  protected confirmRemove(localKey: string): void {
    if (this.isLocked()) return;
    this.draftOccurrences.update(list => list.filter(item => item.localKey !== localKey));
    this.confirmRemoveKey.set(null);
    this.markDirty();
  }

  protected async saveOccurrences(): Promise<void> {
    if (this.isLocked()) return;

    const draft = this.draftOccurrences();
    const invalidIndex = draft.findIndex(
      item => !item.location.trim() || !item.description.trim()
    );
    if (invalidIndex >= 0) {
      this.notificationStore.warning(
        `Preencha Ambiente/localização e Descrição na ocorrência ${this.formatIndex(invalidIndex + 1)} antes de salvar.`
      );
      return;
    }

    const occurrences: OccurrenceItemRequest[] = draft.map((item, idx) => ({
      location: item.location.trim(),
      description: item.description.trim(),
      actionPlan: item.actionPlan.trim() || null,
      sortOrder: idx + 1
    }));

    const updated = await this.inspectionStore.updateOccurrencesAsync(this.inspection().id, {
      occurrences
    });

    if (!updated) return;

    this.hydrateFromInspection(updated);
    this.justSaved.set(true);
    if (this.savedTimer) {
      clearTimeout(this.savedTimer);
    }
    this.savedTimer = setTimeout(() => {
      this.justSaved.set(false);
    }, 3500);
  }

  private markDirty(): void {
    this.isDirty.set(true);
    this.justSaved.set(false);
  }

  private buildSignature(location: string, description: string): string {
    const normLoc = location.trim().toLocaleLowerCase('pt-BR');
    const normDesc = description.trim().toLocaleLowerCase('pt-BR');
    return `${normLoc}::${normDesc}`;
  }
}
