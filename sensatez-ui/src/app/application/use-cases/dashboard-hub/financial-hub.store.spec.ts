import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CalendarVisualStatus, ChargeStatus } from '../../../domain/enums/domain-enums';
import { CalendarChargeItemResponse } from '../../../domain/models/rent-charge.model';
import { ChargePort, DashboardPort, NotificationPort } from '../../../domain/ports/ports.tokens';
import { FinancialHubStore } from './financial-hub.store';

function makeItem(overrides: Partial<CalendarChargeItemResponse>): CalendarChargeItemResponse {
  return {
    id: '1',
    leaseContractId: 'c1',
    propertyId: 'p1',
    propertyAddress: 'Rua Oscar Freire, 1420',
    tenantName: 'Mariana Costa',
    ownerName: 'Carlos Albuquerque',
    dueDate: '2026-05-10',
    originalAmount: 3000,
    updatedTotalAmount: 3000,
    commissionPercentage: 10,
    commissionAmount: 300,
    netOwnerAmount: 2700,
    status: ChargeStatus.Pending,
    visualStatus: CalendarVisualStatus.Upcoming,
    daysOverdue: 0,
    isTransferredToOwner: false,
    ...overrides
  };
}

describe('FinancialHubStore', () => {
  let store: FinancialHubStore;
  const chargePortMock = {
    getCalendarMonth: vi.fn(),
    getOverdue: vi.fn(),
    getById: vi.fn(),
    pay: vi.fn(),
    transferToOwner: vi.fn(),
    updateNotes: vi.fn(),
    batchPay: vi.fn(),
    batchDelete: vi.fn()
  };
  const dashboardPortMock = {
    getMonthlySummary: vi.fn(),
    getAlerts: vi.fn(),
    getOwnerStatement: vi.fn()
  };
  const notificationMock = {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn()
  };

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        FinancialHubStore,
        { provide: ChargePort, useValue: chargePortMock },
        { provide: DashboardPort, useValue: dashboardPortMock },
        { provide: NotificationPort, useValue: notificationMock }
      ]
    });
    store = TestBed.inject(FinancialHubStore);
  });

  it('filters calendar items by semaphore status, pending transfer, and search query', () => {
    const items = [
      makeItem({
        id: 'paid-pending-transfer',
        tenantName: 'Fernando Gomes',
        status: ChargeStatus.Paid,
        visualStatus: CalendarVisualStatus.Paid,
        isTransferredToOwner: false
      }),
      makeItem({
        id: 'paid-transferred',
        tenantName: 'Mariana Costa',
        status: ChargeStatus.Paid,
        visualStatus: CalendarVisualStatus.Paid,
        isTransferredToOwner: true
      }),
      makeItem({
        id: 'overdue',
        propertyAddress: 'Rua dos Pinheiros, 610',
        tenantName: 'Lucas Martins',
        status: ChargeStatus.Pending,
        visualStatus: CalendarVisualStatus.Overdue,
        daysOverdue: 10
      })
    ];

    store.calendarData.set({
      year: 2026,
      month: 5,
      totalExpected: 9000,
      totalPaid: 6000,
      totalOverdue: 3000,
      totalCommissionExpected: 900,
      totalNetOwnerExpected: 8100,
      totalChargesCount: 3,
      items
    });

    expect(store.filteredCalendarItems()).toHaveLength(3);

    store.semaphoreFilter.set('PENDING_TRANSFER');
    expect(store.filteredCalendarItems().map(i => i.id)).toEqual(['paid-pending-transfer']);

    store.semaphoreFilter.set('OVERDUE');
    expect(store.filteredCalendarItems().map(i => i.id)).toEqual(['overdue']);

    store.semaphoreFilter.set('ALL');
    store.searchQuery.set('pinheiros');
    expect(store.filteredCalendarItems().map(i => i.id)).toEqual(['overdue']);
  });

  it('loads all hub datasets and computes totalAlertsCount', () => {
    chargePortMock.getCalendarMonth.mockReturnValue(of({ year: 2026, month: 5, items: [] }));
    chargePortMock.getOverdue.mockReturnValue(of({ totalOriginalAmount: 0, totalUpdatedAmount: 0, overdueChargesCount: 0, affectedContractsCount: 0, items: [] }));
    dashboardPortMock.getMonthlySummary.mockReturnValue(of({ year: 2026, month: 5 }));
    dashboardPortMock.getAlerts.mockReturnValue(
      of({
        overdueCharges: [{}],
        pendingOwnerTransfers: [{}, {}],
        dueSoonCharges: [{}],
        expiringContracts: [],
        readjustmentEligibleContracts: [{}]
      })
    );

    store.loadAllHubData();

    expect(store.loading()).toBe(false);
    expect(store.totalAlertsCount()).toBe(5);
  });
});
