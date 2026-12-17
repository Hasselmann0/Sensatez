import { Injectable } from '@angular/core';

export interface CompressedImageResult {
  blob: Blob;
  contentType: 'image/jpeg';
  fileSizeBytes: number;
  width: number;
  height: number;
}

export interface ImageCompressionOptions {
  maxDimension?: number;
  quality?: number;
}

const DEFAULT_MAX_DIMENSION = 1600;
const DEFAULT_QUALITY = 0.78;
const FALLBACK_QUALITY = 0.65;
const MAX_TARGET_BYTES = Math.round(2.5 * 1024 * 1024);

const WORKER_SCRIPT = `
self.onmessage = async (event) => {
  const { id, file, maxDimension, quality, fallbackQuality, maxTargetBytes } = event.data;
  let bitmap = null;
  try {
    bitmap = await createImageBitmap(file);
    const sourceWidth = bitmap.width;
    const sourceHeight = bitmap.height;
    if (!sourceWidth || !sourceHeight) {
      throw new Error('Dimensões inválidas');
    }

    const largestSide = Math.max(sourceWidth, sourceHeight);
    const scale = largestSide > maxDimension ? maxDimension / largestSide : 1;
    const width = Math.max(1, Math.round(sourceWidth * scale));
    const height = Math.max(1, Math.round(sourceHeight * scale));

    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Contexto 2D indisponível no OffscreenCanvas');
    }

    context.fillStyle = '#FFFFFF';
    context.fillRect(0, 0, width, height);
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(bitmap, 0, 0, width, height);

    let blob = await canvas.convertToBlob({ type: 'image/jpeg', quality });
    if (blob.size > maxTargetBytes && quality > fallbackQuality) {
      blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: fallbackQuality });
    }

    self.postMessage({ id, ok: true, blob, width, height });
  } catch (err) {
    self.postMessage({
      id,
      ok: false,
      error: err && err.message ? err.message : 'Falha na compressão em segundo plano'
    });
  } finally {
    if (bitmap && typeof bitmap.close === 'function') {
      bitmap.close();
    }
  }
};
`;

interface WorkerPendingJob {
  resolve: (result: CompressedImageResult) => void;
  reject: (err: Error) => void;
}

@Injectable({ providedIn: 'root' })
export class ImageCompressorService {
  private worker: Worker | null = null;
  private workerUrl: string | null = null;
  private workerDisabled = false;
  private nextJobId = 1;
  private readonly pendingJobs = new Map<number, WorkerPendingJob>();

  async compress(
    file: File,
    options?: ImageCompressionOptions
  ): Promise<CompressedImageResult> {
    if (!file || typeof file.type !== 'string' || !file.type.startsWith('image/')) {
      throw new Error('O arquivo selecionado não é uma imagem válida.');
    }

    const maxDimension = this.normalizeMaxDimension(options?.maxDimension);
    const quality = this.normalizeQuality(options?.quality);

    // 1. Tenta compressão em Web Worker + OffscreenCanvas (não sofre throttling quando a aba vai para segundo plano)
    if (this.canUseWorkerOffscreenCanvas()) {
      try {
        return await this.compressInWorker(file, maxDimension, quality);
      } catch {
        // Fallback transparente para main thread caso o navegador/codec recuse o arquivo no worker (ex.: alguns HEIC/SVG)
      }
    }

    // 2. Fallback: OffscreenCanvas na main thread (ainda evita bloqueio de DOM paint)
    if (typeof OffscreenCanvas !== 'undefined' && typeof createImageBitmap === 'function') {
      try {
        return await this.compressWithMainThreadOffscreen(file, maxDimension, quality);
      } catch {
        // Fallback para HTMLCanvasElement
      }
    }

    // 3. Fallback clássico com HTMLCanvasElement
    return this.compressWithDomCanvas(file, maxDimension, quality);
  }

  private canUseWorkerOffscreenCanvas(): boolean {
    return (
      !this.workerDisabled &&
      typeof Worker !== 'undefined' &&
      typeof OffscreenCanvas !== 'undefined' &&
      typeof createImageBitmap === 'function'
    );
  }

