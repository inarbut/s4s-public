"use client";
import Image from "next/image";
import { useState, useEffect, useRef } from "react";
import {
  getCachedImageSrc,
  compressImageUrl,
  createBlurDataURL,
} from "../../utils/imageCache";
interface CachedImageProps {
  src: string;
  alt: string;
  width: number;
  height: number;
  quality?: number;
  priority?: boolean;
  sizes?: string;
  className?: string;
  loading?: "eager" | "lazy";
  onLoad?: () => void;
  onError?: () => void;
  placeholder?: "blur" | "empty";
  blurDataURL?: string;
  fill?: boolean;
}
export default function CachedImage({
  src,
  alt,
  width,
  height,
  quality = 75,
  priority = false,
  sizes,
  className = "",
  loading,
  onLoad,
  onError,
  placeholder = "blur",
  blurDataURL,
  fill = false,
  ...props
}: CachedImageProps) {
  const [imageSrc, setImageSrc] = useState(src);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [cachedSrc, setCachedSrc] = useState<string | null>(null);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);
  useEffect(() => {
    let cancelled = false;
    const loadImage = async () => {
      try {
        if (!src) return;
        const optimizedSrc = compressImageUrl(src, quality);
        if (!mountedRef.current || cancelled) return;
        const cached = await getCachedImageSrc(optimizedSrc);
        if (!mountedRef.current || cancelled) return;
        setCachedSrc(cached);
        setImageSrc(cached);
        setHasError(false);
      } catch (error) {
        if (!mountedRef.current || cancelled) return;
        console.error("Error loading cached image:", error);
        setImageSrc(compressImageUrl(src, quality));
        setHasError(false);
      }
    };
    loadImage();
    return () => {
      cancelled = true;
    };
  }, [src, quality]);
  const handleLoad = () => {
    setIsLoading(false);
    onLoad?.();
  };
  const handleError = () => {
    if (!mountedRef.current) return;
    setHasError(true);
    setIsLoading(false);
    setImageSrc("/logo.jpg");
    onError?.();
  };
  const getBlurDataURL = () => {
    if (blurDataURL) return blurDataURL;
    if (placeholder === "blur") return createBlurDataURL(width, height);
    return undefined;
  };
  const imageProps = {
    src: imageSrc,
    alt,
    width: fill ? undefined : width,
    height: fill ? undefined : height,
    quality,
    priority,
    sizes: sizes || `${width}px`,
    className: `${className} ${
      isLoading ? "opacity-0" : "opacity-100"
    } transition-opacity duration-300`,
    loading: loading || (priority ? ("eager" as const) : ("lazy" as const)),
    onLoad: handleLoad,
    onError: handleError,
    placeholder: placeholder as "blur" | "empty" | undefined,
    blurDataURL: getBlurDataURL(),
    fill,
    ...props,
  };
  if (fill) {
    return (
      <div className="relative w-full h-full">
        <Image {...imageProps} />
        {isLoading && (
          <div className="absolute inset-0 bg-slate-200 animate-pulse rounded-xl" />
        )}
      </div>
    );
  }
  return (
    <div className="relative inline-block">
      <Image {...imageProps} />
      {isLoading && (
        <div
          className="absolute inset-0 bg-slate-200 animate-pulse rounded-xl"
          style={{ width, height }}
        />
      )}
    </div>
  );
}