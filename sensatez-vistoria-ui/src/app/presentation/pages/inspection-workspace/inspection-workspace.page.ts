import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  effect,
  inject,
  signal
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { InspectionStore } from '../../../application/stores/inspection.store';
import { NotificationStore } from '../../../application/stores/notification.store';
import {
  InspectionDetailResponse,
  InspectionRoomResponse,
  InspectionStatus,
  InspectionType,
  RoomTemplateResponse
} from '../../../domain/models/inspection.model';
import { AgreementsReviewComponent } from '../../components/agreements-review/agreements-review.component';
import { ComplementaryPhotosComponent } from '../../components/complementary-photos/complementary-photos.component';
import { OccurrencesEditorComponent } from '../../components/occurrences-editor/occurrences-editor.component';
import { RoomEditorComponent } from '../../components/room-editor/room-editor.component';

type WorkspaceTab = 'rooms' | 'occurrences' | 'extras' | 'finalize';

const FALLBACK_ROOM_TEMPLATES: ReadonlyArray<RoomTemplateResponse> = [
  {
    key: 'Facade',
    defaultName: 'Área externa, fachada e acesso',
    defaultCategories: [
      'Paredes, muros e fachada',
      'Portões, grades e guarda-corpo',
      'Esquadrias e vidros',
      'Piso e área verde (jardim/calçada)',
      'Instalações elétricas (Padrão de entrada)'
    ]
  },
  {
    key: 'Garage',
    defaultName: 'Garagem',
    defaultCategories: [
      'Piso e revestimentos',
      'Paredes e pintura',
      'Teto/forro',
      'Portas, janelas e esquadrias',
      'Tomadas, interruptores e iluminação'
    ]
  },
  {
    key: 'LivingRoom',
    defaultName: 'Sala de estar',
    defaultCategories: [
      'Piso e rodapés',
      'Paredes e pintura',
      'Teto/forro',
      'Portas, janelas e esquadrias',
      'Tomadas, interruptores e iluminação',
      'Mobiliário/objetos'
    ]
  },
  {
    key: 'Kitchen',
    defaultName: 'Cozinha',
    defaultCategories: [
      'Piso e rodapés',
      'Paredes e revestimentos',
      'Teto/forro',
      'Portas, janelas e esquadrias',
      'Louças, metais e instalações hidráulicas',
      'Tomadas, interruptores e iluminação',
      'Mobiliário/objetos'
    ]
  },
  {
    key: 'Bathroom',
    defaultName: 'Banheiro / Lavabo',
    defaultCategories: [
      'Piso e rodapés',
      'Paredes e revestimentos',
      'Teto/forro',
      'Portas, janelas e esquadrias',
      'Louças, metais e instalações hidráulicas',
      'Tomadas, interruptores e iluminação',
      'Mobiliário/objetos'
    ]
  },
  {
    key: 'Bedroom',
    defaultName: 'Dormitório / Suíte',
    defaultCategories: [
      'Piso e rodapés',
      'Paredes e pintura',
      'Teto/forro',
      'Portas, janelas e esquadrias',
      'Tomadas, interruptores e iluminação',
      'Mobiliário/objetos'
    ]
  },
  {
    key: 'LaundryGourmet',
    defaultName: 'Área gourmet / Lavanderia',
    defaultCategories: [
      'Piso e rodapés',
      'Paredes e revestimentos',
      'Teto/forro',
      'Portas, janelas e esquadrias',
      'Louças, metais e instalações hidráulicas',
      'Tomadas, interruptores e iluminação',
      'Mobiliário/objetos'
    ]
  },
  {
    key: 'BackyardPool',
    defaultName: 'Área externa dos fundos / Piscina',
    defaultCategories: [
      'Piso, escada e área verde',
      'Paredes, muros e muretas',
      'Teto/forro',
      'Instalações hidráulicas',
      'Abrigo de gás / equipamentos'
    ]
  },
  {
    key: 'StairsHall',
    defaultName: 'Escada e Circulação (Hall)',
    defaultCategories: [
      'Piso, degraus e rodapés',
      'Paredes e pintura',
      'Teto/forro',
      'Portas, janelas e esquadrias',
      'Guarda-corpo e corrimão',
      'Tomadas, interruptores e iluminação'
    ]
  },
  {
    key: 'Custom',
    defaultName: 'Ambiente personalizado',
    defaultCategories: [
      'Piso e rodapés',
      'Paredes e pintura',
      'Teto/forro',
      'Portas, janelas e esquadrias',
      'Tomadas, interruptores e iluminação'
    ]
  }
];

