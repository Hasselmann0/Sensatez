import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  effect,
  inject,
  signal
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthStore } from '../../../application/stores/auth.store';
import { InspectionStore } from '../../../application/stores/inspection.store';
import {
  CreateInspectionRequest,
  InspectionContractOption,
  InspectionDetailResponse,
  InspectionPropertyOption,
  InspectionStatus,
  InspectionType,
  UpdateInspectionRequest
} from '../../../domain/models/inspection.model';

interface TypeOption {
  value: InspectionType;
  label: string;
}

@Component({
  selector: 'app-inspection-cover-page',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="min-h-dvh flex flex-col bg-[var(--dark-bg)] text-[var(--dark-text)]">
      <!-- Header -->
      <header class="sticky top-0 z-20 flex items-center gap-3 px-5 pt-4 pb-3.5 bg-[var(--dark-bg)]/95 backdrop-blur-md border-b border-[var(--dark-border)]">
        <a
          [routerLink]="backLink()"
          aria-label="Voltar"
          class="min-w-[44px] min-h-[44px] rounded-[12px] bg-[var(--dark-card)] border border-[var(--dark-border)] hover:border-[var(--brand-gold-dark)] flex items-center justify-center text-[var(--dark-text)] active:scale-95 transition shrink-0"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="m15 18-6-6 6-6" />
          </svg>
        </a>

        <div class="flex flex-col min-w-0">
          <h1 class="font-display text-[18px] font-bold tracking-[-0.01em] text-[var(--dark-text)] truncate">
            {{ isEditMode() ? 'Editar Capa da Vistoria' : 'Nova Vistoria' }}
          </h1>
          <p class="font-body text-[12px] text-[var(--dark-muted)] truncate">
            Seção 1 &amp; 2 • Imóvel e Identificação
          </p>
        </div>
      </header>

      <!-- Main Form -->
      <main class="flex-1 px-5 pt-4 pb-10">
        @if (isEditMode() && inspectionStore.loading() && !loadedDetail()) {
          <div class="flex flex-col gap-4 animate-pulse">
            <div class="h-32 rounded-[16px] bg-[var(--dark-card)] border border-[var(--dark-border)]"></div>
            <div class="h-64 rounded-[16px] bg-[var(--dark-card)] border border-[var(--dark-border)]"></div>
          </div>
        } @else {
          @if (isReadOnlyEdit()) {
            <div class="mb-4 px-3.5 py-3 rounded-[12px] bg-[#F59E0B]/12 border border-[#F59E0B]/40 flex items-center gap-2.5">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#F59E0B" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="shrink-0" aria-hidden="true">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
              <p class="font-body text-[12px] leading-4 text-[#FDE68A]">
                Esta vistoria já foi finalizada ou cancelada. A edição da capa só é permitida enquanto ela estiver em rascunho.
              </p>
            </div>
          }

          <form [formGroup]="form" (ngSubmit)="submit()" novalidate class="flex flex-col gap-5">
            <!-- Section 1: Property & Contract Selection (Create) or Snapshot (Edit) -->
            <section class="p-4 rounded-[16px] bg-[var(--dark-card)] border border-[var(--dark-border)] flex flex-col gap-4">
              <div class="flex items-center justify-between gap-2">
                <h2 class="font-display text-[14px] font-bold tracking-[0.04em] uppercase text-[var(--brand-gold)]">
                  1. Imóvel e Locação
                </h2>
                @if (isEditMode()) {
                  @if (isReadOnlyEdit()) {
                    <span class="py-0.5 px-2 rounded-md bg-[var(--dark-elevated)] text-[var(--dark-muted)] text-[11px] font-medium">
                      Somente leitura
                    </span>
                  } @else {
                    <span class="py-0.5 px-2 rounded-md bg-[var(--brand-gold)]/15 text-[var(--brand-gold)] text-[11px] font-medium">
                      Editável
                    </span>
                  }
                }
              </div>

              @if (!isEditMode()) {
                <!-- Property Select -->
                <div class="flex flex-col gap-1.5">
                  <label for="cover-property" class="font-body text-[12px] font-semibold text-[var(--dark-muted)]">
                    Imóvel *
                  </label>
                  <select
                    id="cover-property"
                    formControlName="propertyId"
                    (change)="onPropertySelected($event)"
                    class="min-h-[48px] w-full px-3.5 rounded-[12px] bg-[var(--dark-elevated)] border border-[var(--dark-border)] text-[14px] text-[var(--dark-text)] focus:outline-none focus:border-[var(--brand-gold)] transition"
                  >
                    <option value="">Selecione um imóvel...</option>
                    @for (prop of inspectionStore.properties(); track prop.id) {
                      <option [value]="prop.id">
                        {{ prop.code ? prop.code + ' — ' : '' }}{{ prop.fullAddress || formatPropertyAddress(prop) }}
                      </option>
                    }
                  </select>
                  @if (showError('propertyId')) {
                    <p class="text-[12px] text-[var(--status-ruim)]">
                      Selecione o imóvel da vistoria.
                    </p>
                  }
                </div>
              }

              <!-- Read-only Preview Card -->
              @if (previewInfo(); as preview) {
                <div class="p-3.5 rounded-[12px] bg-[var(--dark-elevated)] border border-[var(--brand-gold-dark)]/45 flex flex-col gap-2.5">
                  <div class="flex flex-col gap-0.5">
                    <span class="font-body text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--dark-muted)]">
                      Endereço do Imóvel
                    </span>
                    <span class="font-display text-[14px] font-bold text-[var(--dark-text)]">
                      {{ preview.address }}
                    </span>
                  </div>

                  <div class="grid grid-cols-1 gap-2 pt-2 border-t border-[var(--dark-border)]">
                    <div class="flex flex-col gap-0.5">
                      <span class="font-body text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--dark-muted)]">
                        Locador
                      </span>
                      <span class="font-body text-[13px] font-medium text-[var(--dark-text)]">
                        {{ preview.ownerName }}
                      </span>
                    </div>

                    @if (preview.tenantName) {
                      <div class="flex flex-col gap-0.5">
                        <span class="font-body text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--dark-muted)]">
                          Locatário
                        </span>
                        <span class="font-body text-[13px] font-medium text-[var(--dark-text)]">
                          {{ preview.tenantName }}
                        </span>
                      </div>
                    }

                    @if (preview.leaseStartDate || preview.leaseEndDate) {
                      <div class="grid grid-cols-2 gap-3 pt-1">
                        <div class="flex flex-col gap-0.5">
                          <span class="font-body text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--dark-muted)]">
                            Início da Locação
                          </span>
                          <span class="font-body text-[13px] font-medium text-[var(--dark-text)]">
                            {{ formatDate(preview.leaseStartDate) || '—' }}
                          </span>
                        </div>
                        <div class="flex flex-col gap-0.5">
                          <span class="font-body text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--dark-muted)]">
                            Término da Locação
                          </span>
                          <span class="font-body text-[13px] font-medium text-[var(--dark-text)]">
                            {{ formatDate(preview.leaseEndDate) || '—' }}
                          </span>
                        </div>
                      </div>
                    }
                  </div>
                </div>
              }

              <!-- Editable Lease Contract & Tenant Selects -->
              @if ((isEditMode() && !isReadOnlyEdit()) || (!isEditMode() && selectedPropertyId())) {
                <div class="flex flex-col gap-1.5">
                  <label for="cover-contract" class="font-body text-[12px] font-semibold text-[var(--dark-muted)]">
                    Contrato de Locação
                  </label>
                  <select
                    id="cover-contract"
                    formControlName="leaseContractId"
                    (change)="onContractSelected($event)"
                    class="min-h-[48px] w-full px-3.5 rounded-[12px] bg-[var(--dark-elevated)] border border-[var(--dark-border)] text-[14px] text-[var(--dark-text)] focus:outline-none focus:border-[var(--brand-gold)] transition"
                  >
                    <option value="">Sem contrato vinculado</option>
                    @for (contract of availableContracts(); track contract.id) {
                      <option [value]="contract.id">
                        {{ contract.tenantName }} ({{ formatDate(contract.startDate) }} - {{ formatDate(contract.endDate) }}){{ contract.isActive ? ' • Ativo' : '' }}
                      </option>
                    }
                  </select>
                </div>

                <div class="flex flex-col gap-1.5">
                  <div class="flex items-center justify-between gap-2">
                    <label for="cover-tenant" class="font-body text-[12px] font-semibold text-[var(--dark-muted)]">
                      Locatário Cadastrado
                    </label>
                    @if (selectedContractId() || selectedTenantId()) {
                      <button
                        type="button"
                        (click)="clearLeaseAndTenant()"
                        class="text-[11px] font-semibold text-[var(--status-ruim)] hover:underline active:opacity-80 transition"
                      >
                        Limpar
                      </button>
                    }
                  </div>
                  <select
                    id="cover-tenant"
                    formControlName="tenantId"
                    (change)="onTenantSelected($event)"
                    [disabled]="!!selectedContractId()"
                    class="min-h-[48px] w-full px-3.5 rounded-[12px] bg-[var(--dark-elevated)] border border-[var(--dark-border)] text-[14px] text-[var(--dark-text)] disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:border-[var(--brand-gold)] transition"
                  >
                    <option value="">Sem locatário</option>
                    @for (t of inspectionStore.tenants(); track t.id) {
                      <option [value]="t.id">
                        {{ t.fullName }} ({{ t.document }})
                      </option>
                    }
                  </select>
                  <p class="font-body text-[11px] text-[var(--dark-muted)]">
                    Preenchido automaticamente se selecionar um contrato acima.
                  </p>
                </div>
              }
            </section>

            <!-- Section 2: Inspection Identification & Characteristics -->
            <section class="p-4 rounded-[16px] bg-[var(--dark-card)] border border-[var(--dark-border)] flex flex-col gap-4">
              <h2 class="font-display text-[14px] font-bold tracking-[0.04em] uppercase text-[var(--brand-gold)]">
                2. Dados da Vistoria
              </h2>

              <!-- Inspection Type Segmented Buttons -->
              <div class="flex flex-col gap-1.5">
                <span class="font-body text-[12px] font-semibold text-[var(--dark-muted)]">
                  Tipo de Vistoria *
                </span>
                <div class="grid grid-cols-3 gap-2" role="group" aria-label="Tipo de vistoria">
                  @for (opt of typeOptions; track opt.value) {
                    <button
                      type="button"
                      [disabled]="isReadOnlyEdit()"
                      (click)="setType(opt.value)"
                      [class]="segmentBtnClass(form.controls.type.value === opt.value)"
                    >
                      {{ opt.label }}
                    </button>
                  }
                </div>
              </div>

              <!-- Date & Time -->
              <div class="grid grid-cols-2 gap-3">
                <div class="flex flex-col gap-1.5">
                  <label for="cover-date" class="font-body text-[12px] font-semibold text-[var(--dark-muted)]">
                    Data *
                  </label>
                  <input
                    id="cover-date"
                    type="date"
                    formControlName="inspectionDate"
                    class="min-h-[46px] w-full px-3 rounded-[12px] bg-[var(--dark-elevated)] border border-[var(--dark-border)] text-[14px] text-[var(--dark-text)] focus:outline-none focus:border-[var(--brand-gold)] transition"
                  />
                  @if (showError('inspectionDate')) {
                    <p class="text-[12px] text-[var(--status-ruim)]">
                      Informe a data.
                    </p>
                  }
                </div>

                <div class="flex flex-col gap-1.5">
                  <label for="cover-time" class="font-body text-[12px] font-semibold text-[var(--dark-muted)]">
                    Horário
                  </label>
                  <input
                    id="cover-time"
                    type="time"
                    formControlName="inspectionTime"
                    class="min-h-[46px] w-full px-3 rounded-[12px] bg-[var(--dark-elevated)] border border-[var(--dark-border)] text-[14px] text-[var(--dark-text)] focus:outline-none focus:border-[var(--brand-gold)] transition"
                  />
                </div>
              </div>

              <!-- Inspector Name -->
              <div class="flex flex-col gap-1.5">
                <label for="cover-inspector" class="font-body text-[12px] font-semibold text-[var(--dark-muted)]">
                  Vistoriador(a) *
                </label>
                <input
                  id="cover-inspector"
                  type="text"
                  formControlName="inspectorName"
                  placeholder="Nome completo do vistoriador"
                  class="min-h-[46px] w-full px-3.5 rounded-[12px] bg-[var(--dark-elevated)] border border-[var(--dark-border)] text-[14px] text-[var(--dark-text)] placeholder:text-[var(--dark-muted)]/60 focus:outline-none focus:border-[var(--brand-gold)] transition"
                />
                @if (showError('inspectorName')) {
                  <p class="text-[12px] text-[var(--status-ruim)]">
                    Informe o nome do(a) vistoriador(a).
                  </p>
                }
              </div>

              <!-- Accompanied By -->
              <div class="flex flex-col gap-1.5">
                <label for="cover-accompanied" class="font-body text-[12px] font-semibold text-[var(--dark-muted)]">
                  Responsável pelo acompanhamento
                </label>
                <input
                  id="cover-accompanied"
                  type="text"
                  formControlName="accompaniedBy"
                  placeholder="Ex.: Locatário, proprietário ou corretor"
                  class="min-h-[46px] w-full px-3.5 rounded-[12px] bg-[var(--dark-elevated)] border border-[var(--dark-border)] text-[14px] text-[var(--dark-text)] placeholder:text-[var(--dark-muted)]/60 focus:outline-none focus:border-[var(--brand-gold)] transition"
                />
              </div>

              <!-- Contract Reference -->
              <div class="flex flex-col gap-1.5">
                <label for="cover-contract-ref" class="font-body text-[12px] font-semibold text-[var(--dark-muted)]">
                  Contrato / referência
                </label>
                <input
                  id="cover-contract-ref"
                  type="text"
                  formControlName="contractReference"
                  placeholder="Ex.: CTR-2026-041"
                  class="min-h-[46px] w-full px-3.5 rounded-[12px] bg-[var(--dark-elevated)] border border-[var(--dark-border)] text-[14px] text-[var(--dark-text)] placeholder:text-[var(--dark-muted)]/60 focus:outline-none focus:border-[var(--brand-gold)] transition"
                />
              </div>

              <!-- Area & Furnished -->
              <div class="grid grid-cols-2 gap-3 items-start">
                <div class="flex flex-col gap-1.5">
                  <label for="cover-area" class="font-body text-[12px] font-semibold text-[var(--dark-muted)]">
                    Área aprox. (m²)
                  </label>
                  <input
                    id="cover-area"
                    type="number"
                    step="0.01"
                    min="0"
                    inputmode="decimal"
                    formControlName="approximateAreaSqm"
                    placeholder="Ex.: 85"
                    class="min-h-[46px] w-full px-3.5 rounded-[12px] bg-[var(--dark-elevated)] border border-[var(--dark-border)] text-[14px] text-[var(--dark-text)] placeholder:text-[var(--dark-muted)]/60 focus:outline-none focus:border-[var(--brand-gold)] transition"
                  />
                </div>

                <div class="flex flex-col gap-1.5">
                  <span class="font-body text-[12px] font-semibold text-[var(--dark-muted)]">
                    Mobiliado
                  </span>
                  <div class="grid grid-cols-2 gap-2" role="group" aria-label="Imóvel mobiliado">
                    <button
                      type="button"
                      [disabled]="isReadOnlyEdit()"
                      (click)="setFurnished(true)"
                      [class]="segmentBtnClass(form.controls.isFurnished.value === true)"
                    >
                      Sim
                    </button>
                    <button
                      type="button"
                      [disabled]="isReadOnlyEdit()"
                      (click)="setFurnished(false)"
                      [class]="segmentBtnClass(form.controls.isFurnished.value === false)"
                    >
                      Não
                    </button>
                  </div>
                </div>
              </div>

              <!-- Keys and Controls -->
              <div class="flex flex-col gap-1.5">
                <label for="cover-keys" class="font-body text-[12px] font-semibold text-[var(--dark-muted)]">
                  Nº de chaves / controles
                </label>
                <input
                  id="cover-keys"
                  type="text"
                  formControlName="keysAndControlsCount"
                  placeholder="Ex.: 3 chaves tetra, 2 controles de portão"
                  class="min-h-[46px] w-full px-3.5 rounded-[12px] bg-[var(--dark-elevated)] border border-[var(--dark-border)] text-[14px] text-[var(--dark-text)] placeholder:text-[var(--dark-muted)]/60 focus:outline-none focus:border-[var(--brand-gold)] transition"
                />
              </div>
            </section>

            <!-- Submit Button -->
            @if (!isReadOnlyEdit()) {
              <button
                type="submit"
                [disabled]="inspectionStore.saving()"
                class="min-h-[50px] w-full px-4 rounded-[12px] bg-[var(--brand-gold)] hover:bg-[var(--brand-gold-dark)] disabled:opacity-60 disabled:cursor-not-allowed text-[var(--dark-bg)] font-display text-[15px] font-bold flex items-center justify-center gap-2 active:scale-[0.99] transition"
              >
                @if (inspectionStore.saving()) {
                  <svg class="animate-spin size-5 text-[var(--dark-bg)]" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="3" />
                    <path class="opacity-85" fill="currentColor" d="M4 12a8 8 0 018-8v3a5 5 0 00-5 5H4z" />
                  </svg>
                  <span>Salvando...</span>
                } @else {
                  <span>{{ isEditMode() ? 'Salvar Alterações da Capa' : 'Criar Vistoria e Avançar' }}</span>
                }
              </button>
            }
          </form>
        }
      </main>
    </div>
  `
})
export class InspectionCoverPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly authStore = inject(AuthStore);
  readonly inspectionStore = inject(InspectionStore);

  private readonly inspectionId = signal<string | null>(
    this.route.snapshot.paramMap.get('id')
  );
  readonly isEditMode = computed(() => !!this.inspectionId());
  readonly isReadOnlyEdit = computed(() => {
    const detail = this.loadedDetail();
    return this.isEditMode() && !!detail && detail.status !== InspectionStatus.Draft;
  });
  readonly backLink = computed(() =>
    this.isEditMode() ? ['/vistorias', this.inspectionId()!] : ['/vistorias']
  );

  readonly submitted = signal(false);
  readonly selectedPropertyId = signal<string>('');
  readonly selectedContractId = signal<string>('');
  readonly selectedTenantId = signal<string>('');
  readonly loadedDetail = signal<InspectionDetailResponse | null>(null);
  private contractManuallyCleared = false;

  readonly typeOptions: ReadonlyArray<TypeOption> = [
    { value: InspectionType.Entry, label: 'Entrada' },
    { value: InspectionType.Exit, label: 'Saída' },
    { value: InspectionType.ComplementaryCheck, label: 'Conferência' }
  ];

  readonly availableContracts = computed<InspectionContractOption[]>(() => {
    const propertyId = this.selectedPropertyId();
    if (!propertyId) return [];
    return this.inspectionStore
      .contracts()
      .filter(contract => contract.propertyId === propertyId);
  });

  readonly previewInfo = computed(() => {
    const detail = this.loadedDetail();
    const contractId = this.selectedContractId();
    const tenantId = this.selectedTenantId();
    const contract = contractId
      ? this.availableContracts().find(item => item.id === contractId)
      : undefined;
    const tenant = !contractId && tenantId
      ? this.inspectionStore.tenants().find(item => item.id === tenantId)
      : undefined;

    if (this.isEditMode() && detail) {
      const snap = detail.propertySnapshot;
      const addressParts = [
        `${snap.street}, ${snap.number}`,
        snap.complement ? snap.complement : null,
        snap.neighborhood,
        `${snap.city}/${snap.state}`
      ].filter(Boolean);

      let tenantName: string | null = null;
      let leaseStartDate: string | null = null;
      let leaseEndDate: string | null = null;

      if (contractId) {
        if (contract) {
          tenantName = contract.tenantName;
          leaseStartDate = contract.startDate;
          leaseEndDate = contract.endDate;
        } else if (snap.leaseContractId === contractId) {
          tenantName = snap.tenantName;
          leaseStartDate = snap.leaseStartDate;
          leaseEndDate = snap.leaseEndDate;
        }
      } else if (tenantId) {
        if (tenant) {
          tenantName = tenant.fullName;
        } else if (!snap.leaseContractId && snap.tenantId === tenantId) {
          tenantName = snap.tenantName;
        }
      }

      return {
        address: addressParts.join(' • '),
        ownerName: snap.ownerName,
        tenantName,
        leaseStartDate,
        leaseEndDate
      };
    }

    const prop = this.inspectionStore
      .properties()
      .find(item => item.id === this.selectedPropertyId());
    if (!prop) return null;

    return {
      address: prop.fullAddress || this.formatPropertyAddress(prop),
      ownerName: prop.ownerName,
      tenantName: contract?.tenantName ?? tenant?.fullName ?? null,
      leaseStartDate: contract?.startDate ?? null,
      leaseEndDate: contract?.endDate ?? null
    };
  });

  readonly form = this.fb.nonNullable.group({
    propertyId: ['', [Validators.required]],
    leaseContractId: [''],
    tenantId: [''],
    type: [InspectionType.Entry, [Validators.required]],
    inspectionDate: [this.todayIsoDate(), [Validators.required]],
    inspectionTime: [this.currentTimeHm()],
    inspectorName: [this.authStore.user()?.fullName ?? '', [Validators.required]],
    accompaniedBy: [''],
    contractReference: [''],
    approximateAreaSqm: [''],
    isFurnished: [false],
    keysAndControlsCount: ['']
  });

  constructor() {
    effect(
      () => {
        if (this.isEditMode() || this.contractManuallyCleared) return;
        const propId = this.selectedPropertyId();
        const contracts = this.availableContracts();
        if (!propId || contracts.length === 0 || this.selectedContractId() || this.selectedTenantId()) return;

        const active = contracts.find(c => c.isActive) ?? contracts[0];
        if (active) {
          this.selectedContractId.set(active.id);
          this.selectedTenantId.set('');
          this.form.controls.leaseContractId.setValue(active.id);
          this.form.controls.tenantId.setValue('');
        }
      },
      { allowSignalWrites: true }
    );
  }

  ngOnInit(): void {
    this.inspectionStore.loadTenants({ onlyActive: true });

    const id = this.inspectionId();
    if (id) {
      this.form.controls.propertyId.clearValidators();
      this.form.controls.propertyId.updateValueAndValidity();

      this.inspectionStore.loadInspectionById(id, detail => {
        const contractId = detail.propertySnapshot.leaseContractId ?? '';
        const tenantId = contractId ? '' : (detail.propertySnapshot.tenantId ?? '');

        this.contractManuallyCleared = true;
        this.loadedDetail.set(detail);
        this.selectedPropertyId.set(detail.propertySnapshot.propertyId);
        this.selectedContractId.set(contractId);
        this.selectedTenantId.set(tenantId);
        this.inspectionStore.loadContracts({ propertyId: detail.propertySnapshot.propertyId });

        this.form.patchValue({
          propertyId: detail.propertySnapshot.propertyId,
          leaseContractId: contractId,
          tenantId,
          type: detail.type,
          inspectionDate: this.toIsoDateInput(detail.inspectionDate),
          inspectionTime: this.toTimeInput(detail.inspectionTime),
          inspectorName: detail.inspectorName,
          accompaniedBy: detail.accompaniedBy ?? '',
          contractReference: detail.contractReference ?? '',
          approximateAreaSqm:
            detail.approximateAreaSqm !== null && detail.approximateAreaSqm !== undefined
              ? String(detail.approximateAreaSqm)
              : '',
          isFurnished: detail.isFurnished,
          keysAndControlsCount: detail.keysAndControlsCount ?? ''
        });

        if (detail.status !== InspectionStatus.Draft) {
          this.form.disable({ emitEvent: false });
        } else {
          this.form.enable({ emitEvent: false });
        }
      });
    } else {
      this.inspectionStore.loadProperties();
    }
  }

  onPropertySelected(event: Event): void {
    const propertyId = (event.target as HTMLSelectElement | null)?.value ?? '';
    this.contractManuallyCleared = false;
    this.selectedPropertyId.set(propertyId);
    this.selectedContractId.set('');
    this.selectedTenantId.set('');
    this.form.controls.leaseContractId.setValue('');
    this.form.controls.tenantId.setValue('');

    if (propertyId) {
      this.inspectionStore.loadContracts({ propertyId });
    }
  }

  onContractSelected(event: Event): void {
    const contractId = (event.target as HTMLSelectElement | null)?.value ?? '';
    this.contractManuallyCleared = contractId === '';
    this.selectedContractId.set(contractId);
    if (contractId) {
      this.selectedTenantId.set('');
      this.form.controls.tenantId.setValue('');
    }
  }

  onTenantSelected(event: Event): void {
    const tenantId = (event.target as HTMLSelectElement | null)?.value ?? '';
    this.selectedTenantId.set(tenantId);
  }

  clearLeaseAndTenant(): void {
    this.contractManuallyCleared = true;
    this.selectedContractId.set('');
    this.selectedTenantId.set('');
    this.form.controls.leaseContractId.setValue('');
    this.form.controls.tenantId.setValue('');
  }

  setType(type: InspectionType): void {
    if (this.isReadOnlyEdit()) return;
    this.form.controls.type.setValue(type);
  }

  setFurnished(isFurnished: boolean): void {
    if (this.isReadOnlyEdit()) return;
    this.form.controls.isFurnished.setValue(isFurnished);
  }

  showError(controlName: 'propertyId' | 'inspectionDate' | 'inspectorName'): boolean {
    const control = this.form.controls[controlName];
    return control.invalid && (control.touched || this.submitted());
  }

  segmentBtnClass(active: boolean): string {
    const base =
      'min-h-[44px] px-2.5 rounded-[12px] border font-body text-[12px] leading-4 flex items-center justify-center text-center transition active:scale-[0.98]';
    return active
      ? `${base} bg-[var(--brand-gold)]/15 border-[var(--brand-gold)] text-[var(--brand-gold)] font-bold`
      : `${base} bg-[var(--dark-elevated)] border-[var(--dark-border)] text-[var(--dark-muted)] font-medium hover:text-[var(--dark-text)]`;
  }

  submit(): void {
    if (this.isReadOnlyEdit()) {
      return;
    }

    this.submitted.set(true);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    const areaNumber = raw.approximateAreaSqm.trim()
      ? Number(raw.approximateAreaSqm.replace(',', '.'))
      : null;
    const validArea =
      areaNumber !== null && Number.isFinite(areaNumber) && areaNumber >= 0
        ? areaNumber
        : null;

    const leaseContractId = this.emptyToNull(raw.leaseContractId);
    const tenantId = leaseContractId ? null : this.emptyToNull(raw.tenantId);

    const id = this.inspectionId();
    if (id) {
      const payload: UpdateInspectionRequest = {
        type: raw.type,
        inspectionDate: raw.inspectionDate,
        inspectionTime: this.emptyToNull(raw.inspectionTime),
        inspectorName: raw.inspectorName.trim(),
        accompaniedBy: this.emptyToNull(raw.accompaniedBy),
        contractReference: this.emptyToNull(raw.contractReference),
        approximateAreaSqm: validArea,
        isFurnished: raw.isFurnished,
        keysAndControlsCount: this.emptyToNull(raw.keysAndControlsCount),
        agreementsAndNotes: this.loadedDetail()?.agreementsAndNotes ?? null,
        leaseContractId,
        tenantId,
        updateLeaseAndTenant: true
      };

      this.inspectionStore.updateInspection(id, payload, () => {
        void this.router.navigate(['/vistorias', id]);
      });
      return;
    }

    const payload: CreateInspectionRequest = {
      propertyId: raw.propertyId,
      leaseContractId,
      tenantId,
      type: raw.type,
      inspectionDate: raw.inspectionDate,
      inspectionTime: this.emptyToNull(raw.inspectionTime),
      inspectorName: raw.inspectorName.trim(),
      accompaniedBy: this.emptyToNull(raw.accompaniedBy),
      contractReference: this.emptyToNull(raw.contractReference),
      approximateAreaSqm: validArea,
      isFurnished: raw.isFurnished,
      keysAndControlsCount: this.emptyToNull(raw.keysAndControlsCount)
    };

    this.inspectionStore.createInspection(payload, created => {
      void this.router.navigate(['/vistorias', created.id]);
    });
  }

  formatPropertyAddress(prop: InspectionPropertyOption): string {
    const parts = [
      `${prop.street}, ${prop.number}`,
      prop.complement ? prop.complement : null,
      prop.neighborhood,
      `${prop.city}/${prop.state}`
    ].filter(Boolean);
    return parts.join(' • ');
  }

  formatDate(value: string | null | undefined): string {
    if (!value) return '';
    const datePart = value.split('T')[0];
    const parts = datePart.split('-');
    if (parts.length !== 3) return value;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }

  private emptyToNull(value: string | null | undefined): string | null {
    const trimmed = (value ?? '').trim();
    return trimmed.length > 0 ? trimmed : null;
  }

  private todayIsoDate(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private currentTimeHm(): string {
    const now = new Date();
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    return `${hours}:${minutes}`;
  }

  private toIsoDateInput(value: string): string {
    return value ? value.split('T')[0] : this.todayIsoDate();
  }

  private toTimeInput(value: string | null): string {
    if (!value) return '';
    return value.slice(0, 5);
  }
}
