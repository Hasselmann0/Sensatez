import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  OnInit,
  ViewChild,
  computed,
  inject,
  input,
  output,
  signal
} from '@angular/core';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist/types/src/display/api';
import { NotificationStore } from '../../../application/stores/notification.store';
import { SensatezPdfGeneratorService } from '../../../infrastructure/pdf/sensatez-pdf-generator.service';

const PDF_WORKER_URL = '/assets/pdfjs/pdf.worker.min.mjs';
const ZOOM_STEPS = [0.75, 1, 1.25, 1.5] as const;
const MAX_DPR = 2;

@Component({
  selector: 'app-pdf-preview-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      role="dialog"
      aria-modal="true"
      [attr.aria-label]="title()"
      class="fixed inset-0 z-50 flex flex-col bg-[#0D0D10]/95 backdrop-blur-sm"
    >
      <!-- Top Bar (Dark Executivo Sensatez) -->
      <header class="shrink-0 bg-[var(--dark-card)] border-b border-[var(--dark-border)] px-3 py-2.5">
        <div class="max-w-3xl mx-auto flex items-center justify-between gap-2">
          <div class="min-w-0 flex flex-col">
            <span class="font-body text-[10px] font-bold tracking-[0.8px] uppercase text-[var(--brand-gold)]">
              PRÉVIA DO DOCUMENTO
            </span>
            <div class="flex items-center gap-2 min-w-0">
              <h2 class="font-display text-[14px] font-bold text-[var(--dark-text)] truncate">
                {{ title() }}
              </h2>
              @if (totalPages() > 0) {
                <span class="shrink-0 py-0.5 px-2 rounded-full bg-[var(--dark-elevated)] border border-[var(--dark-border)] font-body text-[11px] font-semibold text-[var(--brand-gold)]">
                  Pág. {{ currentPage() }} / {{ totalPages() }}
                </span>
              }
            </div>
          </div>

          <button
            type="button"
            (click)="close()"
            aria-label="Fechar prévia do PDF"
            class="min-w-[44px] min-h-[44px] px-2.5 rounded-[10px] bg-[var(--dark-elevated)] border border-[var(--dark-border)] text-[var(--dark-text)] hover:border-[var(--brand-gold)]/60 flex items-center justify-center gap-1.5 active:scale-95 transition"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
            <span class="hidden sm:inline font-body text-[12px] font-semibold">Fechar</span>
          </button>
        </div>

        <!-- Barra de Zoom Compacta -->
        @if (!loading() && !errorMessage() && totalPages() > 0) {
          <div class="max-w-3xl mx-auto mt-2 pt-2 border-t border-[var(--dark-border)]/70 flex items-center justify-between gap-2">
            <span class="font-body text-[11px] text-[var(--dark-muted)] truncate">
              {{ filename() }}
            </span>

            <div class="flex items-center gap-1 shrink-0">
              <button
                type="button"
                (click)="zoomOut()"
                [disabled]="zoomIndex() === 0"
                aria-label="Diminuir zoom"
                class="min-w-[36px] min-h-[36px] rounded-[8px] bg-[var(--dark-elevated)] border border-[var(--dark-border)] text-[var(--dark-text)] font-body text-[14px] font-bold flex items-center justify-center disabled:opacity-40 active:scale-95 transition"
              >
                −
              </button>
              <button
                type="button"
                (click)="resetZoom()"
                aria-label="Restaurar zoom 100%"
                class="min-h-[36px] px-2 rounded-[8px] bg-[var(--dark-elevated)] border border-[var(--dark-border)] font-body text-[11px] font-semibold text-[var(--dark-text)] tabular-nums"
              >
                {{ zoomPercentLabel() }}
              </button>
              <button
                type="button"
                (click)="zoomIn()"
                [disabled]="zoomIndex() === maxZoomIndex"
                aria-label="Aumentar zoom"
                class="min-w-[36px] min-h-[36px] rounded-[8px] bg-[var(--dark-elevated)] border border-[var(--dark-border)] text-[var(--dark-text)] font-body text-[14px] font-bold flex items-center justify-center disabled:opacity-40 active:scale-95 transition"
              >
                +
              </button>
            </div>
          </div>
        }
      </header>

      <!-- Área Rolável de Páginas (Lazy Rendering via IntersectionObserver) -->
      <div
        #scrollContainer
        class="flex-1 overflow-auto px-3 py-4 sm:px-6"
      >
        @if (loading()) {
          <div class="h-full min-h-[260px] flex flex-col items-center justify-center gap-3 text-center">
            <span class="size-8 rounded-full border-2 border-[var(--brand-gold)]/30 border-t-[var(--brand-gold)] animate-spin"></span>
            <p class="font-body text-[13px] font-medium text-[var(--dark-text)]">
              Renderizando prévia do laudo...
            </p>
            <p class="font-body text-[11px] text-[var(--dark-muted)]">
              Nenhum arquivo foi baixado no dispositivo.
            </p>
          </div>
        } @else if (errorMessage()) {
          <div class="max-w-md mx-auto my-8 p-5 rounded-[14px] bg-[var(--dark-card)] border border-[#EF4444]/40 flex flex-col items-center gap-3 text-center">
            <p class="font-display text-[15px] font-bold text-[#FCA5A5]">
              Não foi possível exibir a prévia inline
            </p>
            <p class="font-body text-[12px] leading-[18px] text-[var(--dark-muted)]">
              {{ errorMessage() }}
            </p>
            <button
              type="button"
              (click)="downloadCurrentBlob()"
              class="min-h-[44px] px-4 rounded-[10px] bg-gradient-to-br from-[var(--brand-gold)] to-[var(--brand-gold-dark)] font-body text-[13px] font-bold text-[#0D0D10]"
            >
              Baixar PDF agora
            </button>
          </div>
        } @else {
          <div class="flex flex-col items-center gap-4 pb-6">
            @for (pageNumber of pageNumbers(); track pageNumber) {
              <div
                [attr.data-pdf-page]="pageNumber"
                class="relative rounded-[10px] overflow-hidden bg-[#FFFFFF] shadow-[0_12px_32px_rgba(0,0,0,0.45)] border border-[var(--dark-border)] flex items-center justify-center shrink-0"
                [style.width.px]="pageContainerWidth()"
                [style.min-height.px]="pageContainerMinHeight()"
              >
                <canvas
                  [attr.data-pdf-canvas]="pageNumber"
                  class="block w-full h-auto"
                ></canvas>

                @if (!renderedPages().has(pageNumber)) {
                  <div class="absolute inset-0 bg-[#151519]/90 flex flex-col items-center justify-center gap-2">
                    <span class="size-5 rounded-full border-2 border-[var(--brand-gold)]/30 border-t-[var(--brand-gold)] animate-spin"></span>
                    <span class="font-body text-[11px] text-[var(--dark-muted)]">
                      Página {{ pageNumber }}...
                    </span>
                  </div>
                }

                <div class="absolute bottom-2 right-2 py-0.5 px-2 rounded-full bg-[#0D0D10]/75 backdrop-blur-sm pointer-events-none">
                  <span class="font-body text-[10px] font-semibold text-[#F4F4F5] tabular-nums">
                    {{ pageNumber }} / {{ totalPages() }}
                  </span>
                </div>
              </div>
            }
          </div>
        }
      </div>

      <!-- Barra Inferior de Ações -->
      <footer class="shrink-0 bg-[var(--dark-card)] border-t border-[var(--dark-border)] px-3 py-3">
        <div class="max-w-3xl mx-auto flex items-center gap-2.5">
          @if (canShareFile()) {
            <button
              type="button"
              (click)="sharePdf()"
              [disabled]="sharing()"
              class="min-h-[46px] flex-1 px-4 rounded-[12px] bg-[var(--dark-elevated)] border border-[var(--dark-border)] font-body text-[13px] font-semibold text-[var(--dark-text)] hover:border-[var(--brand-gold)]/60 flex items-center justify-center gap-2 active:scale-[0.99] disabled:opacity-50 transition"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <circle cx="18" cy="5" r="3" />
                <circle cx="6" cy="12" r="3" />
                <circle cx="18" cy="19" r="3" />
                <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
              </svg>
              <span>{{ sharing() ? 'Abrindo...' : 'Compartilhar' }}</span>
            </button>
          }

          <button
            type="button"
            (click)="downloadCurrentBlob()"
            class="min-h-[46px] flex-1 px-4 rounded-[12px] bg-gradient-to-br from-[var(--brand-gold)] to-[var(--brand-gold-dark)] font-body text-[13px] font-bold text-[#0D0D10] flex items-center justify-center gap-2 active:scale-[0.99] transition"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            <span>Baixar PDF</span>
          </button>
        </div>
      </footer>
    </div>
  `
})
export class PdfPreviewModalComponent implements OnInit, OnDestroy {
  private readonly pdfGenerator = inject(SensatezPdfGeneratorService);
  private readonly notificationStore = inject(NotificationStore);

  readonly pdfBlob = input.required<Blob>();
  readonly filename = input<string>('laudo-vistoria.pdf');
  readonly title = input<string>('Laudo de Vistoria');
  readonly closed = output<void>();

  @ViewChild('scrollContainer')
  private scrollContainerRef?: ElementRef<HTMLDivElement>;

  protected readonly maxZoomIndex = ZOOM_STEPS.length - 1;
  protected readonly loading = signal(true);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly totalPages = signal(0);
  protected readonly currentPage = signal(1);
  protected readonly zoomIndex = signal(1); // 100%
  protected readonly sharing = signal(false);
  protected readonly renderedPages = signal<Set<number>>(new Set());
  protected readonly viewportWidth = signal(
    typeof window !== 'undefined' ? window.innerWidth : 390
  );

  protected readonly pageNumbers = computed(() =>
    Array.from({ length: this.totalPages() }, (_, idx) => idx + 1)
  );

  protected readonly zoomFactor = computed(() => ZOOM_STEPS[this.zoomIndex()] ?? 1);
  protected readonly zoomPercentLabel = computed(
    () => `${Math.round(this.zoomFactor() * 100)}%`
  );

  protected readonly basePageWidth = computed(() => {
    const usable = Math.max(280, Math.min(this.viewportWidth() - 28, 720));
    return Math.round(usable);
  });

  protected readonly pageContainerWidth = computed(() =>
    Math.round(this.basePageWidth() * this.zoomFactor())
  );

  protected readonly pageContainerMinHeight = computed(() =>
    Math.round(this.pageContainerWidth() * (297 / 210))
  );

  protected readonly canShareFile = computed(() => {
    if (typeof navigator === 'undefined' || typeof File === 'undefined') {
      return false;
    }
    if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') {
      return false;
    }
    try {
      const probe = new File([this.pdfBlob()], this.filename(), { type: 'application/pdf' });
      return navigator.canShare({ files: [probe] });
    } catch {
      return false;
    }
  });

  private pdfDocument: PDFDocumentProxy | null = null;
  private observer: IntersectionObserver | null = null;
  private readonly activeRenderTasks = new Map<number, RenderTask>();
  private readonly visiblePages = new Set<number>();
  private destroyed = false;
  private previousBodyOverflow = '';

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    this.close();
  }

  @HostListener('window:resize')
  onWindowResize(): void {
    this.viewportWidth.set(window.innerWidth);
  }

  ngOnInit(): void {
    if (typeof document !== 'undefined') {
      this.previousBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    void this.loadDocument();
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.cleanupResources();
    if (typeof document !== 'undefined') {
      document.body.style.overflow = this.previousBodyOverflow;
    }
  }

  protected close(): void {
    this.closed.emit();
  }

  protected zoomIn(): void {
    if (this.zoomIndex() < this.maxZoomIndex) {
      this.zoomIndex.update(i => i + 1);
      this.rerenderVisiblePages();
    }
  }

  protected zoomOut(): void {
    if (this.zoomIndex() > 0) {
      this.zoomIndex.update(i => i - 1);
      this.rerenderVisiblePages();
    }
  }

  protected resetZoom(): void {
    if (this.zoomIndex() !== 1) {
      this.zoomIndex.set(1);
      this.rerenderVisiblePages();
    }
  }

  protected downloadCurrentBlob(): void {
    this.pdfGenerator.triggerBlobDownload(this.pdfBlob(), this.filename());
    this.notificationStore.success('Download do PDF iniciado.');
  }

  protected async sharePdf(): Promise<void> {
    if (!this.canShareFile() || this.sharing()) return;

    this.sharing.set(true);
    try {
      const file = new File([this.pdfBlob()], this.filename(), { type: 'application/pdf' });
      await navigator.share({
        title: this.title(),
        text: 'Laudo de Vistoria Imobiliária — Sensatez Imóveis',
        files: [file]
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      this.notificationStore.error('Não foi possível abrir o compartilhamento neste dispositivo.');
    } finally {
      this.sharing.set(false);
    }
  }

  private async loadDocument(): Promise<void> {
    this.loading.set(true);
    this.errorMessage.set(null);

    try {
      const pdfjs = await import('pdfjs-dist');
      pdfjs.GlobalWorkerOptions.workerSrc = PDF_WORKER_URL;

      const buffer = await this.pdfBlob().arrayBuffer();
      if (this.destroyed) return;

      const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buffer) });
      const doc = await loadingTask.promise;

      if (this.destroyed) {
        await doc.destroy();
        return;
      }

      this.pdfDocument = doc;
      this.totalPages.set(doc.numPages);
      this.currentPage.set(1);
      this.loading.set(false);

      // Aguarda Angular renderizar os containers de página antes de anexar o IntersectionObserver
      window.setTimeout(() => {
        if (!this.destroyed) {
          this.setupIntersectionObserver();
        }
      }, 0);
    } catch {
      if (!this.destroyed) {
        this.loading.set(false);
        this.errorMessage.set(
          'O navegador não conseguiu renderizar a prévia em canvas. Você ainda pode baixar o arquivo diretamente.'
        );
      }
    }
  }

  private setupIntersectionObserver(): void {
    this.observer?.disconnect();
    const root = this.scrollContainerRef?.nativeElement;
    if (!root) return;

    this.observer = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          const pageAttr = entry.target.getAttribute('data-pdf-page');
          const pageNumber = pageAttr ? Number(pageAttr) : NaN;
          if (!Number.isFinite(pageNumber)) continue;

          if (entry.isIntersecting) {
            this.visiblePages.add(pageNumber);
            if (!this.renderedPages().has(pageNumber)) {
              void this.renderPage(pageNumber);
            }
          } else {
            this.visiblePages.delete(pageNumber);
          }
        }

        if (this.visiblePages.size > 0) {
          const topVisible = Math.min(...this.visiblePages);
          this.currentPage.set(topVisible);
        }
      },
      {
        root,
        rootMargin: '450px 0px',
        threshold: 0.05
      }
    );

    const pageNodes = root.querySelectorAll<HTMLElement>('[data-pdf-page]');
    pageNodes.forEach(node => this.observer?.observe(node));

    // Garante renderização imediata da página 1
    if (this.totalPages() > 0) {
      void this.renderPage(1);
    }
  }

  private rerenderVisiblePages(): void {
    this.cancelAllRenderTasks();
    this.renderedPages.set(new Set());

    window.setTimeout(() => {
      if (this.destroyed) return;
      const targets =
        this.visiblePages.size > 0
          ? Array.from(this.visiblePages).sort((a, b) => a - b)
          : [this.currentPage()];
      for (const pageNumber of targets) {
        void this.renderPage(pageNumber);
      }
    }, 0);
  }

  private async renderPage(pageNumber: number): Promise<void> {
    if (this.destroyed || !this.pdfDocument) return;

    const root = this.scrollContainerRef?.nativeElement;
    if (!root) return;

    const canvas = root.querySelector<HTMLCanvasElement>(`[data-pdf-canvas="${pageNumber}"]`);
    if (!canvas) return;

    const existingTask = this.activeRenderTasks.get(pageNumber);
    if (existingTask) {
      existingTask.cancel();
      this.activeRenderTasks.delete(pageNumber);
    }

    try {
      const page = await this.pdfDocument.getPage(pageNumber);
      if (this.destroyed) return;

      const unscaledViewport = page.getViewport({ scale: 1 });
      const targetCssWidth = this.pageContainerWidth();
      const cssScale = targetCssWidth / unscaledViewport.width;
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);

      const viewport = page.getViewport({ scale: cssScale * dpr });
      const context = canvas.getContext('2d', { alpha: false });
      if (!context) return;

      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      canvas.style.width = `${targetCssWidth}px`;
      canvas.style.height = `${Math.round(unscaledViewport.height * cssScale)}px`;

      const renderTask = page.render({
        canvasContext: context,
        viewport
      });
      this.activeRenderTasks.set(pageNumber, renderTask);

      await renderTask.promise;

      if (!this.destroyed) {
        this.activeRenderTasks.delete(pageNumber);
        this.renderedPages.update(prev => {
          const next = new Set(prev);
          next.add(pageNumber);
          return next;
        });
      }
    } catch (err) {
      this.activeRenderTasks.delete(pageNumber);
      if (err instanceof Error && err.name === 'RenderingCancelledException') {
        return;
      }
    }
  }

  private cancelAllRenderTasks(): void {
    for (const task of this.activeRenderTasks.values()) {
      try {
        task.cancel();
      } catch {
        // Ignora tarefas já finalizadas
      }
    }
    this.activeRenderTasks.clear();
  }

  private cleanupResources(): void {
    this.cancelAllRenderTasks();
    this.observer?.disconnect();
    this.observer = null;
    this.visiblePages.clear();

    const root = this.scrollContainerRef?.nativeElement;
    if (root) {
      const canvases = root.querySelectorAll<HTMLCanvasElement>('canvas');
      canvases.forEach(canvas => {
        canvas.width = 0;
        canvas.height = 0;
      });
    }

    if (this.pdfDocument) {
      const doc = this.pdfDocument;
      this.pdfDocument = null;
      void doc.destroy();
    }
  }
}
