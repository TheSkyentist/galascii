// Minimal type stub for aalib.js — the package ships no types.

declare module 'aalib.js' {
  interface AalibImage {
    width: number;
    height: number;
    data: { char?: string; r: number; g: number; b: number; mono: number }[];
    meta: { colored?: boolean };
  }
  interface Observable<T> {
    map<U>(fn: (x: T) => U): Observable<U>;
    do(fn: (x: T) => void): Observable<T>;
    subscribe(next?: (x: T) => void, error?: (e: unknown) => void, complete?: () => void): { unsubscribe(): void };
  }
  interface Aalib {
    aa: (opts: { width: number; height: number; colored?: boolean }) =>
      (image: AalibImage) => AalibImage;
    read: {
      image: { fromHTMLImage: (el: HTMLImageElement) => Observable<AalibImage>; fromURL: (url: string) => Observable<AalibImage> };
      imageData: { fromImageData: (idata: ImageData) => Observable<AalibImage>; fromCanvas: (c: HTMLCanvasElement, x?: number, y?: number, w?: number, h?: number) => Observable<AalibImage> };
      video: { fromVideoElement: (el: HTMLVideoElement, opts?: { autoplay?: boolean }) => Observable<AalibImage> };
    };
    filter: {
      brightness: (v: number) => (img: AalibImage) => AalibImage;
      contrast: (v: number) => (img: AalibImage) => AalibImage;
      inverse: () => (img: AalibImage) => AalibImage;
      desaturate: () => (img: AalibImage) => AalibImage;
      linear: (a: number, b: number) => (img: AalibImage) => AalibImage;
    };
    render: {
      canvas: (opts: {
        el?: HTMLCanvasElement;
        width: number;
        height: number;
        fontSize?: number;
        lineHeight?: number;
        charWidth?: number;
        fontFamily?: string;
        background?: string;
        color?: string;
      }) => (image: AalibImage) => HTMLCanvasElement;
      html: (opts: { el?: HTMLElement }) => (image: AalibImage) => HTMLElement;
    };
    charset: { SIMPLE_CHARSET: string[]; ASCII_CHARSET: string[] };
  }
  const aalib: Aalib;
  export default aalib;
}
