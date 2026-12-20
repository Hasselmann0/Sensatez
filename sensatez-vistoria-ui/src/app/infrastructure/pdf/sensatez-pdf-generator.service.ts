import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';
import type {
  Content,
  ContentCanvas,
  ContentTable,
  CustomTableLayout,
  TableCell,
  TDocumentDefinitions,
  TFontDictionary
} from 'pdfmake/interfaces';
import type { TCreatedPdf } from 'pdfmake/build/pdfmake';
import {
  INSPECTION_ITEM_CONDITION_META,
  InspectionDetailResponse,
  InspectionItemCondition,
  InspectionOccurrenceResponse,
  InspectionPhotoResponse,
  InspectionRoomResponse,
  InspectionType
} from '../../domain/models/inspection.model';
import {
  BORDER,
  CELL_SHADE,
  COMPANY_ADMIN_LABEL,
  COMPANY_CITY_UF,
  COMPANY_FOOTER,
  COMPANY_NAME,
  COMPANY_SUBTITLE,
  DECLARATION_PARAGRAPHS,
  DOCUMENT_SUBTITLE,
  DOCUMENT_TAGLINE,
  DOCUMENT_TITLE,
  EVALUATION_CRITERIA,
  GOLD,
  MUTED,
  OBJECTIVE_PARAGRAPHS,
  PROPERTY_TYPE_LABELS,
  PT_BR_MONTHS,
  TEXT
} from './sensatez-pdf-constants';

export type InspectionDetail = InspectionDetailResponse;

type VfsMap = Record<string, string>;
type PrimaryPdfFont = 'Arimo' | 'Roboto';

interface PdfMakeApi {
  createPdf: (
    documentDefinitions: TDocumentDefinitions,
    tableLayouts?: Record<string, CustomTableLayout>,
    fonts?: TFontDictionary,
    vfs?: VfsMap
  ) => TCreatedPdf;
  addVirtualFileSystem?: (vfs: VfsMap) => void;
  addFonts?: (fonts: TFontDictionary) => void;
  vfs?: VfsMap;
  fonts?: TFontDictionary;
}

interface PdfMakeRuntime {
  pdfMake: PdfMakeApi;
  vfs: VfsMap;
  fonts: TFontDictionary;
  primaryFont: PrimaryPdfFont;
}

const ARIMO_FONT_FILES = {
  normal: 'Arimo-Regular.ttf',
  bold: 'Arimo-Bold.ttf',
  italics: 'Arimo-Italic.ttf',
  bolditalics: 'Arimo-BoldItalic.ttf'
} as const;

const ROBOTO_FONT_FILES = {
  normal: 'Roboto-Regular.ttf',
  bold: 'Roboto-Medium.ttf',
  italics: 'Roboto-Italic.ttf',
  bolditalics: 'Roboto-MediumItalic.ttf'
} as const;

const IMAGE_FETCH_CONCURRENCY = 4;
const IMAGE_FETCH_TIMEOUT_MS = 15_000;
const MAX_IMAGE_BLOB_BYTES = 5 * 1024 * 1024;
const CONVERTIBLE_IMAGE_MIMES = new Set(['image/webp', 'image/gif', 'image/bmp', 'image/avif']);
const MIN_OCCURRENCE_ROWS = 6;
const CONTENT_WIDTH_PT = 523;
const PHOTO_FIT: [number, number] = [242, 175];

const STANDARD_TABLE_LAYOUT: CustomTableLayout = {
  hLineWidth: () => 0.6,
  vLineWidth: () => 0.6,
  hLineColor: () => BORDER,
  vLineColor: () => BORDER,
  paddingLeft: () => 6,
  paddingRight: () => 6,
  paddingTop: () => 4,
  paddingBottom: () => 4
};

const PHOTO_PAIR_TABLE_LAYOUT: CustomTableLayout = {
  hLineWidth: () => 0.6,
  vLineWidth: () => 0.6,
  hLineColor: () => BORDER,
  vLineColor: () => BORDER,
  paddingLeft: () => 5,
  paddingRight: () => 5,
  paddingTop: () => 5,
  paddingBottom: () => 5
};

const RULED_LINES_LAYOUT: CustomTableLayout = {
  hLineWidth: (i, node) => (i === 0 ? 0 : i <= node.table.body.length ? 0.6 : 0),
  vLineWidth: () => 0,
  hLineColor: () => '#999999',
  paddingLeft: () => 0,
  paddingRight: () => 0,
  paddingTop: () => 14,
  paddingBottom: () => 4
};

const SIGNATURES_LAYOUT: CustomTableLayout = {
  hLineWidth: () => 0.5,
  vLineWidth: () => 0.5,
  hLineColor: () => '#CCCCCC',
  vLineColor: () => '#CCCCCC',
  paddingLeft: () => 8,
  paddingRight: () => 8,
  paddingTop: () => 6,
  paddingBottom: () => 6
};

@Injectable({ providedIn: 'root' })
export class SensatezPdfGeneratorService {
  private pdfMakeRuntimePromise: Promise<PdfMakeRuntime> | null = null;

  async generateBlob(inspection: InspectionDetail): Promise<Blob> {
    const runtime = await this.loadPdfMakeRuntime();
    const photoDataUrls = await this.prefetchInspectionPhotos(inspection);
    const docDefinition = this.buildDocumentDefinition(
      inspection,
      photoDataUrls,
      runtime.primaryFont
    );

    return new Promise<Blob>((resolve, reject) => {
      try {
        const pdfDoc = runtime.pdfMake.createPdf(
          docDefinition,
          undefined,
          runtime.fonts,
          runtime.vfs
        );
        pdfDoc.getBlob(blob => resolve(blob));
      } catch (error) {
        reject(error);
      }
    });
  }