  private getOrCreateWorker(): Worker | null {
    if (this.workerDisabled) return null;
    if (this.worker) return this.worker;

    try {
      const blob = new Blob([WORKER_SCRIPT], { type: 'application/javascript' });
      this.workerUrl = URL.createObjectURL(blob);
      const worker = new Worker(this.workerUrl);

      worker.onmessage = (event: MessageEvent<{
        id: number;
        ok: boolean;
        blob?: Blob;
        width?: number;
        height?: number;
        error?: string;
      }>) => {
        const data = event.data;
        const job = this.pendingJobs.get(data.id);
        if (!job) return;
        this.pendingJobs.delete(data.id);

        if (data.ok && data.blob && data.width && data.height) {
          job.resolve({
            blob: data.blob,
            contentType: 'image/jpeg',
            fileSizeBytes: data.blob.size,
            width: data.width,
            height: data.height
          });
        } else {
          job.reject(new Error(data.error || 'Falha na compressão em worker.'));
        }
      };

      worker.onerror = () => {
        this.workerDisabled = true;
        this.terminateWorker(new Error('Web Worker de compressão indisponível.'));
      };

      worker.onmessageerror = () => {
        this.workerDisabled = true;
        this.terminateWorker(new Error('Erro ao ler resposta do Web Worker de compressão.'));
      };

      this.worker = worker;
      return worker;
    } catch {
      if (this.workerUrl) {
        URL.revokeObjectURL(this.workerUrl);
        this.workerUrl = null;
      }
      this.workerDisabled = true;
      return null;
    }
  }

  private terminateWorker(error: Error): void {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    if (this.workerUrl) {
      URL.revokeObjectURL(this.workerUrl);
      this.workerUrl = null;
    }
    for (const job of this.pendingJobs.values()) {
      job.reject(error);
    }
    this.pendingJobs.clear();
  }

  private compressInWorker(
    file: File,
    maxDimension: number,
    quality: number
  ): Promise<CompressedImageResult> {
    const worker = this.getOrCreateWorker();
    if (!worker) {
      return Promise.reject(new Error('Worker indisponível.'));
    }

    const id = this.nextJobId++;
    return new Promise<CompressedImageResult>((resolve, reject) => {
      this.pendingJobs.set(id, { resolve, reject });
      try {
        worker.postMessage({
          id,
          file,
          maxDimension,
          quality,
          fallbackQuality: FALLBACK_QUALITY,
          maxTargetBytes: MAX_TARGET_BYTES
        });
      } catch (err) {
        this.pendingJobs.delete(id);
        reject(err instanceof Error ? err : new Error('Falha ao enviar imagem para o worker.'));
      }
    });
  }

  private async compressWithMainThreadOffscreen(
    file: File,
    maxDimension: number,
    quality: number
  ): Promise<CompressedImageResult> {
    let bitmap: ImageBitmap | null = null;
    try {
      bitmap = await createImageBitmap(file);
      if (bitmap.width <= 0 || bitmap.height <= 0) {
        throw new Error('Não foi possível determinar as dimensões da imagem.');
      }

      const { width, height } = this.calculateTargetDimensions(
        bitmap.width,
        bitmap.height,
        maxDimension
      );

      const canvas = new OffscreenCanvas(width, height);
      const context = canvas.getContext('2d');
      if (!context) {
        throw new Error('Contexto 2D de OffscreenCanvas indisponível.');
      }

      context.fillStyle = '#FFFFFF';
      context.fillRect(0, 0, width, height);
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = 'high';
      context.drawImage(bitmap, 0, 0, width, height);

      let blob = await canvas.convertToBlob({ type: 'image/jpeg', quality });
      if (blob.size > MAX_TARGET_BYTES && quality > FALLBACK_QUALITY) {
        blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: FALLBACK_QUALITY });
      }

