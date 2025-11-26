interface ImageCacheItem {
  url: string;
  timestamp: number;
  blob?: Blob;
  dataUrl?: string;
}
interface ImageCacheConfig {
  maxSize: number;
  maxAge: number;
  compressionQuality: number;
}
class ImageCache {
  private cache = new Map<string, ImageCacheItem>();
  private memoryUsage = 0;
  private readonly config: ImageCacheConfig;
  constructor(config: Partial<ImageCacheConfig> = {}) {
    this.config = {
      maxSize: 50 * 1024 * 1024,
      maxAge: 24 * 60 * 60 * 1000,
      compressionQuality: 0.8,
      ...config,
    };
  }
  private generateCacheKey(url: string): string {
    return btoa(url).replace(/[/+=]/g, "");
  }
  private isExpired(item: ImageCacheItem): boolean {
    return Date.now() - item.timestamp > this.config.maxAge;
  }
  private estimateSize(item: ImageCacheItem): number {
    const urlSize = new Blob([item.url]).size;
    const blobSize = item.blob?.size || 0;
    const dataUrlSize = item.dataUrl ? new Blob([item.dataUrl]).size : 0;
    return urlSize + blobSize + dataUrlSize;
  }
  private cleanup(): void {
    const now = Date.now();
    const itemsToDelete: string[] = [];
    for (const [key, item] of this.cache.entries()) {
      if (this.isExpired(item)) {
        itemsToDelete.push(key);
      }
    }
    for (const key of itemsToDelete) {
      const item = this.cache.get(key);
      if (item) {
        this.memoryUsage -= this.estimateSize(item);
        this.cache.delete(key);
      }
    }
    while (this.memoryUsage > this.config.maxSize && this.cache.size > 0) {
      const oldestKey = this.cache.keys().next().value;
      if (typeof oldestKey === "undefined") break;
      const item = this.cache.get(oldestKey);
      if (item) {
        this.memoryUsage -= this.estimateSize(item);
        this.cache.delete(oldestKey);
      }
    }
  }
  async getCachedImage(url: string): Promise<string | null> {
    const key = this.generateCacheKey(url);
    const item = this.cache.get(key);
    if (item && !this.isExpired(item)) {
      if (item.dataUrl) {
        return item.dataUrl;
      }
      if (item.blob) {
        const dataUrl = await this.blobToDataUrl(item.blob);
        item.dataUrl = dataUrl;
        return dataUrl;
      }
    }
    return null;
  }
  async cacheImage(url: string): Promise<string> {
    const cachedImage = await this.getCachedImage(url);
    if (cachedImage) {
      return cachedImage;
    }
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error("Failed to fetch image");
      const blob = await response.blob();
      const dataUrl = await this.blobToDataUrl(blob);
      const item: ImageCacheItem = {
        url,
        timestamp: Date.now(),
        blob,
        dataUrl,
      };
      const key = this.generateCacheKey(url);
      this.memoryUsage += this.estimateSize(item);
      this.cache.set(key, item);
      this.cleanup();
      return dataUrl;
    } catch (error) {
      console.error("Error caching image:", error);
      return url;
    }
  }
  private blobToDataUrl(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }
  preloadImages(urls: string[]): Promise<PromiseSettledResult<string>[]> {
    return Promise.allSettled(urls.map((url) => this.cacheImage(url)));
  }
  getCacheStats() {
    return {
      size: this.cache.size,
      memoryUsage: this.memoryUsage,
      maxSize: this.config.maxSize,
      utilization: (this.memoryUsage / this.config.maxSize) * 100,
    };
  }
}
const globalImageCache = new ImageCache();
export const getOptimizedImageProps = (
  src: string,
  alt: string,
  width: number,
  height: number,
  options: {
    priority?: boolean;
    quality?: number;
    sizes?: string;
    className?: string;
  } = {}
) => {
  const {
    priority = false,
    quality = 75,
    sizes = `${width}px`,
    className = "",
  } = options;
  return {
    src,
    alt,
    width,
    height,
    quality,
    sizes,
    priority,
    className,
    loading: priority ? ("eager" as const) : ("lazy" as const),
  };
};
export const getResponsiveImageSizes = (breakpoints: {
  mobile?: string;
  tablet?: string;
  desktop?: string;
}) => {
  const { mobile = "100vw", tablet = "50vw", desktop = "33vw" } = breakpoints;
  return `(max-width: 768px) ${mobile}, (max-width: 1200px) ${tablet}, ${desktop}`;
};
export const isWebPSupported = (): boolean => {
  if (typeof window === "undefined") return false;
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  return canvas.toDataURL("image/webp").startsWith("data:image/webp");
};
export const compressImageUrl = (url: string, quality: number = 75): string => {
  if (url.includes("i.ibb.co")) {
    return url;
  }
  if (url.includes("cloudinary.com")) {
    const qualityParam = `q_${quality}`;
    const formatParam = "f_auto";
    const compressionParam = "c_fill";
    if (url.includes("/upload/")) {
      return url.replace(
        "/upload/",
        `/upload/${qualityParam},${formatParam},${compressionParam}/`
      );
    }
  }
  if (url.includes("firebasestorage.googleapis.com")) {
    const urlParams = new URLSearchParams();
    urlParams.set("alt", "media");
    return `${url.split("?")[0]}?${urlParams.toString()}`;
  }
  return url;
};
export const generateImageSrcSet = (
  baseUrl: string,
  sizes: number[] = [320, 640, 750, 828, 1080, 1200]
): string => {
  return sizes
    .map((size) => `${compressImageUrl(baseUrl, 75)} ${size}w`)
    .join(", ");
};
export const preloadCriticalImages = (imageSources: string[]) => {
  if (typeof window === "undefined") return;
  imageSources.forEach((src) => {
    const link = document.createElement("link");
    link.rel = "preload";
    link.as = "image";
    link.href = compressImageUrl(src, 85);
    link.fetchPriority = "high";
    document.head.appendChild(link);
  });
  globalImageCache.preloadImages(
    imageSources.map((src) => compressImageUrl(src, 85))
  );
};
export const lazyLoadImage = (
  element: HTMLImageElement,
  src: string,
  options: {
    quality?: number;
    placeholder?: string;
    onLoad?: () => void;
    onError?: () => void;
  } = {}
) => {
  const { quality = 75, placeholder = "", onLoad, onError } = options;
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const img = entry.target as HTMLImageElement;
          const optimizedSrc = compressImageUrl(src, quality);
          globalImageCache.getCachedImage(optimizedSrc).then((cachedSrc) => {
            img.src = cachedSrc || optimizedSrc;
            if (!cachedSrc) {
              globalImageCache.cacheImage(optimizedSrc);
            }
          });
          img.onload = () => {
            img.classList.add("loaded");
            onLoad?.();
          };
          img.onerror = () => {
            img.src = placeholder || "/logo.jpg";
            onError?.();
          };
          observer.unobserve(img);
        }
      });
    });
    observer.observe(element);
  } else {
    const optimizedSrc = compressImageUrl(src, quality);
    globalImageCache.getCachedImage(optimizedSrc).then((cachedSrc) => {
      element.src = cachedSrc || optimizedSrc;
      if (!cachedSrc) {
        globalImageCache.cacheImage(optimizedSrc);
      }
    });
    element.onload = () => onLoad?.();
    element.onerror = () => {
      element.src = placeholder || "/logo.jpg";
      onError?.();
    };
  }
};
export const optimizeImageForDevice = (
  src: string,
  devicePixelRatio: number = window.devicePixelRatio || 1
): string => {
  const quality = devicePixelRatio > 1 ? 85 : 75;
  return compressImageUrl(src, quality);
};
export const createBlurDataURL = (width: number, height: number): string => {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  ctx.fillStyle = "#f3f4f6";
  ctx.fillRect(0, 0, width, height);
  return canvas.toDataURL();
};
export const imageOptimizationConfig = {
  qualities: {
    thumbnail: 60,
    small: 70,
    medium: 75,
    large: 80,
    hero: 85,
  },
  sizes: {
    thumbnail: { width: 150, height: 150 },
    small: { width: 300, height: 300 },
    medium: { width: 600, height: 600 },
    large: { width: 900, height: 900 },
    hero: { width: 1200, height: 800 },
  },
  breakpoints: {
    mobile: "100vw",
    tablet: "50vw",
    desktop: "33vw",
  },
};
export { globalImageCache };
export const getCachedImageSrc = async (src: string): Promise<string> => {
  if (typeof window === "undefined") return src;
  const optimizedSrc = compressImageUrl(src, 75);
  const cached = await globalImageCache.getCachedImage(optimizedSrc);
  if (cached) {
    return cached;
  }
  globalImageCache.cacheImage(optimizedSrc);
  return optimizedSrc;
};
export const preloadProductImages = (
  products: Array<{ images: string[]; previewImageIndex?: number }>
) => {
  const imagesToPreload = products
    .slice(0, 8)
    .map((product) => {
      const imageIndex = product.previewImageIndex || 0;
      return product.images[imageIndex] || product.images[0];
    })
    .filter(Boolean)
    .map((src) => compressImageUrl(src, 75));
  preloadCriticalImages(imagesToPreload);
};