  getSuggestedFilename(inspection: InspectionDetail, filename?: string): string {
    return this.buildSafeFilename(inspection, filename);
  }

  triggerBlobDownload(blob: Blob, filename: string): void {
    const safeName = filename.trim() || 'laudo-vistoria.pdf';
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = safeName;
    anchor.rel = 'noopener noreferrer';
    anchor.style.display = 'none';

    document.body.appendChild(anchor);
    try {
      anchor.click();
    } finally {
      document.body.removeChild(anchor);
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 10_000);
    }
  }

  async downloadPdf(inspection: InspectionDetail, filename?: string): Promise<Blob> {
    const blob = await this.generateBlob(inspection);
    const resolvedFilename = this.buildSafeFilename(inspection, filename);
    this.triggerBlobDownload(blob, resolvedFilename);
    return blob;
  }

  // ============================================================================
  // Lazy Loading do pdfmake + vfs_fonts (compatível com pdfmake@0.2.18 ESM/Angular 18)
  // ============================================================================

  private loadPdfMakeRuntime(): Promise<PdfMakeRuntime> {
    if (!this.pdfMakeRuntimePromise) {
      this.pdfMakeRuntimePromise = this.resolvePdfMakeRuntime().catch(error => {
        this.pdfMakeRuntimePromise = null;
        throw error;
      });
    }
    return this.pdfMakeRuntimePromise;
  }

  private async resolvePdfMakeRuntime(): Promise<PdfMakeRuntime> {
    const [pdfMakeModuleRaw, vfsModuleRaw, arimoVfs] = await Promise.all([
      import('pdfmake/build/pdfmake'),
      import('pdfmake/build/vfs_fonts'),
      this.loadArimoFontVfs()
    ]);

    const pdfMakeRecord = pdfMakeModuleRaw as unknown as Record<string, unknown>;
    const pdfMakeCandidate = (pdfMakeRecord['default'] ?? pdfMakeModuleRaw) as PdfMakeApi;

    if (!pdfMakeCandidate || typeof pdfMakeCandidate.createPdf !== 'function') {
      throw new Error('Não foi possível inicializar o motor pdfmake.');
    }

    const baseVfs = this.extractVfsMap(vfsModuleRaw);
    if (!baseVfs) {
      throw new Error('Não foi possível carregar as fontes embutidas (vfs_fonts) do pdfmake.');
    }

    const vfs: VfsMap = arimoVfs ? { ...baseVfs, ...arimoVfs } : { ...baseVfs };
    const primaryFont: PrimaryPdfFont = arimoVfs ? 'Arimo' : 'Roboto';
    const fonts: TFontDictionary = {
      Arimo: { ...ARIMO_FONT_FILES },
      Roboto: { ...ROBOTO_FONT_FILES }
    };

    if (typeof pdfMakeCandidate.addVirtualFileSystem === 'function') {
      pdfMakeCandidate.addVirtualFileSystem(vfs);
    } else {
      try {
        pdfMakeCandidate.vfs = vfs;
      } catch {
        // Namespace ESM congelado — o VFS ainda é passado diretamente no 4º argumento de createPdf.
      }
    }

    if (typeof pdfMakeCandidate.addFonts === 'function') {
      pdfMakeCandidate.addFonts(fonts);
    } else {
      try {
        pdfMakeCandidate.fonts = fonts;
      } catch {
        // Namespace ESM congelado — o dicionário de fontes ainda é passado no 3º argumento de createPdf.
      }
    }

    return { pdfMake: pdfMakeCandidate, vfs, fonts, primaryFont };
  }

  private async loadArimoFontVfs(): Promise<VfsMap | null> {
    try {
      const fontFileNames = Object.values(ARIMO_FONT_FILES);
      const entries = await Promise.all(
        fontFileNames.map(async fileName => {
          const response = await fetch(`/fonts/${fileName}`, {
            method: 'GET',
            credentials: 'same-origin'
          });
          if (!response.ok) {
            throw new Error(`Falha ao carregar fonte ${fileName}`);
          }
          const buffer = await response.arrayBuffer();
          if (buffer.byteLength === 0) {
            throw new Error(`Fonte ${fileName} vazia`);
          }
          return [fileName, this.arrayBufferToBase64(buffer)] as const;
        })
      );

      return Object.fromEntries(entries);
    } catch {
      return null;
    }
  }

  private arrayBufferToBase64(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer);
    const chunkSize = 8192;
    const chunks: string[] = [];

    for (let i = 0; i < bytes.length; i += chunkSize) {
      const slice = bytes.subarray(i, i + chunkSize);
      chunks.push(String.fromCharCode(...slice));
    }

    return btoa(chunks.join(''));
  }

  private extractVfsMap(vfsModuleRaw: unknown): VfsMap | null {
    const mod = vfsModuleRaw as Record<string, unknown> | null | undefined;
    if (!mod || typeof mod !== 'object') {
      return null;
    }

    const defaultExport = mod['default'] as Record<string, unknown> | undefined;
    const modPdfMake = mod['pdfMake'] as Record<string, unknown> | undefined;
    const defaultPdfMake = defaultExport?.['pdfMake'] as Record<string, unknown> | undefined;

    const candidates: unknown[] = [
      modPdfMake?.['vfs'],
      mod['vfs'],
      defaultPdfMake?.['vfs'],
      defaultExport?.['vfs'],
      defaultExport,
      mod
    ];

    for (const candidate of candidates) {
      if (this.isVfsFontMap(candidate)) {
        return candidate;
      }
    }

    return null;
  }

  private isVfsFontMap(value: unknown): value is VfsMap {
    if (!value || typeof value !== 'object') {
      return false;
    }
    const record = value as Record<string, unknown>;
    return typeof record['Roboto-Regular.ttf'] === 'string';
  }

  // ============================================================================
  // Download seguro e controlado de fotos do R2 (concorrência = 4)
  // ============================================================================

  private async prefetchInspectionPhotos(
    inspection: InspectionDetail
  ): Promise<Map<string, string | null>> {
    const allPhotos: InspectionPhotoResponse[] = [
      ...(inspection.rooms ?? []).flatMap(room => room.photos ?? []),
      ...(inspection.complementaryPhotos ?? [])
    ];

    const resultMap = new Map<string, string | null>();
    if (allPhotos.length === 0) {
      return resultMap;
    }

    for (let i = 0; i < allPhotos.length; i += IMAGE_FETCH_CONCURRENCY) {
      const batch = allPhotos.slice(i, i + IMAGE_FETCH_CONCURRENCY);
      const settled = await Promise.all(
        batch.map(async photo => {
          const dataUrl = await this.fetchPhotoAsSupportedDataUrl(photo.readUrl);
          return { id: this.safeText(photo.id), dataUrl };
        })
      );

      for (const entry of settled) {
        resultMap.set(entry.id, entry.dataUrl);
      }
    }

    return resultMap;
  }

  private async fetchPhotoAsSupportedDataUrl(readUrl: string | null | undefined): Promise<string | null> {
    if (typeof readUrl !== 'string' || readUrl.trim().length === 0) {
      return null;
    }

    const trimmedUrl = readUrl.trim();
    if (trimmedUrl.startsWith('data:image/jpeg;') || trimmedUrl.startsWith('data:image/png;')) {
      return trimmedUrl;
    }

    if (!this.isAllowedImageUrl(trimmedUrl)) {
      return null;
    }

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), IMAGE_FETCH_TIMEOUT_MS);

    try {
      const response = await fetch(trimmedUrl, {
        method: 'GET',
        mode: 'cors',
        credentials: 'omit',
        cache: 'no-store',
        signal: controller.signal
      });

      if (!response.ok) {
        return null;
      }

      const blob = await response.blob();
      if (blob.size === 0 || blob.size > MAX_IMAGE_BLOB_BYTES) {
        return null;
      }

      const rawMime = blob.type || response.headers.get('content-type') || '';
      const normalizedMime = rawMime.split(';', 2)[0].trim().toLowerCase();
      if (normalizedMime === 'image/jpeg' || normalizedMime === 'image/jpg' || normalizedMime === 'image/png') {
        return await this.blobToDataUrl(blob);
      }

      // pdfmake suporta nativamente JPEG e PNG; converte apenas formatos raster permitidos (exclui SVG).
      if (
        CONVERTIBLE_IMAGE_MIMES.has(normalizedMime) ||
        normalizedMime === '' ||
        normalizedMime === 'application/octet-stream'
      ) {
        return await this.convertImageBlobToJpegDataUrl(blob);
      }

      return null;
    } catch {
      return null;
    } finally {
      window.clearTimeout(timeoutId);
    }
  }

  private isAllowedImageUrl(url: string): boolean {
    try {
      const parsed = new URL(url, window.location.origin);
      if (environment.production) {
        return parsed.protocol === 'https:' || parsed.protocol === 'blob:';
      }
      return (
        parsed.protocol === 'https:' ||
        parsed.protocol === 'http:' ||
        parsed.protocol === 'blob:'
      );
    } catch {
      return false;
    }
  }

  private blobToDataUrl(blob: Blob): Promise<string | null> {
    return new Promise(resolve => {
      const reader = new FileReader();
      reader.onload = () => {
        resolve(typeof reader.result === 'string' ? reader.result : null);
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  }

  private async convertImageBlobToJpegDataUrl(blob: Blob): Promise<string | null> {
    const objectUrl = URL.createObjectURL(blob);
    const canvas = document.createElement('canvas');

    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const element = new Image();
        element.onload = () => resolve(element);
        element.onerror = () => reject(new Error('Falha ao decodificar imagem'));
        element.src = objectUrl;
      });

      const width = img.naturalWidth || img.width;
      const height = img.naturalHeight || img.height;
      if (width <= 0 || height <= 0) {
        return null;
      }

      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        return null;
      }

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);

      return canvas.toDataURL('image/jpeg', 0.85);
    } catch {
      return null;
    } finally {
      URL.revokeObjectURL(objectUrl);
      canvas.width = 0;
      canvas.height = 0;
    }
  }

  // ============================================================================
  // Construção do TDocumentDefinitions (9 Seções Oficiais da Sensatez Imóveis)
  // ============================================================================

  private buildDocumentDefinition(
    inspection: InspectionDetail,
    photoDataUrls: Map<string, string | null>,
    primaryFont: PrimaryPdfFont
  ): TDocumentDefinitions {
    const propCode = this.safeText(inspection.propertySnapshot?.code);
    const titleSuffix = propCode ? ` - ${propCode}` : '';

    return {
      pageSize: 'A4',
      pageMargins: [36, 66, 36, 50],
      info: {
        title: `${DOCUMENT_TITLE}${titleSuffix}`,
        author: COMPANY_NAME,
        subject: DOCUMENT_TAGLINE,
        creator: COMPANY_NAME
      },
      defaultStyle: {
        font: primaryFont,
        fontSize: 11,
        color: TEXT,
        lineHeight: 1.25
      },
      header: () => this.buildHeader(),
      footer: (currentPage: number, pageCount: number) =>
        this.buildFooter(currentPage, pageCount),
      content: [
        ...this.buildDocumentTitleBlock(),
        ...this.buildSection1(inspection),
        ...this.buildSection2(inspection),
        ...this.buildSection3(),
        ...this.buildSection4(),
        ...this.buildSection5(inspection, photoDataUrls),
        ...this.buildSection6(inspection),
        ...this.buildSection7(inspection, photoDataUrls),
        ...this.buildSection8(inspection),
        ...this.buildSection9(inspection)
      ]
    };
  }

  private buildHeader(): Content {
    return {
      margin: [36, 14, 36, 0],
      stack: [
        {
          text: COMPANY_NAME,
          color: GOLD,
          bold: true,
          fontSize: 15,
          alignment: 'center',
          characterSpacing: 1
        },
        {
          text: COMPANY_SUBTITLE,
          color: MUTED,
          fontSize: 9,
          alignment: 'center',
          margin: [0, 2, 0, 5]
        },
        this.buildHorizontalRule(GOLD, 0.9)
      ]
    };
  }

  private buildFooter(currentPage: number, pageCount: number): Content {
    return {
      margin: [36, 6, 36, 0],
      stack: [
        this.buildHorizontalRule('#CCCCCC', 0.6),
        {
          margin: [0, 5, 0, 0],
          columns: [
            { width: 68, text: '' },
            {
              width: '*',
              text: COMPANY_FOOTER,
              fontSize: 8.5,
              color: MUTED,
              alignment: 'center'
            },
            {
              width: 68,
              text: `Página ${currentPage} de ${pageCount}`,
              fontSize: 8.5,
              color: MUTED,
              alignment: 'right'
            }
          ]
        }
      ]
    };
  }

  private buildDocumentTitleBlock(): Content[] {
    return [
      {
        text: DOCUMENT_TITLE,
        fontSize: 14.5,
        bold: true,
        color: TEXT,
        alignment: 'center',
        margin: [0, 2, 0, 2]
      },
      {
        text: DOCUMENT_SUBTITLE,
        fontSize: 10.5,
        italics: true,
        color: MUTED,
        alignment: 'center',
        margin: [0, 0, 0, 2]
      },
      {
        text: DOCUMENT_TAGLINE,
        fontSize: 11,
        bold: true,
        color: GOLD,
        alignment: 'center',
        margin: [0, 0, 0, 12]
      }
    ];
  }

  // ----------------------------------------------------------------------------
  // Seção 1 — Identificação da Vistoria
  // ----------------------------------------------------------------------------

  private buildSection1(inspection: InspectionDetail): Content[] {
    const dateFormatted = this.formatDateBr(inspection.inspectionDate) || '—';
    const timeText = this.safeText(inspection.inspectionTime);
    const dateAndTime = timeText ? `${dateFormatted} às ${timeText}` : dateFormatted;

    const typeInline: Content = {
      text: [
        ...this.buildCheckboxInline(inspection.type === InspectionType.Entry, 'Entrada'),
        { text: '     ' },
        ...this.buildCheckboxInline(inspection.type === InspectionType.Exit, 'Saída'),
        { text: '     ' },
        ...this.buildCheckboxInline(
          inspection.type === InspectionType.ComplementaryCheck,
          'Conferência complementar'
        )
      ]
    };

    const table: ContentTable = {
      margin: [0, 4, 0, 12],
      table: {
        widths: [175, '*'],
        dontBreakRows: true,
        body: [
          [this.buildLabelCell('Tipo de vistoria'), typeInline],
          [this.buildLabelCell('Data e horário'), this.safeText(dateAndTime, '—')],
          [this.buildLabelCell('Vistoriador(a)'), this.safeText(inspection.inspectorName, '—')],
          [
            this.buildLabelCell('Responsável pelo acompanhamento'),
            this.safeText(inspection.accompaniedBy, '—')
          ],
          [
            this.buildLabelCell('Contrato / referência'),
            this.safeText(inspection.contractReference, '—')
          ]
        ]
      },
      layout: STANDARD_TABLE_LAYOUT
    };

    return [this.buildSectionHeading('1. IDENTIFICAÇÃO DA VISTORIA'), table];
  }

  // ----------------------------------------------------------------------------
  // Seção 2 — Identificação das Partes e do Imóvel
  // ----------------------------------------------------------------------------

  private buildSection2(inspection: InspectionDetail): Content[] {
    const snap = inspection.propertySnapshot;

    const ownerName = this.safeText(snap?.ownerName, '—');
    const ownerDoc = this.safeText(snap?.ownerDocument);
    const ownerLine = ownerDoc ? `${ownerName}   |   CPF/CNPJ: ${ownerDoc}` : ownerName;

    const tenantName = this.safeText(snap?.tenantName, '—');
    const tenantDoc = this.safeText(snap?.tenantDocument);
    const tenantLine = tenantDoc ? `${tenantName}   |   CPF/CNPJ: ${tenantDoc}` : tenantName;

    const street = this.safeText(snap?.street, '—');
    const number = this.safeText(snap?.number, 'S/N');
    const complement = this.safeText(snap?.complement);
    const neighborhood = this.safeText(snap?.neighborhood, '—');
    const zipCode = this.safeText(snap?.zipCode, '—');
    const city = this.safeText(snap?.city, '—');
    const state = this.safeText(snap?.state, '—');
    const propertyCode = this.safeText(snap?.code);

    const addressLine1 = `${street}, nº ${number}${complement ? ` – ${complement}` : ''}`;
    const addressLine2 = `Bairro: ${neighborhood}   |   CEP: ${zipCode}`;
    const addressLine3 = `Cidade/UF: ${city}/${state}${propertyCode ? `   |   Cód.: ${propertyCode}` : ''}`;

    const propertyType = this.translatePropertyType(snap?.propertyType);
    const areaFormatted =
      typeof inspection.approximateAreaSqm === 'number' &&
      Number.isFinite(inspection.approximateAreaSqm)
        ? `${inspection.approximateAreaSqm.toLocaleString('pt-BR', {
            minimumFractionDigits: 0,
            maximumFractionDigits: 2
          })} m²`
        : '—';
    const keysText = this.safeText(inspection.keysAndControlsCount, '—');

    const characteristicsCell: Content = {
      stack: [
        {
          text: [
            { text: 'Tipo: ', bold: true },
            { text: `${propertyType}   |   ` },
            { text: 'Área aproximada: ', bold: true },
            { text: areaFormatted }
          ],
          margin: [0, 0, 0, 2]
        },
        {
          text: [
            { text: 'Mobiliado: ', bold: true },
            ...this.buildCheckboxInline(Boolean(inspection.isFurnished), 'Sim'),
            { text: '   ' },
            ...this.buildCheckboxInline(!inspection.isFurnished, 'Não'),
            { text: '   |   ' },
            { text: 'Nº de chaves / controles: ', bold: true },
            { text: keysText }
          ]
        }
      ]
    };

    const leaseStart = this.formatDateBr(snap?.leaseStartDate) || '—';
    const leaseEnd = this.formatDateBr(snap?.leaseEndDate) || '—';
    const leasePeriodCell: Content = {
      text: [
        { text: 'Início: ', bold: true },
        { text: `${leaseStart}     |     ` },
        { text: 'Término: ', bold: true },
        { text: leaseEnd }
      ]
    };

    const table: ContentTable = {
      margin: [0, 4, 0, 12],
      table: {
        widths: [175, '*'],
        dontBreakRows: true,
        body: [
          [this.buildLabelCell('Locador(a) / CPF ou CNPJ'), ownerLine],
          [this.buildLabelCell('Locatário(a) / CPF'), tenantLine],
          [this.buildLabelCell('Administradora'), COMPANY_ADMIN_LABEL],
          [
            this.buildLabelCell('Endereço completo do imóvel'),
            {
              stack: [
                { text: addressLine1, margin: [0, 0, 0, 2] },
                { text: addressLine2, margin: [0, 0, 0, 2] },
                { text: addressLine3 }
              ]
            }
          ],
          [this.buildLabelCell('Características do imóvel'), characteristicsCell],
          [this.buildLabelCell('Início / término da locação'), leasePeriodCell]
        ]
      },
      layout: STANDARD_TABLE_LAYOUT
    };

    return [this.buildSectionHeading('2. IDENTIFICAÇÃO DAS PARTES E DO IMÓVEL'), table];
  }

  // ----------------------------------------------------------------------------
  // Seção 3 — Objetivo e Orientações
  // ----------------------------------------------------------------------------

  private buildSection3(): Content[] {
    const paragraphs: Content[] = OBJECTIVE_PARAGRAPHS.map((paragraph, idx) => ({
      text: paragraph,
      alignment: 'justify',
      fontSize: 11,
      lineHeight: 1.3,
      margin: [0, idx === 0 ? 4 : 3, 0, idx === OBJECTIVE_PARAGRAPHS.length - 1 ? 12 : 2]
    }));

    return [this.buildSectionHeading('3. OBJETIVO E ORIENTAÇÕES'), ...paragraphs];
  }

  // ----------------------------------------------------------------------------
  // Seção 4 — Critérios de Avaliação
  // ----------------------------------------------------------------------------

  private buildSection4(): Content[] {
    const body: TableCell[][] = EVALUATION_CRITERIA.map(criterion => [
      this.buildLabelCell(criterion.label),
      { text: criterion.description, fontSize: 11, alignment: 'justify' }
    ]);

    const table: ContentTable = {
      margin: [0, 4, 0, 14],
      table: {
        widths: [125, '*'],
        dontBreakRows: true,
        body
      },
      layout: STANDARD_TABLE_LAYOUT
    };

    return [this.buildSectionHeading('4. CRITÉRIOS DE AVALIAÇÃO'), table];
  }

  // ----------------------------------------------------------------------------
  // Seção 5 — Checklist Descritivo por Ambiente + Grade de Fotos (2 por linha)
  // ----------------------------------------------------------------------------

  private buildSection5(
    inspection: InspectionDetail,
    photoDataUrls: Map<string, string | null>
  ): Content[] {
    const content: Content[] = [
      this.buildSectionHeading('5. CHECKLIST DESCRITIVO POR AMBIENTE')
    ];

    const sortedRooms = [...(inspection.rooms ?? [])].sort((a, b) => a.sortOrder - b.sortOrder);

    if (sortedRooms.length === 0) {
      content.push({
        text: 'Nenhum ambiente registrado nesta vistoria.',
        italics: true,
        color: MUTED,
        margin: [0, 4, 0, 12]
      });
      return content;
    }

    sortedRooms.forEach((room, roomIndex) => {
      content.push(...this.buildRoomBlock(room, roomIndex, photoDataUrls));
    });

    return content;
  }

  private buildRoomBlock(
    room: InspectionRoomResponse,
    roomIndex: number,
    photoDataUrls: Map<string, string | null>
  ): Content[] {
    const cleanRoomName = this.stripLeadingSectionNumber(this.safeText(room.name, 'Ambiente'));
    const roomTitle = `5.${roomIndex + 1} ${cleanRoomName}`;
    const blocks: Content[] = [
      {
        text: roomTitle,
        color: GOLD,
        bold: true,
        fontSize: 12,
        margin: [0, roomIndex === 0 ? 6 : 10, 0, 4]
      }
    ];

    const sortedItems = [...(room.checklistItems ?? [])].sort(
      (a, b) => a.sortOrder - b.sortOrder
    );

    if (sortedItems.length > 0) {
      const itemRows: TableCell[][] = sortedItems.map(item => {
        const category = this.safeText(item.category, 'Item');
        const conditionLabel = this.getConditionLabel(item.condition);
        const observations = this.safeText(item.observations, 'Sem observações.');

        return [
          {
            stack: [
              {
                text: [
                  { text: `${category}: `, bold: true, color: TEXT },
                  { text: conditionLabel, bold: true, color: GOLD }
                ],
                margin: [0, 0, 0, 2]
              },
              {
                text: [
                  { text: 'Observações: ', bold: true, color: MUTED, fontSize: 11 },
                  { text: observations, color: TEXT, fontSize: 11 }
                ]
              }
            ]
          }
        ];
      });

      blocks.push({
        margin: [0, 0, 0, 6],
        table: {
          widths: ['*'],
          dontBreakRows: true,
          body: itemRows
        },
        layout: STANDARD_TABLE_LAYOUT
      });
    } else {
      blocks.push({
        text: 'Nenhum item de checklist registrado neste ambiente.',
        italics: true,
        color: MUTED,
        fontSize: 11,
        margin: [0, 0, 0, 6]
      });
    }

    const sortedPhotos = [...(room.photos ?? [])].sort((a, b) => a.sortOrder - b.sortOrder);
    if (sortedPhotos.length > 0) {
      blocks.push(...this.buildPhotoPairs(sortedPhotos, photoDataUrls));
    }

    return blocks;
  }

  private buildPhotoPairs(
    photos: InspectionPhotoResponse[],
    photoDataUrls: Map<string, string | null>
  ): Content[] {
    const blocks: Content[] = [];

    for (let i = 0; i < photos.length; i += 2) {
      const leftPhoto = photos[i];
      const rightPhoto = photos[i + 1];

      const leftNumber = String(i + 1).padStart(2, '0');
      const leftDataUrl = photoDataUrls.get(this.safeText(leftPhoto.id)) ?? null;
      const leftImageCell = this.buildPhotoImageCell(leftDataUrl);
      const leftCaptionCell = this.buildPhotoCaptionCell(
        leftNumber,
        this.safeText(leftPhoto.localDetail, 'Sem descrição')
      );

      let rightImageCell: TableCell;
      let rightCaptionCell: TableCell;

      if (rightPhoto) {
        const rightNumber = String(i + 2).padStart(2, '0');
        const rightDataUrl = photoDataUrls.get(this.safeText(rightPhoto.id)) ?? null;
        rightImageCell = this.buildPhotoImageCell(rightDataUrl);
        rightCaptionCell = this.buildPhotoCaptionCell(
          rightNumber,
          this.safeText(rightPhoto.localDetail, 'Sem descrição')
        );
      } else {
        rightImageCell = { text: '', border: [false, false, false, false] };
        rightCaptionCell = { text: '', border: [false, false, false, false] };
      }

      blocks.push({
        unbreakable: true,
        margin: [0, 3, 0, 6],
        table: {
          widths: ['*', '*'],
          body: [
            [leftImageCell, rightImageCell],
            [leftCaptionCell, rightCaptionCell]
          ]
        },
        layout: PHOTO_PAIR_TABLE_LAYOUT
      });
    }

    return blocks;
  }

  private buildPhotoImageCell(dataUrl: string | null): TableCell {
    if (dataUrl) {
      return {
        image: dataUrl,
        fit: PHOTO_FIT,
        alignment: 'center'
      };
    }

    return {
      text: 'Imagem indisponível',
      alignment: 'center',
      italics: true,
      color: MUTED,
      fontSize: 9.5,
      margin: [0, 56, 0, 56],
      fillColor: '#FAFAFA'
    };
  }

  private buildPhotoCaptionCell(photoNumber: string, localDetail: string): TableCell {
    const cleanedDetail = this.cleanPhotoCaptionDetail(localDetail);
    return {
      fillColor: CELL_SHADE,
      text: [
        { text: `Foto ${photoNumber} – Local/detalhe: `, bold: true, fontSize: 9.5, color: TEXT },
        { text: cleanedDetail, fontSize: 9.5, color: TEXT }
      ]
    };
  }

  private cleanPhotoCaptionDetail(localDetail: string): string {
    const cleaned = this.safeText(localDetail)
      .replace(/\s*[—–-]\s*foto\s*\d+\s*$/i, '')
      .replace(/^foto\s*(?:complementar\s*)?\d+\s*(?:[—–:-]\s*)?/i, '')
      .trim();
    return cleaned || 'Não informado';
  }

  // ----------------------------------------------------------------------------
  // Seção 6 — Registro de Ocorrências, Danos e Pendências
  // ----------------------------------------------------------------------------

  private buildSection6(inspection: InspectionDetail): Content[] {
    const sortedOccurrences: InspectionOccurrenceResponse[] = [
      ...(inspection.occurrences ?? [])
    ].sort((a, b) => a.sortOrder - b.sortOrder);

    const headerRow: TableCell[] = [
      this.buildGoldHeaderCell('Item', 'center'),
      this.buildGoldHeaderCell('Ambiente / Local'),
      this.buildGoldHeaderCell('Descrição da Ocorrência / Dano'),
      this.buildGoldHeaderCell('Providência / Responsável / Prazo')
    ];

    const totalRows = Math.max(MIN_OCCURRENCE_ROWS, sortedOccurrences.length);
    const dataRows: TableCell[][] = [];

    for (let i = 0; i < totalRows; i++) {
      const occ = sortedOccurrences[i];
      const itemIndex = String(i + 1).padStart(2, '0');

      if (occ) {
        dataRows.push([
          { text: itemIndex, alignment: 'center', fontSize: 10 },
          { text: this.safeText(occ.location, '—'), fontSize: 10 },
          { text: this.safeText(occ.description, '—'), fontSize: 10 },
          { text: this.safeText(occ.actionPlan, '—'), fontSize: 10 }
        ]);
      } else {
        dataRows.push([
          { text: itemIndex, alignment: 'center', color: MUTED, fontSize: 10, margin: [0, 4, 0, 4] },
          { text: ' ', margin: [0, 4, 0, 4] },
          { text: ' ', margin: [0, 4, 0, 4] },
          { text: ' ', margin: [0, 4, 0, 4] }
        ]);
      }
    }

    const table: ContentTable = {
      margin: [0, 4, 0, 14],
      table: {
        headerRows: 1,
        widths: [32, 110, '*', 145],
        dontBreakRows: true,
        body: [headerRow, ...dataRows]
      },
      layout: STANDARD_TABLE_LAYOUT
    };

    return [
      this.buildSectionHeading('6. REGISTRO DE OCORRÊNCIAS, DANOS E PENDÊNCIAS'),
      table
    ];
  }

  // ----------------------------------------------------------------------------
  // Seção 7 — Registro Fotográfico Complementar
  // ----------------------------------------------------------------------------

  private buildSection7(
    inspection: InspectionDetail,
    photoDataUrls: Map<string, string | null>
  ): Content[] {
    const content: Content[] = [
      this.buildSectionHeading('7. REGISTRO FOTOGRÁFICO COMPLEMENTAR')
    ];

    const sortedComplementary = [...(inspection.complementaryPhotos ?? [])].sort(
      (a, b) => a.sortOrder - b.sortOrder
    );

    if (sortedComplementary.length === 0) {
      content.push({
        text: 'Nenhuma fotografia complementar registrada.',
        italics: true,
        color: MUTED,
        fontSize: 11,
        margin: [0, 4, 0, 14]
      });
      return content;
    }

    content.push(...this.buildPhotoPairs(sortedComplementary, photoDataUrls));
    content.push({ text: '', margin: [0, 0, 0, 8] });
    return content;
  }

  // ----------------------------------------------------------------------------
  // Seção 8 — Observações e Acordos entre as Partes
  // ----------------------------------------------------------------------------

  private buildSection8(inspection: InspectionDetail): Content[] {
    const notes = this.safeText(inspection.agreementsAndNotes).trim();

    if (notes.length > 0) {
      const box: ContentTable = {
        margin: [0, 4, 0, 14],
        table: {
          widths: ['*'],
          body: [
            [
              {
                text: notes,
                fontSize: 11,
                lineHeight: 1.35,
                alignment: 'justify',
                margin: [2, 2, 2, 2]
              }
            ]
          ]
        },
        layout: STANDARD_TABLE_LAYOUT
      };

      return [this.buildSectionHeading('8. OBSERVAÇÕES E ACORDOS ENTRE AS PARTES'), box];
    }

    const ruledLines: ContentTable = {
      margin: [0, 2, 0, 14],
      table: {
        widths: ['*'],
        body: [[{ text: ' ' }], [{ text: ' ' }], [{ text: ' ' }], [{ text: ' ' }]]
      },
      layout: RULED_LINES_LAYOUT
    };

    return [this.buildSectionHeading('8. OBSERVAÇÕES E ACORDOS ENTRE AS PARTES'), ruledLines];
  }

  // ----------------------------------------------------------------------------
  // Seção 9 — Declaração e Ciência das Partes + Grade 2x3 de Assinaturas
  // ----------------------------------------------------------------------------

  private buildSection9(inspection: InspectionDetail): Content[] {
    const snap = inspection.propertySnapshot;

    const ownerName = this.safeText(snap?.ownerName, '__________________________________');
    const ownerDoc = this.safeText(snap?.ownerDocument);
    const tenantName = this.safeText(snap?.tenantName, '__________________________________');
    const tenantDoc = this.safeText(snap?.tenantDocument);
    const inspectorName = this.safeText(
      inspection.inspectorName,
      '__________________________________'
    );

    const paragraphs: Content[] = DECLARATION_PARAGRAPHS.map((paragraph, idx) => ({
      text: paragraph,
      alignment: 'justify',
      fontSize: 11,
      lineHeight: 1.3,
      margin: [0, idx === 0 ? 4 : 3, 0, 3]
    }));

    const fullDateLine: Content = {
      text: `${COMPANY_CITY_UF}, ${this.formatDateLongPtBr(inspection.inspectionDate)}.`,
      bold: true,
      fontSize: 11,
      alignment: 'right',
      margin: [0, 8, 0, 12]
    };

    const signaturesBlock: Content = {
      unbreakable: true,
      table: {
        widths: ['*', '*'],
        body: [
          [
            this.buildSignatureCell(
              'LOCADOR(A)',
              ownerName,
              ownerDoc ? `CPF/CNPJ: ${ownerDoc}` : 'CPF/CNPJ:'
            ),
            this.buildSignatureCell(
              'LOCATÁRIO(A)',
              tenantName,
              tenantDoc ? `CPF/CNPJ: ${tenantDoc}` : 'CPF/CNPJ:'
            )
          ],
          [
            this.buildSignatureCell('SENSATEZ IMÓVEIS', COMPANY_ADMIN_LABEL, 'Administradora'),
            this.buildSignatureCell('RESPONSÁVEL PELA VISTORIA', inspectorName, 'Vistoriador(a)')
          ],
          [
            this.buildSignatureCell('TESTEMUNHA 1', 'Nome:', 'CPF:'),
            this.buildSignatureCell('TESTEMUNHA 2', 'Nome:', 'CPF:')
          ]
        ]
      },
      layout: SIGNATURES_LAYOUT
    };

    return [
      this.buildSectionHeading('9. DECLARAÇÃO E CIÊNCIA DAS PARTES'),
      ...paragraphs,
      fullDateLine,
      signaturesBlock
    ];
  }

  private buildSignatureCell(role: string, primaryLine: string, secondaryLine: string): TableCell {
    return {
      stack: [
        { text: ' ', margin: [0, 18, 0, 0] },
        {
          canvas: [
            {
              type: 'line',
              x1: 0,
              y1: 0,
              x2: 230,
              y2: 0,
              lineWidth: 0.7,
              lineColor: BORDER
            }
          ],
          margin: [0, 0, 0, 4]
        },
        { text: role, bold: true, fontSize: 9.5, color: GOLD, alignment: 'center' },
        { text: primaryLine, fontSize: 9, color: TEXT, alignment: 'center', margin: [0, 1, 0, 0] },
        { text: secondaryLine, fontSize: 8.5, color: MUTED, alignment: 'center', margin: [0, 1, 0, 0] }
      ]
    };
  }

  // ============================================================================
  // Helpers de layout, formatação e sanitização
  // ============================================================================

  private buildSectionHeading(title: string): Content {
    return {
      margin: [0, 4, 0, 4],
      stack: [
        {
          text: title,
          color: GOLD,
          bold: true,
          fontSize: 12,
          margin: [0, 0, 0, 2]
        },
        this.buildHorizontalRule(GOLD, 0.7)
      ]
    };
  }

  private buildHorizontalRule(color: string, lineWidth: number): ContentCanvas {
    return {
      canvas: [
        {
          type: 'line',
          x1: 0,
          y1: 0,
          x2: CONTENT_WIDTH_PT,
          y2: 0,
          lineWidth,
          lineColor: color
        }
      ]
    };
  }

  private buildLabelCell(label: string): TableCell {
    return {
      text: label,
      bold: true,
      fillColor: CELL_SHADE,
      color: TEXT,
      fontSize: 11
    };
  }

  private buildGoldHeaderCell(
    label: string,
    alignment: 'left' | 'center' | 'right' = 'left'
  ): TableCell {
    return {
      text: label,
      bold: true,
      fillColor: GOLD,
      color: '#FFFFFF',
      fontSize: 10,
      alignment
    };
  }

  private buildCheckboxInline(checked: boolean, label: string): Array<{ text: string; bold?: boolean; color?: string }> {
    return [
      {
        text: checked ? '[X]' : '[ ]',
        bold: checked,
        color: checked ? GOLD : MUTED
      },
      {
        text: ` ${label}`,
        bold: checked,
        color: TEXT
      }
    ];
  }

  private getConditionLabel(condition: InspectionItemCondition): string {
    const meta = INSPECTION_ITEM_CONDITION_META[condition];
    return meta ? meta.label : 'Não informado';
  }

  private translatePropertyType(raw: unknown): string {
    const sanitized = this.safeText(raw);
    if (!sanitized) {
      return '—';
    }
    const normalized = sanitized.toLowerCase();
    const compact = normalized.replace(/[\s_-]+/g, '');
    if (Object.hasOwn(PROPERTY_TYPE_LABELS, normalized)) {
      return PROPERTY_TYPE_LABELS[normalized];
    }
    if (Object.hasOwn(PROPERTY_TYPE_LABELS, compact)) {
      return PROPERTY_TYPE_LABELS[compact];
    }
    return sanitized;
  }

  private stripLeadingSectionNumber(name: string): string {
    return name.replace(/^\s*5\.\d+\s*[-–:]?\s*/i, '').trim() || name;
  }

  private formatDateBr(isoDate: string | null | undefined): string {
    const parts = this.parseIsoDateParts(isoDate);
    if (!parts) {
      return '';
    }
    const day = String(parts.day).padStart(2, '0');
    const month = String(parts.month).padStart(2, '0');
    return `${day}/${month}/${parts.year}`;
  }

  private formatDateLongPtBr(isoDate: string | null | undefined): string {
    const parts = this.parseIsoDateParts(isoDate);
    if (parts) {
      const monthName = PT_BR_MONTHS[parts.month - 1] ?? '';
      if (monthName) {
        return `${String(parts.day).padStart(2, '0')} de ${monthName} de ${parts.year}`;
      }
    }

    const now = new Date();
    const day = String(now.getDate()).padStart(2, '0');
    const monthName = PT_BR_MONTHS[now.getMonth()] ?? 'janeiro';
    return `${day} de ${monthName} de ${now.getFullYear()}`;
  }

  private parseIsoDateParts(
    isoDate: string | null | undefined
  ): { year: number; month: number; day: number } | null {
    if (typeof isoDate !== 'string') {
      return null;
    }
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim());
    if (!match) {
      return null;
    }
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    if (month < 1 || month > 12 || day < 1 || day > 31) {
      return null;
    }
    return { year, month, day };
  }

  private buildSafeFilename(inspection: InspectionDetail, customFilename?: string): string {
    if (typeof customFilename === 'string' && customFilename.trim().length > 0) {
      const sanitizedCustom = this.sanitizeFilenameSegment(customFilename.replace(/\.pdf$/i, ''));
      if (sanitizedCustom.length > 0) {
        return `${sanitizedCustom}.pdf`;
      }
    }

    const rawCode = this.safeText(inspection.propertySnapshot?.code);
    const rawId = this.safeText(inspection.id).slice(0, 8);
    const identifier = this.sanitizeFilenameSegment(rawCode || rawId || 'imovel');

    const dateParts = this.parseIsoDateParts(inspection.inspectionDate);
    const dateSegment = dateParts
      ? `${dateParts.year}-${String(dateParts.month).padStart(2, '0')}-${String(dateParts.day).padStart(2, '0')}`
      : new Date().toISOString().slice(0, 10);

    return `vistoria-${identifier}-${dateSegment}.pdf`;
  }

  private sanitizeFilenameSegment(input: string): string {
    return input
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60);
  }

  /**
   * Sanitização defensiva: força string primitiva e remove caracteres de controle,
   * impedindo qualquer injeção de objetos na definição do pdfmake.
   */
  private safeText(value: unknown, fallback = ''): string {
    if (value === null || value === undefined) {
      return fallback;
    }
    const cleaned = String(value)
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      // eslint-disable-next-line no-control-regex
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
      .trim();
    return cleaned.length > 0 ? cleaned : fallback;
  }
}