@Component({
  selector: 'app-inspection-workspace-page',
  standalone: true,
  imports: [
    RouterLink,
    RoomEditorComponent,
    OccurrencesEditorComponent,
    ComplementaryPhotosComponent,
    AgreementsReviewComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="min-h-dvh flex flex-col bg-[var(--dark-bg)] text-[var(--dark-text)]">
      <!-- Header Compacto Mobile (Opção 1B) -->
      <header class="sticky top-0 z-20 flex flex-col bg-[var(--dark-bg)]/95 backdrop-blur-md border-b border-[var(--dark-border)]">
        <div class="flex items-center justify-between gap-2.5 px-4 pt-3.5 pb-3">
          <div class="flex items-center gap-2.5 min-w-0 flex-1">
            <a
              routerLink="/vistorias"
              aria-label="Voltar para lista de vistorias"
              class="min-w-[42px] min-h-[42px] rounded-[10px] bg-[var(--dark-card)] border border-[var(--dark-border)] hover:border-[var(--brand-gold-dark)] flex items-center justify-center text-[var(--dark-text)] active:scale-95 transition shrink-0"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="m15 18-6-6 6-6" />
              </svg>
            </a>

            @if (inspection(); as detail) {
              <div class="flex flex-col min-w-0">
                <span class="font-body text-[12px] font-medium leading-4 text-[var(--dark-muted)] truncate">
                  {{ formatCompactAddress(detail) }} • {{ typeShortLabel(detail.type) }}
                </span>
                <div class="flex items-center gap-1.5 mt-0.5 min-w-0">
                  @if (detail.propertySnapshot.code) {
                    <span class="font-display text-[13px] font-bold leading-4 text-[var(--brand-gold)] shrink-0">
                      {{ detail.propertySnapshot.code }}
                    </span>
                    <span class="text-[var(--dark-muted)] text-[11px]">•</span>
                  }
                  <span class="py-0.5 px-2 rounded-[6px] font-body text-[10px] font-bold leading-3.5 shrink-0" [class]="statusBadgeClass(detail.status)">
                    {{ statusLabel(detail.status) }}
                  </span>
                </div>
              </div>
            } @else {
              <div class="flex flex-col gap-1 min-w-0">
                <div class="h-3.5 w-36 rounded bg-[var(--dark-elevated)] animate-pulse"></div>
                <div class="h-3 w-20 rounded bg-[var(--dark-elevated)] animate-pulse"></div>
              </div>
            }
          </div>

          @if (isDraft()) {
            <a
              [routerLink]="['/vistorias', inspectionId(), 'capa']"
              class="min-h-[38px] px-3 rounded-[9px] bg-[var(--dark-card)] border border-[var(--dark-border)] hover:border-[var(--brand-gold)] font-body text-[12px] font-semibold text-[var(--dark-text)] flex items-center gap-1.5 shrink-0 active:scale-95 transition"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--brand-gold)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
              </svg>
              <span>Editar Capa</span>
            </a>
          }
        </div>

        <!-- Navegação por Abas / Etapas no Topo -->
        <nav aria-label="Etapas da vistoria" class="flex items-center gap-1.5 px-4 pb-2.5 overflow-x-auto">
          <button
            type="button"
            (click)="setActiveTab('rooms')"
            [class]="tabButtonClass(activeTab() === 'rooms')"
          >
            <span>Ambientes</span>
            <span class="px-1.5 py-0.5 rounded-[5px] text-[10px] font-bold" [class]="tabBadgeClass(activeTab() === 'rooms')">
              {{ rooms().length }}
            </span>
          </button>

          <button
            type="button"
            (click)="setActiveTab('occurrences')"
            [class]="tabButtonClass(activeTab() === 'occurrences')"
          >
            <span>Ocorrências</span>
            <span class="px-1.5 py-0.5 rounded-[5px] text-[10px] font-bold" [class]="tabBadgeClass(activeTab() === 'occurrences')">
              {{ occurrencesCount() }}
            </span>
          </button>

          <button
            type="button"
            (click)="setActiveTab('extras')"
            [class]="tabButtonClass(activeTab() === 'extras')"
          >
            <span>Extras</span>
            <span class="px-1.5 py-0.5 rounded-[5px] text-[10px] font-bold" [class]="tabBadgeClass(activeTab() === 'extras')">
              {{ extrasCount() }}
            </span>
          </button>

          <button
            type="button"
            (click)="setActiveTab('finalize')"
            [class]="tabButtonClass(activeTab() === 'finalize')"
          >
            <span>Finalizar</span>
          </button>
        </nav>
      </header>

      <!-- Conteúdo Principal -->
      <main class="flex-1 flex flex-col px-5 pt-3.5 pb-6 max-w-2xl w-full mx-auto">
        @if (inspectionStore.loading() && !inspection()) {
          <!-- Skeleton de Carregamento -->
          <div class="flex flex-col gap-3.5 animate-pulse">
            <div class="flex gap-2">
              <div class="h-10 w-28 rounded-[10px] bg-[var(--dark-card)] border border-[var(--dark-border)]"></div>
              <div class="h-10 w-28 rounded-[10px] bg-[var(--dark-card)] border border-[var(--dark-border)]"></div>
              <div class="h-10 w-24 rounded-[10px] bg-[var(--dark-card)] border border-[var(--dark-border)]"></div>
            </div>
            <div class="h-24 rounded-[14px] bg-[var(--dark-card)] border border-[var(--dark-border)]"></div>
            <div class="grid grid-cols-2 gap-2.5">
              <div class="h-12 rounded-[12px] bg-[var(--dark-card)]"></div>
              <div class="h-12 rounded-[12px] bg-[var(--dark-card)]"></div>
            </div>
            <div class="h-44 rounded-[14px] bg-[var(--dark-card)] border border-[var(--dark-border)]"></div>
          </div>
        } @else if (!inspection()) {
          <!-- Erro / Não Encontrada -->
          <div class="p-6 rounded-[16px] bg-[var(--dark-card)] border border-[var(--dark-border)] flex flex-col items-center text-center gap-4 my-4">
            <div class="size-12 rounded-[14px] bg-[#EF4444]/15 border border-[#EF4444]/35 flex items-center justify-center text-[#EF4444]">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
            </div>
            <div class="flex flex-col gap-1">
              <h1 class="font-display text-[17px] font-bold text-[var(--dark-text)]">
                Não foi possível carregar a vistoria
              </h1>
              <p class="font-body text-[13px] text-[var(--dark-muted)]">
                Verifique sua conexão ou retorne à lista de vistorias para tentar novamente.
              </p>
            </div>
            <div class="flex items-center gap-2.5 w-full">
              <button
                type="button"
                (click)="reloadInspection()"
                class="min-h-[44px] flex-1 rounded-[12px] bg-[var(--brand-gold)] text-[var(--dark-bg)] font-display text-[13px] font-bold"
              >
                Tentar novamente
              </button>
              <a
                routerLink="/vistorias"
                class="min-h-[44px] flex-1 rounded-[12px] bg-[var(--dark-elevated)] border border-[var(--dark-border)] text-[var(--dark-text)] font-body text-[13px] font-semibold flex items-center justify-center"
              >
                Voltar
              </a>
            </div>
          </div>
        } @else {
          @switch (activeTab()) {
            <!-- ABA 1: AMBIENTES -->
            @case ('rooms') {
              <div class="flex flex-col gap-3.5">
                <!-- Barra Horizontal Rolável de Ambientes + Botão Dourado + Ambiente -->
                <div class="flex items-center gap-2 overflow-x-auto pb-1">
                  @for (room of rooms(); track room.id; let idx = $index) {
                    <button
                      type="button"
                      (click)="selectRoom(room.id)"
                      [class]="roomPillClass(selectedRoomId() === room.id)"
                    >
                      <span class="font-display font-bold text-[12px]" [class]="selectedRoomId() === room.id ? 'text-[var(--brand-gold)]' : 'text-[var(--dark-muted)]'">
                        5.{{ idx + 1 }}
                      </span>
                      <span class="truncate max-w-[160px]">{{ room.name }}</span>
                      @if (room.photos.length > 0) {
                        <span class="text-[10px] px-1.5 py-0.5 rounded bg-[var(--dark-bg)]/70 text-[var(--dark-muted)]">
                          {{ room.photos.length }}
                        </span>
                      }
                    </button>
                  }

                  @if (!isCancelled()) {
                    <button
                      type="button"
                      (click)="openAddRoomModal()"
                      class="min-h-[40px] px-3.5 rounded-[10px] bg-[var(--brand-gold)] hover:bg-[var(--brand-gold-dark)] text-[var(--dark-bg)] font-display text-[12px] font-bold flex items-center gap-1.5 shrink-0 active:scale-95 transition"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true">
                        <line x1="12" y1="5" x2="12" y2="19" />
                        <line x1="5" y1="12" x2="19" y2="12" />
                      </svg>
                      <span>Ambiente</span>
                    </button>
                  }
                </div>

                <!-- Editor do Ambiente Selecionado ou Estado Vazio -->
                @if (selectedRoom(); as activeRoom) {
                  <app-room-editor
                    [inspectionId]="inspection()!.id"
                    [room]="activeRoom"
                    [roomIndex]="selectedRoomIndex()"
                    [readonlyMode]="isCancelled()"
                    (roomDeleted)="onRoomDeleted($event)"
                  />
                } @else {
                  <section class="p-6 rounded-[16px] bg-[var(--dark-card)] border border-[var(--dark-border)] flex flex-col items-center text-center gap-4 my-2">
                    <div class="size-14 rounded-[16px] bg-[var(--dark-elevated)] border border-[var(--brand-gold)]/35 flex items-center justify-center text-[var(--brand-gold)]">
                      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M3 10L12 3L21 10V20A1 1 0 0 1 20 21H4A1 1 0 0 1 3 20V10Z" />
                        <path d="M9 21V13H15V21" />
                      </svg>
                    </div>
                    <div class="flex flex-col gap-1 max-w-xs">
                      <h2 class="font-display text-[17px] font-bold text-[var(--dark-text)]">
                        Comece adicionando o primeiro ambiente
                      </h2>
                      <p class="font-body text-[13px] leading-5 text-[var(--dark-muted)]">
                        Escolha um template oficial (Fachada, Garagem, Sala, Cozinha, Dormitório...) para carregar o checklist automaticamente.
                      </p>
                    </div>

                    @if (!isCancelled()) {
                      <button
                        type="button"
                        (click)="openAddRoomModal()"
                        class="min-h-[48px] px-5 rounded-[12px] bg-[var(--brand-gold)] hover:bg-[var(--brand-gold-dark)] text-[var(--dark-bg)] font-display text-[14px] font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition"
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true">
                          <line x1="12" y1="5" x2="12" y2="19" />
                          <line x1="5" y1="12" x2="19" y2="12" />
                        </svg>
                        <span>Adicionar primeiro ambiente</span>
                      </button>
                    }
                  </section>
                }
              </div>
            }

            <!-- ABA 2: OCORRÊNCIAS (Seção 6 do PDF) -->
            @case ('occurrences') {
              <app-occurrences-editor
                [inspection]="inspection()!"
                [readonlyMode]="isCancelled()"
              />
            }

            <!-- ABA 3: EXTRAS (Seção 7 do PDF) -->
            @case ('extras') {
              <app-complementary-photos
                [inspection]="inspection()!"
                [readonlyMode]="isCancelled()"
              />
            }

            <!-- ABA 4: FINALIZAR (Seções 8 e 9 + PDF + R2) -->
            @case ('finalize') {
              <app-agreements-review
                [inspection]="inspection()!"
                [readonlyMode]="isCancelled()"
              />
            }
          }
        }
      </main>

      <!-- Modal / Bottom Sheet: + Novo Ambiente -->
      @if (showAddRoomModal()) {
        <div
          class="fixed inset-0 z-40 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          (click)="closeAddRoomModal()"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-room-modal-title"
            class="w-full sm:max-w-lg max-h-[88dvh] flex flex-col rounded-t-[20px] sm:rounded-[18px] bg-[var(--dark-card)] border border-[var(--dark-border)] overflow-hidden"
            (click)="$event.stopPropagation()"
          >
            <!-- Modal Header -->
            <div class="flex items-center justify-between gap-3 px-5 py-4 border-b border-[var(--dark-border)] shrink-0">
              <div class="flex flex-col">
                <h2 id="add-room-modal-title" class="font-display text-[16px] font-bold text-[var(--dark-text)]">
                  Novo Ambiente
                </h2>
                <p class="font-body text-[12px] text-[var(--dark-muted)]">
                  Escolha um template oficial e personalize o nome
                </p>
              </div>
              <button
                type="button"
                (click)="closeAddRoomModal()"
                aria-label="Fechar modal"
                class="size-10 rounded-[10px] bg-[var(--dark-elevated)] border border-[var(--dark-border)] text-[var(--dark-muted)] hover:text-[var(--dark-text)] flex items-center justify-center"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            <!-- Modal Body -->
            <div class="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-4">
              <div class="flex flex-col gap-1.5">
                <label for="new-room-name-input" class="font-body text-[12px] font-semibold text-[var(--dark-muted)]">
                  Nome do ambiente *
                </label>
                <input
                  id="new-room-name-input"
                  type="text"
                  maxlength="120"
                  [value]="newRoomName()"
                  (input)="onNewRoomNameInput($event)"
                  (keydown.enter)="submitNewRoom()"
                  placeholder="Ex.: Dormitório 01 (Suíte)"
                  class="min-h-[46px] w-full px-3.5 rounded-[12px] bg-[var(--dark-elevated)] border border-[var(--dark-border)] font-display text-[14px] font-semibold text-[var(--dark-text)] placeholder:text-[var(--dark-muted)] focus:outline-none focus:border-[var(--brand-gold)] transition"
                />
              </div>

              <div class="flex flex-col gap-2">
                <span class="font-body text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--dark-muted)]">
                  Templates Oficiais ({{ availableTemplates().length }})
                </span>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  @for (tpl of availableTemplates(); track tpl.key) {
                    <button
                      type="button"
                      (click)="selectTemplate(tpl)"
                      [class]="templateCardClass(selectedTemplateKey() === tpl.key)"
                    >
                      <div class="flex items-center justify-between gap-2 w-full">
                        <span class="font-display text-[13px] font-bold text-left leading-4">
                          {{ tpl.defaultName }}
                        </span>
                        <span class="shrink-0 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[var(--dark-bg)]/80 text-[var(--dark-muted)]">
                          {{ tpl.defaultCategories.length }} itens
                        </span>
                      </div>
                      <p class="font-body text-[11px] text-[var(--dark-muted)] text-left line-clamp-1 w-full">
                        {{ tpl.defaultCategories.join(' • ') }}
                      </p>
                    </button>
                  }
                </div>
              </div>
            </div>

            <!-- Modal Footer -->
            <div class="px-5 py-3.5 border-t border-[var(--dark-border)] bg-[var(--dark-bg)]/70 flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                (click)="closeAddRoomModal()"
                [disabled]="inspectionStore.addingRoom()"
                class="min-h-[46px] px-4 rounded-[12px] bg-[var(--dark-elevated)] border border-[var(--dark-border)] font-body text-[13px] font-semibold text-[var(--dark-text)]"
              >
                Cancelar
              </button>
              <button
                type="button"
                (click)="submitNewRoom()"
                [disabled]="!newRoomName().trim() || inspectionStore.addingRoom()"
                class="min-h-[46px] flex-1 px-4 rounded-[12px] bg-[var(--brand-gold)] hover:bg-[var(--brand-gold-dark)] text-[var(--dark-bg)] font-display text-[14px] font-bold flex items-center justify-center gap-2 disabled:opacity-50 transition"
              >
                @if (inspectionStore.addingRoom()) {
                  <span class="size-4 rounded-full border-2 border-[var(--dark-bg)]/30 border-t-[var(--dark-bg)] animate-spin"></span>
                  <span>Adicionando...</span>
                } @else {
                  <span>Criar Ambiente</span>
                }
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `
})
export class InspectionWorkspacePage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly inspectionStore = inject(InspectionStore);
  private readonly notificationStore = inject(NotificationStore);

  protected readonly inspectionId = signal<string>('');
  protected readonly activeTab = signal<WorkspaceTab>('rooms');
  protected readonly selectedRoomId = signal<string | null>(null);

  protected readonly showAddRoomModal = signal<boolean>(false);
  protected readonly selectedTemplateKey = signal<string>('Facade');
  protected readonly newRoomName = signal<string>('');

  protected readonly inspection = computed<InspectionDetailResponse | null>(() => {
    const detail = this.inspectionStore.activeInspection();
    const id = this.inspectionId();
    return detail && detail.id === id ? detail : null;
  });

  protected readonly rooms = computed<InspectionRoomResponse[]>(() => {
    const detail = this.inspection();
    if (!detail) return [];
    return [...detail.rooms].sort((a, b) => a.sortOrder - b.sortOrder);
  });

  protected readonly selectedRoom = computed<InspectionRoomResponse | null>(() => {
    const list = this.rooms();
    if (!list.length) return null;
    const id = this.selectedRoomId();
    return list.find(room => room.id === id) ?? list[0];
  });

  protected readonly selectedRoomIndex = computed<number>(() => {
    const active = this.selectedRoom();
    if (!active) return 1;
    const idx = this.rooms().findIndex(room => room.id === active.id);
    return idx >= 0 ? idx + 1 : 1;
  });

  protected readonly occurrencesCount = computed(
    () => this.inspection()?.occurrences.length ?? 0
  );
  protected readonly extrasCount = computed(
    () => this.inspection()?.complementaryPhotos.length ?? 0
  );
  protected readonly isDraft = computed(
    () => this.inspection()?.status === InspectionStatus.Draft
  );
  protected readonly isCancelled = computed(
    () => this.inspection()?.status === InspectionStatus.Cancelled
  );

  protected readonly availableTemplates = computed<ReadonlyArray<RoomTemplateResponse>>(() => {
    const fromApi = this.inspectionStore.roomTemplates();
    return fromApi.length > 0 ? fromApi : FALLBACK_ROOM_TEMPLATES;
  });

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.inspectionStore.clearSelectedInspection();
    });

    effect(
      () => {
        const list = this.rooms();
        const currentSelected = this.selectedRoomId();
        if (!list.length) {
          if (currentSelected !== null) {
            this.selectedRoomId.set(null);
          }
          return;
        }
        if (!currentSelected || !list.some(r => r.id === currentSelected)) {
          this.selectedRoomId.set(list[0].id);
        }
      },
      { allowSignalWrites: true }
    );
  }

  ngOnInit(): void {
    this.inspectionStore.loadRoomTemplates();

    this.route.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(params => {
        const id = params.get('id') ?? '';
        this.inspectionId.set(id);
        this.selectedRoomId.set(null);
        this.activeTab.set('rooms');
        if (id) {
          this.inspectionStore.loadInspectionById(id, detail => {
            if (detail.rooms.length > 0) {
              const sorted = [...detail.rooms].sort((a, b) => a.sortOrder - b.sortOrder);
              this.selectedRoomId.set(sorted[0].id);
            }
          });
        }
      });
  }

  protected reloadInspection(): void {
    const id = this.inspectionId();
    if (id) {
      this.inspectionStore.loadInspectionById(id);
    }
  }

  protected setActiveTab(tab: WorkspaceTab): void {
    this.activeTab.set(tab);
  }

  protected selectRoom(roomId: string): void {
    this.selectedRoomId.set(roomId);
  }

  protected onRoomDeleted(deletedRoomId: string): void {
    const remaining = this.rooms().filter(r => r.id !== deletedRoomId);
    this.selectedRoomId.set(remaining[0]?.id ?? null);
  }

  protected openAddRoomModal(): void {
    if (this.isCancelled()) return;
    const templates = this.availableTemplates();
    const firstUnused =
      templates.find(
        tpl => !this.rooms().some(r => (r.roomTemplateKey ?? '').toLowerCase() === tpl.key.toLowerCase())
      ) ?? templates[0];

    if (firstUnused) {
      this.selectTemplate(firstUnused);
    }
    this.showAddRoomModal.set(true);
  }

  protected closeAddRoomModal(): void {
    if (this.inspectionStore.addingRoom()) return;
    this.showAddRoomModal.set(false);
  }

  protected selectTemplate(template: RoomTemplateResponse): void {
    this.selectedTemplateKey.set(template.key);
    this.newRoomName.set(this.suggestRoomName(template));
  }

  private suggestRoomName(template: RoomTemplateResponse): string {
    const existingWithTemplate = this.rooms().filter(
      room => (room.roomTemplateKey ?? '').toLowerCase() === template.key.toLowerCase()
    ).length;

    if (existingWithTemplate === 0) {
      return template.defaultName;
    }

    return `${template.defaultName} ${String(existingWithTemplate + 1).padStart(2, '0')}`;
  }

  protected onNewRoomNameInput(event: Event): void {
    this.newRoomName.set((event.target as HTMLInputElement).value);
  }

  protected submitNewRoom(): void {
    const detail = this.inspection();
    const trimmedName = this.newRoomName().trim();
    if (!detail || !trimmedName) {
      this.notificationStore.warning('Informe um nome para o novo ambiente.');
      return;
    }

    const nextSortOrder =
      this.rooms().reduce((max, room) => Math.max(max, room.sortOrder), 0) + 1;

    this.inspectionStore.addRoom(
      detail.id,
      {
        name: trimmedName,
        roomTemplateKey: this.selectedTemplateKey() || null,
        sortOrder: nextSortOrder
      },
      createdRoom => {
        this.selectedRoomId.set(createdRoom.id);
        this.showAddRoomModal.set(false);
        this.activeTab.set('rooms');
      }
    );
  }

  protected tabButtonClass(active: boolean): string {
    const base =
      'min-h-[38px] px-3 rounded-[9px] border font-body text-[12px] flex items-center gap-1.5 shrink-0 transition';
    return active
      ? `${base} bg-[var(--brand-gold)]/15 border-[var(--brand-gold)] text-[var(--brand-gold)] font-bold`
      : `${base} bg-[var(--dark-card)] border-[var(--dark-border)] text-[var(--dark-muted)] font-medium hover:text-[var(--dark-text)]`;
  }

  protected tabBadgeClass(active: boolean): string {
    return active
      ? 'bg-[var(--brand-gold)]/25 text-[var(--brand-gold)]'
      : 'bg-[var(--dark-elevated)] text-[var(--dark-muted)]';
  }

  protected roomPillClass(active: boolean): string {
    const base =
      'min-h-[40px] px-3 rounded-[10px] border font-body text-[12px] flex items-center gap-1.5 shrink-0 active:scale-[0.98] transition';
    return active
      ? `${base} bg-[var(--dark-elevated)] border-[var(--brand-gold)] text-[var(--dark-text)] font-semibold`
      : `${base} bg-[var(--dark-card)] border-[var(--dark-border)] text-[var(--dark-muted)] font-medium hover:text-[var(--dark-text)]`;
  }

  protected templateCardClass(selected: boolean): string {
    const base =
      'p-3 rounded-[12px] border flex flex-col gap-1 items-start active:scale-[0.99] transition';
    return selected
      ? `${base} bg-[var(--brand-gold)]/14 border-[var(--brand-gold)] text-[var(--brand-gold)]`
      : `${base} bg-[var(--dark-elevated)] border-[var(--dark-border)] text-[var(--dark-text)] hover:border-[var(--brand-gold-dark)]`;
  }

  protected formatCompactAddress(detail: InspectionDetailResponse): string {
    const snap = detail.propertySnapshot;
    const streetPart = [snap.street, snap.number].filter(Boolean).join(', ');
    if (streetPart) return streetPart;
    return snap.neighborhood || snap.city || 'Imóvel';
  }

  protected typeShortLabel(type: InspectionType): string {
    switch (type) {
      case InspectionType.Entry:
        return 'Entrada';
      case InspectionType.Exit:
        return 'Saída';
      case InspectionType.ComplementaryCheck:
        return 'Conferência';
      default:
        return 'Vistoria';
    }
  }

  protected statusLabel(status: InspectionStatus): string {
    switch (status) {
      case InspectionStatus.Draft:
        return 'Rascunho';
      case InspectionStatus.Completed:
        return 'Finalizada';
      case InspectionStatus.Cancelled:
        return 'Cancelada';
      default:
        return 'Status';
    }
  }

  protected statusBadgeClass(status: InspectionStatus): string {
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
}
