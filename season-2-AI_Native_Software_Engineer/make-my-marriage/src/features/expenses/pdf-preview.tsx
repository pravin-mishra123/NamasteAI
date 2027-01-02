"use client";

import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from "lucide-react";
import s from "./receipts.module.css";

export function PdfPreview({ url, name }: { url: string; name: string }) {
  const [document, setDocument] = useState<PDFDocumentProxy>();
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [failed, setFailed] = useState(false);
  const area = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let closed = false;
    let dispose: (() => void) | undefined;
    async function load() {
      const pdf = await import("pdfjs-dist");
      if (closed) return;
      pdf.GlobalWorkerOptions.workerSrc = new URL(
        "pdfjs-dist/build/pdf.worker.min.mjs",
        import.meta.url,
      ).toString();
      // Use the already-authorized local blob. No third-party viewer or CDN.
      const task = pdf.getDocument({
        url,
        useWasm: false,
      });
      dispose = () => {
        void task.destroy();
      };
      const result = await task.promise;
      if (!closed) setDocument(result);
    }
    load().catch(() => {
      if (!closed) setFailed(true);
    });
    return () => {
      closed = true;
      dispose?.();
    };
  }, [url]);

  useEffect(() => {
    const container = area.current;
    const target = canvas.current;
    if (!document || !container || !target) return;
    let current = 0;
    let render: RenderTask | undefined;
    const resize = new ResizeObserver(() => {
      const version = ++current;
      render?.cancel();
      const draw = async () => {
        const sheet = await document.getPage(page);
        if (version !== current) return;
        const base = sheet.getViewport({ scale: 1 });
        const fit = Math.min(
          container.clientWidth / base.width,
          container.clientHeight / base.height,
        );
        if (!fit) return;
        const view = sheet.getViewport({ scale: fit * zoom });
        // Bound canvas memory on high-density displays and large scans.
        const ratio = Math.min(
          window.devicePixelRatio,
          4096 / Math.max(view.width, view.height),
        );
        const viewport = sheet.getViewport({ scale: fit * zoom * ratio });
        target.width = Math.ceil(viewport.width);
        target.height = Math.ceil(viewport.height);
        target.style.width = view.width + "px";
        target.style.height = view.height + "px";
        render = sheet.render({ canvas: target, viewport });
        await render.promise;
      };
      draw().catch(() => {
        if (current === version) setFailed(true);
      });
    });
    container.scrollTo(0, 0);
    resize.observe(container);
    return () => {
      current++;
      resize.disconnect();
      render?.cancel();
    };
  }, [document, page, zoom]);

  if (failed)
    return (
      <div role="alert" className={s.feedback}>
        Couldn’t preview this PDF. Use Download to open it in your PDF reader.
      </div>
    );
  if (!document)
    return (
      <div role="status" className={s.feedback}>
        Loading PDF…
      </div>
    );
  return (
    <>
      <div
        ref={area}
        tabIndex={0}
        className={s.pdf}
        role="region"
        aria-label={name}
      >
        <canvas ref={canvas} role="img" aria-label={name + ", page " + page} />
      </div>
      <footer>
        <p className="min-w-0 truncate" title={name}>
          {name}
        </p>
        <div className={s.controls}>
          <button
            type="button"
            aria-label="Previous page"
            disabled={page === 1}
            onClick={() => setPage(page - 1)}
          >
            <ChevronLeft />
          </button>
          <output aria-live="polite">
            {page} / {document.numPages}
          </output>
          <button
            type="button"
            aria-label="Next page"
            disabled={page === document.numPages}
            onClick={() => setPage(page + 1)}
          >
            <ChevronRight />
          </button>
          <button
            type="button"
            aria-label="Zoom out"
            disabled={zoom === 1}
            onClick={() => setZoom(zoom - 0.5)}
          >
            <ZoomOut />
          </button>
          <span>{zoom * 100}%</span>
          <button
            type="button"
            aria-label="Zoom in"
            disabled={zoom === 4}
            onClick={() => setZoom(zoom + 0.5)}
          >
            <ZoomIn />
          </button>
        </div>
      </footer>
    </>
  );
}
