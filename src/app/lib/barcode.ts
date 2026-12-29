/** Barcode reading: the browser's own detector where it exists (Chrome on
 *  Android and Mac), else a WebAssembly one served from our site (iPhone,
 *  Firefox), downloaded only when a scanner opens. */
type Detector = { detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]> };
type NativeDetector = { new (options: { formats: string[] }): Detector; getSupportedFormats(): Promise<string[]> };

const FORMATS = ["ean_13", "ean_8", "upc_a", "upc_e"] as const;

export async function createBarcodeDetector(): Promise<Detector> {
  const native = (window as unknown as { BarcodeDetector?: NativeDetector }).BarcodeDetector;
  if (native) {
    // Some desktops ship it without any product format.
    const supported = await native.getSupportedFormats().catch(() => [] as string[]);
    if (supported.includes("ean_13")) return new native({ formats: FORMATS.filter((f) => supported.includes(f)) });
  }
  const [{ BarcodeDetector, prepareZXingModule }, { default: wasmUrl }] = await Promise.all([
    import("barcode-detector/ponyfill"),
    import("zxing-wasm/reader/zxing_reader.wasm?url")
  ]);
  prepareZXingModule({ overrides: { locateFile: () => wasmUrl } });
  return new BarcodeDetector({ formats: [...FORMATS] });
}
