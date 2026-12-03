// Turns the pages of a PDF into slide pictures (JPEG, 1920 wide) using the bundled PDF.js reader.
(function (root) {
  async function render(bytes, width, onPage) {
    const lib = root.pdfjsLib; if (!lib) throw new Error('The PDF reader is not loaded.');
    if (lib.GlobalWorkerOptions && !lib.GlobalWorkerOptions.workerSrc) { const sc = root.document.querySelector('script[src*="pdf.min.js"]'); lib.GlobalWorkerOptions.workerSrc = sc ? sc.src.replace('pdf.min.js', 'pdf.worker.min.js') : 'vendor/pdfjs/pdf.worker.min.js'; }      // the helper sits next to the reader
    const doc = await lib.getDocument({ data: bytes }).promise, total = doc.numPages; let h = 0;
    for (let n = 1; n <= total; n++) {
      const page = await doc.getPage(n), base = page.getViewport({ scale: 1 }), scale = (width || 1920) / base.width, vp = page.getViewport({ scale });
      const canvas = root.document.createElement('canvas'); canvas.width = Math.round(vp.width); canvas.height = Math.round(vp.height); h = canvas.height;
      const ctx = canvas.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport: vp }).promise;
      await onPage(n, canvas.toDataURL('image/jpeg', 0.9), total); page.cleanup && page.cleanup();
    }
    return { count: total, w: width || 1920, h };
  }
  const api = { render };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PdfSlides = api;
})(typeof window !== 'undefined' ? window : globalThis);
