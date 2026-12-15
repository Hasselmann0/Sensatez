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

@Injectable({ providedIn: 'root' })
export class ImageCompressorService {
  async compress(
    file: File,
    options?: ImageCompressionOptions
  ): Promise<CompressedImageResult> {
    if (!file || typeof file.type !== 'string' || !file.type.startsWith('image/')) {
      throw new Error('O arquivo selecionado não é uma imagem válida.');
    }

    const maxDimension = this.normalizeMaxDimension(options?.maxDimension);
    const quality = this.normalizeQuality(options?.quality);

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
