import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthStore } from '../../../application/stores/auth.store';
import { InspectionStore } from '../../../application/stores/inspection.store';
import {
  InspectionStatus,
  InspectionSummaryResponse,
  InspectionType
} from '../../../domain/models/inspection.model';

type StatusTab = 'all' | 'draft' | 'completed';

@Component({
  selector: 'app-inspections-list-page',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="min-h-dvh flex flex-col bg-[var(--dark-bg)] text-[var(--dark-text)]">
      <!-- Top Executive Header -->
      <header class="flex items-center justify-between gap-3 px-5 pt-4 pb-3.5 border-b border-[var(--dark-border)]">
        <div class="flex items-center gap-2.5 min-w-0">
          <div class="size-9 rounded-[10px] bg-[var(--dark-elevated)] border border-[var(--brand-gold)] flex items-center justify-center shrink-0">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <path
                d="M3 10L12 3L21 10V20A1 1 0 0 1 20 21H4A1 1 0 0 1 3 20V10Z"
                stroke="#D4A872"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
              <path
                d="M9 21V13H15V21"
                stroke="#D4A872"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          </div>
          <div class="flex flex-col min-w-0">
            <span class="font-display text-[13px] font-bold tracking-[0.12em] leading-4 text-[var(--brand-gold)] truncate">
              SENSATEZ IMÓVEIS
            </span>
            <span class="font-body text-[12px] font-medium leading-4 text-[var(--dark-muted)] truncate">
              {{ authStore.user()?.fullName || 'Vistoriador(a)' }}
            </span>
          </div>
        </div>

        <button
          type="button"
          (click)="logout()"
          class="min-h-[44px] px-3.5 rounded-[10px] bg-[var(--dark-card)] border border-[var(--dark-border)] hover:border-[var(--brand-gold-dark)] text-[var(--dark-text)] font-body text-[12px] font-semibold flex items-center gap-1.5 shrink-0 active:scale-95 transition"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-[var(--dark-muted)]" aria-hidden="true">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <polyline points="16 17 21 12 16 7" />
            <line x1="21" y1="12" x2="9" y2="12" />
          </svg>
          <span>Sair</span>
        </button>
      </header>

      <!-- Main Content -->
      <main class="flex-1 flex flex-col px-5 pt-4.5 pb-8 gap-4">
        <!-- Title + Primary Action -->
        <div class="flex items-center justify-between gap-3">
          <div class="flex flex-col gap-0.5 min-w-0">
            <h1 class="font-display text-[24px] font-bold tracking-[-0.02em] leading-7.5 text-[var(--dark-text)]">
              Vistorias
            </h1>
            <p class="font-body text-[13px] leading-4.5 text-[var(--dark-muted)]">
              {{ totalCount() }} {{ totalCount() === 1 ? 'imóvel' : 'imóveis' }} • {{ draftCount() }} em andamento
            </p>
          </div>

          <a
            routerLink="/vistorias/nova"
            class="min-h-[46px] px-4 rounded-[12px] bg-[var(--brand-gold)] hover:bg-[var(--brand-gold-dark)] text-[var(--dark-bg)] font-display text-[14px] font-bold flex items-center justify-center gap-1.5 shrink-0 active:scale-[0.98] transition"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M12 5V19M5 12H19" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" />
            </svg>
            <span>Nova Vistoria</span>
          </a>
        </div>

        <!-- Search Input -->
        <div class="relative flex items-center">
          <svg
            width="17"
            height="17"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            class="absolute left-3.5 text-[var(--dark-muted)] pointer-events-none"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            type="search"
            [value]="searchTerm()"
            (input)="onSearchInput($event)"
            placeholder="Buscar endereço, código ou vistoriador..."
            aria-label="Buscar vistorias"
            class="min-h-[46px] w-full pl-10 pr-11 rounded-[12px] bg-[var(--dark-card)] border border-[var(--dark-border)] text-[14px] text-[var(--dark-text)] placeholder:text-[var(--dark-muted)] focus:outline-none focus:border-[var(--brand-gold)] transition"
          />
          @if (searchTerm().length > 0) {
            <button
              type="button"
              (click)="clearSearch()"
              aria-label="Limpar busca"
              class="absolute right-0.5 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-[10px] text-[var(--dark-muted)] hover:text-[var(--dark-text)] transition"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M18 6 6 18" />
                <path d="m6 6 12 12" />
              </svg>
            </button>
          }
        </div>

        <!-- Filter Pills -->
        <div class="flex items-center gap-2 overflow-x-auto pb-0.5" role="tablist" aria-label="Filtrar vistorias por status">
          <button
            type="button"
            role="tab"
            [attr.aria-selected]="activeTab() === 'all'"
            (click)="activeTab.set('all')"
            [class]="tabClass('all')"
          >
            Todas ({{ totalCount() }})
          </button>

          <button
            type="button"
            role="tab"
            [attr.aria-selected]="activeTab() === 'draft'"
            (click)="activeTab.set('draft')"
            [class]="tabClass('draft')"
          >
            Rascunho ({{ draftCount() }})
          </button>

          <button
            type="button"
            role="tab"
            [attr.aria-selected]="activeTab() === 'completed'"
            (click)="activeTab.set('completed')"
            [class]="tabClass('completed')"
          >
            Finalizadas ({{ completedCount() }})
          </button>
        </div>

        <!-- Loading Skeletons -->
        @if (inspectionStore.loading() && inspectionStore.inspections().length === 0) {
          <div class="flex flex-col gap-3" aria-label="Carregando vistorias">
            @for (item of [1, 2, 3]; track item) {
              <div class="p-4 rounded-[16px] bg-[var(--dark-card)] border border-[var(--dark-border)] animate-pulse flex flex-col gap-3">
                <div class="flex items-center justify-between">
                  <div class="flex items-center gap-2">
                    <div class="h-6 w-20 rounded-[6px] bg-[var(--dark-elevated)]"></div>
                    <div class="h-6 w-20 rounded-[6px] bg-[var(--dark-elevated)]"></div>
                  </div>
                  <div class="h-4 w-16 rounded bg-[var(--dark-elevated)]"></div>
                </div>
                <div class="flex flex-col gap-1.5">
                  <div class="h-5 w-3/4 rounded bg-[var(--dark-elevated)]"></div>
                  <div class="h-4 w-1/2 rounded bg-[var(--dark-elevated)]"></div>
                </div>
                <div class="h-4 w-2/3 rounded bg-[var(--dark-elevated)]"></div>
              </div>
            }
          </div>
        } @else if (filteredInspections().length === 0) {
          <!-- Empty State -->
          <div class="p-6 rounded-[18px] bg-[var(--dark-card)] border border-[var(--dark-border)] flex flex-col items-center text-center gap-3.5 my-2">
            <div class="size-12 rounded-[14px] bg-[var(--dark-elevated)] border border-[var(--dark-border)] flex items-center justify-center text-[var(--brand-gold)]">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="9" y1="15" x2="15" y2="15" />
              </svg>
            </div>

            @if (hasActiveFilter()) {
              <div class="flex flex-col gap-1">
                <h2 class="font-display text-[16px] font-bold text-[var(--dark-text)]">
                  Nenhuma vistoria encontrada
                </h2>
                <p class="font-body text-[13px] text-[var(--dark-muted)]">
                  Nenhum resultado corresponde ao filtro ou busca atual.
                </p>
              </div>
              <button
                type="button"
                (click)="resetFilters()"
                class="min-h-[44px] px-4 rounded-[12px] bg-[var(--dark-elevated)] border border-[var(--dark-border)] text-[13px] font-semibold text-[var(--brand-gold)] active:scale-95 transition"
              >
                Limpar filtros
              </button>
            } @else {
              <div class="flex flex-col gap-1">
                <h2 class="font-display text-[16px] font-bold text-[var(--dark-text)]">
                  Nenhuma vistoria cadastrada
                </h2>
                <p class="font-body text-[13px] text-[var(--dark-muted)]">
                  Inicie a primeira vistoria em campo para gerar o laudo técnico com fotos.
                </p>
              </div>
              <a
                routerLink="/vistorias/nova"
                class="min-h-[44px] px-4 rounded-[12px] bg-[var(--brand-gold)] text-[var(--dark-bg)] font-display text-[13px] font-bold flex items-center justify-center gap-1.5 active:scale-95 transition"
              >
                <span>+ Criar primeira vistoria</span>
              </a>
            }
          </div>
        } @else {
          <!-- Cards List -->
          <div class="flex flex-col gap-3">
            @for (item of filteredInspections(); track item.id) {
              <a
                [routerLink]="['/vistorias', item.id]"
                class="block p-4 rounded-[16px] bg-[var(--dark-card)] border transition active:scale-[0.99]"
                [class]="cardBorderClass(item.status)"
              >
                <div class="flex flex-col gap-3">
                  <!-- Top Badges & Date -->
                  <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center flex-wrap gap-1.5">
                      <span class="py-1 px-2.5 rounded-[6px] font-body text-[11px] font-bold leading-3.5 tracking-[0.04em]" [class]="typeBadgeClass(item.type)">
                        {{ typeLabel(item.type) }}
                      </span>
                      <span class="py-1 px-2.5 rounded-[6px] font-body text-[11px] font-semibold leading-3.5" [class]="statusBadgeClass(item.status)">
                        {{ statusLabel(item.status) }}
                      </span>
                    </div>

                    <span class="font-body text-[11px] leading-3.5 text-[var(--dark-muted)] shrink-0">
                      {{ formatDate(item.inspectionDate) }}
                    </span>
                  </div>

                  <!-- Property Address & Meta -->
                  <div class="flex flex-col gap-1">
                    <h2 class="font-display text-[16px] font-bold leading-5.5 text-[var(--dark-text)]">
                      {{ item.propertyAddress }}
                    </h2>
                    <p class="font-body text-[13px] leading-4.5 text-[var(--dark-muted)]">
                      @if (item.propertyCode) {
                        <span class="text-[var(--dark-text)]/80 font-medium">{{ item.propertyCode }}</span>
                        <span> • </span>
                      }
                      <span>{{ item.inspectorName }}</span>
                    </p>
                  </div>

                  <!-- Bottom Metrics & PDF Indicator -->
                  <div class="flex items-center justify-between gap-2 pt-0.5 border-t border-[var(--dark-border)]/70">
                    <span class="pt-2 font-body text-[12px] font-medium leading-4 text-[var(--dark-text)]/90">
                      {{ item.roomsCount }} {{ item.roomsCount === 1 ? 'ambiente' : 'ambientes' }} • {{ item.photosCount }} {{ item.photosCount === 1 ? 'foto' : 'fotos' }}
                    </span>

                    @if (item.hasPdf) {
                      <span class="mt-2 inline-flex items-center gap-1 py-0.5 px-2 rounded-full bg-[var(--brand-gold)]/15 border border-[var(--brand-gold)]/40 font-body text-[11px] font-semibold text-[var(--brand-gold)]">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                          <polyline points="14 2 14 8 20 8" />
                        </svg>
                        PDF salvo
                      </span>
                    } @else {
                      <span class="mt-2 inline-flex items-center gap-1 font-body text-[12px] font-semibold text-[var(--dark-muted)]">
                        <span>Abrir</span>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                          <path d="m9 18 6-6-6-6" />
                        </svg>
                      </span>
                    }
                  </div>
                </div>
              </a>
            }
          </div>
        }
      </main>
    </div>
  `
})
export class InspectionsListPage implements OnInit {
  private readonly router = inject(Router);
  readonly authStore = inject(AuthStore);
  readonly inspectionStore = inject(InspectionStore);

  readonly activeTab = signal<StatusTab>('all');
  readonly searchTerm = signal('');

  readonly totalCount = computed(() => this.inspectionStore.inspections().length);
  readonly draftCount = computed(
    () =>
      this.inspectionStore
        .inspections()
        .filter(item => item.status === InspectionStatus.Draft).length
  );
  readonly completedCount = computed(
    () =>
      this.inspectionStore
        .inspections()
        .filter(item => item.status === InspectionStatus.Completed).length
  );
  readonly hasActiveFilter = computed(
    () => this.activeTab() !== 'all' || this.searchTerm().trim().length > 0
  );

  readonly filteredInspections = computed<InspectionSummaryResponse[]>(() => {
    const tab = this.activeTab();
    const query = this.searchTerm().trim().toLowerCase();

    return this.inspectionStore.inspections().filter(item => {
      if (tab === 'draft' && item.status !== InspectionStatus.Draft) {
        return false;
      }
      if (tab === 'completed' && item.status !== InspectionStatus.Completed) {
        return false;
      }
      if (!query) {
        return true;
      }

      const haystack = [
        item.propertyAddress,
        item.propertyCode ?? '',
        item.inspectorName
      ]
        .join(' ')
        .toLowerCase();

      return haystack.includes(query);
    });
  });

  ngOnInit(): void {
    this.inspectionStore.loadInspections();
  }

  onSearchInput(event: Event): void {
    const target = event.target as HTMLInputElement | null;
    this.searchTerm.set(target?.value ?? '');
  }

  clearSearch(): void {
    this.searchTerm.set('');
  }

  resetFilters(): void {
    this.activeTab.set('all');
    this.searchTerm.set('');
  }

  logout(): void {
    this.authStore.logout(() => {
      void this.router.navigateByUrl('/login');
    });
  }

  tabClass(tab: StatusTab): string {
    const isActive = this.activeTab() === tab;
    const base =
      'min-h-[44px] px-3.5 rounded-full border font-body text-[13px] leading-4 whitespace-nowrap flex items-center justify-center shrink-0 transition active:scale-95';

    return isActive
      ? `${base} bg-[var(--brand-gold)]/15 border-[var(--brand-gold)] text-[var(--brand-gold)] font-semibold`
      : `${base} bg-[var(--dark-card)] border-[var(--dark-border)] text-[var(--dark-muted)] font-medium hover:text-[var(--dark-text)]`;
  }

  cardBorderClass(status: InspectionStatus): string {
    return status === InspectionStatus.Draft
      ? 'border-[var(--brand-gold-dark)]/80 hover:border-[var(--brand-gold)]'
      : 'border-[var(--dark-border)] hover:border-[var(--brand-gold-dark)]/60';
  }

  typeLabel(type: InspectionType): string {
    switch (type) {
      case InspectionType.Entry:
        return 'ENTRADA';
      case InspectionType.Exit:
        return 'SAÍDA';
      case InspectionType.ComplementaryCheck:
        return 'CONFERÊNCIA';
      default:
        return 'VISTORIA';
    }
  }

  typeBadgeClass(type: InspectionType): string {
    switch (type) {
      case InspectionType.Entry:
        return 'bg-[#10B981]/15 text-[#10B981]';
      case InspectionType.Exit:
        return 'bg-[#F59E0B]/15 text-[#F59E0B]';
      case InspectionType.ComplementaryCheck:
      default:
        return 'bg-[#D4A872]/15 text-[#D4A872]';
    }
  }

  statusLabel(status: InspectionStatus): string {
    switch (status) {
      case InspectionStatus.Draft:
        return 'Rascunho';
      case InspectionStatus.Completed:
        return 'Finalizada';
      case InspectionStatus.Cancelled:
        return 'Cancelada';
      default:
        return 'Desconhecido';
    }
  }

  statusBadgeClass(status: InspectionStatus): string {
    switch (status) {
      case InspectionStatus.Draft:
        return 'bg-[var(--brand-gold)]/15 text-[var(--brand-gold)]';
      case InspectionStatus.Completed:
        return 'bg-[#10B981]/15 text-[#10B981]';
      case InspectionStatus.Cancelled:
      default:
        return 'bg-[#EF4444]/15 text-[#EF4444]';
    }
  }

  formatDate(value: string): string {
    if (!value) return '';
    const datePart = value.split('T')[0];
    const parts = datePart.split('-');
    if (parts.length !== 3) return value;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
}
