"use client";

import { useEffect, useRef, useState } from "react";
import type { PDFViewer } from "pdfjs-dist/web/pdf_viewer.mjs";
import "pdfjs-dist/web/pdf_viewer.css";
import { Icon, faArrowLeft, faArrowRight, faEye } from "../../fa-icons";

export function PdfViewer({ url }: { url: string }) {
  const container = useRef<HTMLDivElement>(null);
  const pages = useRef<HTMLDivElement>(null);
  const viewer = useRef<PDFViewer | null>(null);
  const [page, setPage] = useState(1);
  const [count, setCount] = useState(0);
  const [error, setError] = useState("");
  const [scale, setScale] = useState("page-width");

  useEffect(() => {
    let disposed = false;
    let cleanup: (() => void) | undefined;
    let destroy: (() => Promise<void>) | undefined;
    setError("");
    setCount(0);
    async function load() {
      try {
        const pdfjs = await import("pdfjs-dist");
        const { PDFViewer, PDFLinkService, EventBus } =
          await import("pdfjs-dist/web/pdf_viewer.mjs");
        if (disposed || !container.current || !pages.current) return;
        const assets = `/api/pdfjs/${pdfjs.version}/`;
        pdfjs.GlobalWorkerOptions.workerSrc = `${assets}build/pdf.worker.mjs`;
        const eventBus = new EventBus();
        const links = new PDFLinkService({
          eventBus,
          externalLinkTarget: 2,
          externalLinkRel: "noopener noreferrer",
        });
        const instance = new PDFViewer({
          container: container.current,
          viewer: pages.current,
          eventBus,
          linkService: links,
          textLayerMode: 1,
          annotationMode: 1,
          imageResourcesPath: `${assets}images/`,
        });
        links.setViewer(instance);
        viewer.current = instance;
        const onPage = ({ pageNumber }: { pageNumber: number }) => {
          if (!disposed) setPage(pageNumber);
        };
        const onInit = () => {
          if (!disposed) {
            instance.currentScaleValue = "page-width";
            setScale("page-width");
            setCount(instance.pagesCount);
            setPage(1);
          }
        };
        eventBus.on("pagechanging", onPage);
        eventBus.on("pagesinit", onInit);
        const resize = new ResizeObserver(() => {
          if (instance.currentScaleValue === "page-width")
            instance.currentScaleValue = "page-width";
        });
        resize.observe(container.current);
        cleanup = () => {
          resize.disconnect();
          eventBus.off("pagechanging", onPage);
          eventBus.off("pagesinit", onInit);
          instance.setDocument(null);
          viewer.current = null;
        };
        const task = pdfjs.getDocument({
          url,
          cMapUrl: `${assets}cmaps/`,
          cMapPacked: true,
          standardFontDataUrl: `${assets}standard_fonts/`,
          wasmUrl: `${assets}wasm/`,
          enableXfa: false,
        });
        destroy = () => task.destroy();
        const document = await task.promise;
        if (disposed) return;
        links.setDocument(document);
        instance.setDocument(document);
        await instance.firstPagePromise;
      } catch {
        if (!disposed)
          setError("L’aperçu PDF est indisponible. Vous pouvez toujours télécharger le fichier.");
      }
    }
    void load();
    return () => {
      disposed = true;
      cleanup?.();
      if (destroy)
        void destroy().catch(() => {
          console.error("Impossible de libérer le lecteur PDF.");
        });
    };
  }, [url]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2" aria-label="Commandes de l’aperçu PDF">
        <button
          type="button"
          className="button-secondary"
          disabled={!count || page <= 1}
          onClick={() => {
            if (viewer.current) viewer.current.currentPageNumber = page - 1;
          }}
        >
          <Icon icon={faArrowLeft} aria-hidden="true" /> Page précédente
        </button>
        <span className="text-sm" role="status">
          {count ? `Page ${page} sur ${count}` : "Chargement du PDF…"}
        </span>
        <button
          type="button"
          className="button-secondary"
          disabled={!count || page >= count}
          onClick={() => {
            if (viewer.current) viewer.current.currentPageNumber = page + 1;
          }}
        >
          Page suivante <Icon icon={faArrowRight} aria-hidden="true" />
        </button>
        <label className="flex items-center gap-2 text-sm">
          <Icon icon={faEye} aria-hidden="true" /> Zoom
          <select
            value={scale}
            disabled={!count}
            onChange={(event) => {
              setScale(event.target.value);
              if (viewer.current) viewer.current.currentScaleValue = event.target.value;
            }}
          >
            <option value="page-width">Largeur de la page</option>
            <option value="0.75">75 %</option>
            <option value="1">100 %</option>
            <option value="1.25">125 %</option>
            <option value="1.5">150 %</option>
          </select>
        </label>
      </div>
      {error && (
        <p role="alert" className="err">
          {error}
        </p>
      )}
      <div className="relative h-[min(70vh,50rem)] min-h-80 overflow-hidden rounded-lg border border-slate-300 bg-slate-200">
        <div
          ref={container}
          tabIndex={0}
          role="region"
          aria-label="Pages du CV au format PDF"
          className="absolute inset-0 overflow-auto"
        >
          <div ref={pages} className="pdfViewer" />
        </div>
      </div>
    </div>
  );
}