      return {
        blob,
        contentType: 'image/jpeg',
        fileSizeBytes: blob.size,
        width,
        height
      };
    } finally {
      if (bitmap) {
        bitmap.close();
      }
    }
  }

  private async compressWithDomCanvas(
    file: File,
    maxDimension: number,
    quality: number
  ): Promise<CompressedImageResult> {
    let bitmap: ImageBitmap | null = null;
    let objectUrl: string | null = null;
    const canvas = document.createElement('canvas');

    try {
      let source: CanvasImageSource;
      let sourceWidth: number;
      let sourceHeight: number;

      if (typeof createImageBitmap === 'function') {
        try {
          bitmap = await createImageBitmap(file);
          source = bitmap;
          sourceWidth = bitmap.width;
          sourceHeight = bitmap.height;
        } catch {
          const loaded = await this.loadHtmlImage(file);
          objectUrl = loaded.objectUrl;
          source = loaded.image;
          sourceWidth = loaded.width;
          sourceHeight = loaded.height;
        }
      } else {
        const loaded = await this.loadHtmlImage(file);
        objectUrl = loaded.objectUrl;
        source = loaded.image;
        sourceWidth = loaded.width;
        sourceHeight = loaded.height;
      }

      if (sourceWidth <= 0 || sourceHeight <= 0) {
        throw new Error('Não foi possível determinar as dimensões da imagem.');
      }

      const { width, height } = this.calculateTargetDimensions(
        sourceWidth,
        sourceHeight,
        maxDimension
      );

      canvas.width = width;
      canvas.height = height;

      const context = canvas.getContext('2d');
      if (!context) {
        throw new Error('Contexto 2D de canvas indisponível neste navegador.');
      }

      // Fundo branco para evitar fundo preto ao converter PNG/WebP transparente para JPEG.
      context.fillStyle = '#FFFFFF';
      context.fillRect(0, 0, width, height);
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = 'high';
      context.drawImage(source, 0, 0, width, height);

      let blob = await this.canvasToJpegBlob(canvas, quality);

      if (blob.size > MAX_TARGET_BYTES && quality > FALLBACK_QUALITY) {
        blob = await this.canvasToJpegBlob(canvas, FALLBACK_QUALITY);
      }

      return {
        blob,
        contentType: 'image/jpeg',
        fileSizeBytes: blob.size,
        width,
        height
      };
    } finally {
      if (bitmap) {
        bitmap.close();
      }
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
      // Libera a superfície de memória do canvas em dispositivos móveis.
      canvas.width = 0;
      canvas.height = 0;
    }
  }

  private normalizeMaxDimension(value?: number): number {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 1) {
      return DEFAULT_MAX_DIMENSION;
    }
    return Math.round(value);
  }

  private normalizeQuality(value?: number): number {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      return DEFAULT_QUALITY;
    }
    return Math.min(1, Math.max(0.1, value));
  }

  private calculateTargetDimensions(
    width: number,
    height: number,
    maxDimension: number
  ): { width: number; height: number } {
    const largestSide = Math.max(width, height);
    if (largestSide <= maxDimension) {
      return { width, height };
    }

    const scale = maxDimension / largestSide;
    return {
      width: Math.max(1, Math.round(width * scale)),
      height: Math.max(1, Math.round(height * scale))
    };
  }

  private loadHtmlImage(
    file: File
  ): Promise<{ image: HTMLImageElement; objectUrl: string; width: number; height: number }> {
    return new Promise((resolve, reject) => {
      const objectUrl = URL.createObjectURL(file);
      const image = new Image();

      image.onload = () => {
        resolve({
          image,
          objectUrl,
          width: image.naturalWidth || image.width,
          height: image.naturalHeight || image.height
        });
      };

      image.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('Falha ao carregar a imagem para compressão.'));
      };

      image.src = objectUrl;
    });
  }

  private canvasToJpegBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
    return new Promise((resolve, reject) => {
      canvas.toBlob(
        blob => {
          if (!blob) {
            reject(new Error('Falha ao exportar a imagem comprimida em JPEG.'));
            return;
          }
          resolve(blob);
        },
        'image/jpeg',
        quality
      );
    });
  }
}
