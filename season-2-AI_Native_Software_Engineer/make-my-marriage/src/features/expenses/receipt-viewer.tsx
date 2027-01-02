"use client";
import {
  useEffect,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
} from "react";
import { PdfPreview } from "./pdf-preview";
import Image from "next/image";
import { Dialog } from "radix-ui";
import {
  ZoomIn,
  ZoomOut,
  RotateCw,
  RotateCcw,
  Maximize,
  Download,
  Eye,
  X,
  LoaderCircle,
  FileWarning,
  FileText,
  Paperclip,
} from "lucide-react";
import { redirectAfterSessionEnd } from "../auth/session-sync";
import { receiptTypes } from "@/lib/contracts/expenses";
import s from "./receipts.module.css";
export const receiptEndpoint = "/api/v1/expenses/receipts";
type FileData = { pdf: boolean; url: string; name: string; size: number };
export function sizeText(size: number) {
  return size >= 1048576
    ? (size / 1048576).toFixed(1) + " MB"
    : Math.ceil(size / 1024) + " KB";
}
async function fetchFile(id: string, signal: AbortSignal) {
  const res = await fetch(receiptEndpoint + "?id=" + id, {
    cache: "no-store",
    signal: AbortSignal.any([signal, AbortSignal.timeout(20000)]),
  });
  if (res.status === 401) redirectAfterSessionEnd("/access-check");
  if (res.status === 404) throw new Error("missing");
  if (!res.ok || !receiptTypes.includes(res.headers.get("Content-Type") ?? ""))
    throw new Error("unavailable");
  const name = decodeURIComponent(
    res.headers.get("X-Receipt-Name") ?? "receipt",
  );
  const blob = await res.blob();
  return {
    pdf: blob.type === "application/pdf",
    url: URL.createObjectURL(blob),
    name,
    size: blob.size,
  };
}
export function useReceiptActions(id: string, title: string) {
  const [open, show] = useState(false);
  const [error, fail] = useState("");
  const [busy, working] = useState(false);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), [id]);
  async function download() {
    if (busy) return;
    const controller = new AbortController();
    active.current = controller;
    working(true);
    fail("");
    try {
      const file = await fetchFile(id, controller.signal);
      setTimeout(() => URL.revokeObjectURL(file.url), 60000);
      if (controller.signal.aborted) return;
      const link = document.createElement("a");
      link.href = file.url;
      link.download = file.name;
      link.click();
    } catch (e) {
      if (!controller.signal.aborted)
        fail(
          e instanceof Error && e.message === "missing"
            ? "Receipt no longer available."
            : "Couldn’t download the receipt. Please try again.",
        );
    } finally {
      working(false);
    }
  }
  function preview() {
    fail("");
    show(true);
  }
  const notification = error && (
    <div className={s.toast} role="alert">
      <span>{error}</span>
      <button type="button" onClick={download}>
        Retry
      </button>
      <button type="button" aria-label="Dismiss" onClick={() => fail("")}>
        <X size={17} />
      </button>
    </div>
  );
  const overlay = open ? (
    <Dialog.Root open onOpenChange={show}>
      <Dialog.Portal>
        <Dialog.Overlay className={s.scrim} />
        <Dialog.Content className={s.viewer}>
          <header>
            <div className="min-w-0">
              <Dialog.Title>Receipt Preview</Dialog.Title>
              <Dialog.Description className="truncate" title={title}>
                {title || "New expense"}
              </Dialog.Description>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={download}
              className={s.download}
              aria-label="Download receipt"
            >
              <Download size={19} />
              <span>Download</span>
            </button>
            <Dialog.Close aria-label="Close receipt preview">
              <X size={21} />
            </Dialog.Close>
          </header>
          <ReceiptFile id={id} key={id}>
            {(file) =>
              file.pdf ? (
                <PdfPreview url={file.url} name={file.name} />
              ) : (
                <Canvas file={file} />
              )
            }
          </ReceiptFile>
          {notification}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  ) : (
    notification
  );
  return { preview, download, overlay, busy };
}
function ReceiptFile({
  id,
  children,
}: {
  id: string;
  children: (file: FileData) => ReactNode;
}) {
  const [file, set] = useState<FileData>();
  const [error, fail] = useState("");
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let url: string | undefined;
    fetchFile(id, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) {
          URL.revokeObjectURL(data.url);
          return;
        }
        url = data.url;
        set(data);
      })
      .catch((e) => {
        if (!controller.signal.aborted)
          fail(
            e.message === "missing"
              ? "Receipt no longer available."
              : "We couldn’t load this receipt.",
          );
      });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [id, attempt]);
  if (error)
    return (
      <div role="alert" className={s.feedback}>
        <FileWarning size={20} />
        {error}
        <button
          type="button"
          onClick={() => {
            fail("");
            retry(attempt + 1);
          }}
        >
          Retry
        </button>
      </div>
    );
  if (!file)
    return (
      <div role="status" className={s.feedback}>
        <LoaderCircle className="animate-spin" size={19} />
        Loading receipt…
      </div>
    );
  return children(file);
}

export function ReceiptIcon({ id, title }: { id: string; title: string }) {
  const { preview, overlay } = useReceiptActions(id, title);
  return (
    <>
      <button
        type="button"
        title="View Receipt"
        aria-label={"View receipt for " + title}
        className={s.icon}
        onClick={preview}
      >
        <Paperclip size={16} />
      </button>
      {overlay}
    </>
  );
}
function PdfBadge() {
  return (
    <span className="flex flex-col items-center gap-1 text-sm font-semibold text-primary">
      <FileText aria-hidden size={32} />
      PDF
    </span>
  );
}
export function ReceiptCard({
  id,
  title,
  saved = true,
  children,
}: {
  id: string;
  title: string;
  saved?: boolean;
  children?: ReactNode;
}) {
  const { preview, download, busy, overlay } = useReceiptActions(id, title);
  return (
    <div className={s.card}>
      <ReceiptFile key={id} id={id}>
        {(file) => (
          <>
            <button
              type="button"
              className={s.thumb}
              onClick={preview}
              aria-label="Preview receipt"
            >
              {file.pdf ? (
                <PdfBadge />
              ) : (
                <Image
                  unoptimized
                  src={file.url}
                  alt=""
                  fill
                  className="object-contain"
                />
              )}
            </button>
            <div className="min-w-0 flex-1">
              <strong>{file.name}</strong>
              <p className="mt-1 text-xs text-muted-foreground">
                {sizeText(file.size)} ·{" "}
                {saved ? "Saved receipt" : "Receipt uploaded"}
              </p>
              <div className={s.actions}>
                <button type="button" onClick={preview}>
                  <Eye size={16} />
                  {file.pdf
                    ? "Preview PDF"
                    : children
                      ? "Preview"
                      : "View Receipt"}
                </button>
                {saved && (
                  <button type="button" disabled={busy} onClick={download}>
                    <Download size={16} />
                    Download
                  </button>
                )}
              </div>
            </div>
          </>
        )}
      </ReceiptFile>
      {children}
      {overlay}
    </div>
  );
}

type Point = { x: number; y: number };
const origin = { x: 0, y: 0 };
function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
function Canvas({ file }: { file: FileData }) {
  const area = useRef<HTMLDivElement>(null);
  const [size, measure] = useState({ w: 0, h: 0 });
  const [angle, rotate] = useState(0);
  const [scale, zoom] = useState(1);
  const [offset, pan] = useState(origin);
  const pointers = useRef(new Map<number, Point>());
  const lastTap = useRef(0);
  const tap = useRef<Point | null>(null);
  useEffect(() => {
    const node = area.current!;
    const observer = new ResizeObserver(() => {
      measure({ w: node.clientWidth, h: node.clientHeight });
      pan(origin);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  function adjust(value: number) {
    const next = Math.min(5, Math.max(1, value));
    zoom(next);
    if (next === 1) pan(origin);
  }
  function move(e: PointerEvent) {
    const active = pointers.current;
    const previous = active.get(e.pointerId);
    if (!previous) return;
    const next = { x: e.clientX, y: e.clientY };
    active.set(e.pointerId, next);
    if (tap.current && distance(tap.current, next) > 6) tap.current = null;
    if (active.size === 2) {
      const other = [...active.values()].find((p) => p !== next)!;
      adjust(
        (scale * distance(next, other)) /
          Math.max(1, distance(previous, other)),
      );
    } else if (scale > 1) {
      pan((p) => ({
        x: p.x + next.x - previous.x,
        y: p.y + next.y - previous.y,
      }));
    }
  }
  function finish(e: PointerEvent) {
    pointers.current.delete(e.pointerId);
    if (e.type === "pointerup" && tap.current) {
      const now = Date.now();
      if (now - lastTap.current < 320) {
        adjust(scale > 1 ? 1 : 2);
        lastTap.current = 0;
      } else lastTap.current = now;
    }
    tap.current = null;
  }
  const limit = (value: number, dim: number) =>
    Math.sign(value) * Math.min(Math.abs(value), (dim * (scale - 1)) / 2);
  const turned = angle % 180 !== 0;
  return (
    <>
      <div
        className={s.canvas}
        ref={area}
        data-zoom={scale > 1}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          const p = { x: e.clientX, y: e.clientY };
          pointers.current.set(e.pointerId, p);
          tap.current = pointers.current.size === 1 ? p : null;
        }}
        onPointerMove={move}
        onPointerUp={finish}
        onPointerCancel={finish}
        tabIndex={0}
        aria-label="Receipt image. Use arrow keys to pan when zoomed."
        onKeyDown={(e) => {
          if (scale === 1 || !e.key.startsWith("Arrow")) return;
          e.preventDefault();
          pan({
            x:
              limit(offset.x, size.w) +
              (e.key === "ArrowLeft" ? 40 : e.key === "ArrowRight" ? -40 : 0),
            y:
              limit(offset.y, size.h) +
              (e.key === "ArrowUp" ? 40 : e.key === "ArrowDown" ? -40 : 0),
          });
        }}
      >
        <div
          style={{
            width: turned ? size.h : size.w,
            height: turned ? size.w : size.h,
            transform:
              "translate(" +
              limit(offset.x, size.w) +
              "px," +
              limit(offset.y, size.h) +
              "px) rotate(" +
              angle +
              "deg) scale(" +
              scale +
              ")",
          }}
        >
          <Image
            unoptimized
            fill
            alt="Expense receipt"
            src={file.url}
            draggable={false}
            className="object-contain"
          />
        </div>
      </div>
      <footer>
        <p className="truncate" title={file.name}>
          {file.name} · {sizeText(file.size)}
        </p>
        <div className={s.controls}>
          <button
            type="button"
            aria-label="Zoom out"
            disabled={scale <= 1}
            onClick={() => adjust(scale - 0.25)}
          >
            <ZoomOut />
          </button>
          <span>{Math.round(scale * 100)}%</span>
          <button
            type="button"
            aria-label="Zoom in"
            disabled={scale >= 5}
            onClick={() => adjust(scale + 0.25)}
          >
            <ZoomIn />
          </button>
          <button
            type="button"
            aria-label="Fit to screen"
            title="Fit to screen"
            onClick={() => adjust(1)}
          >
            <Maximize />
          </button>
          <button
            type="button"
            aria-label="Rotate image"
            onClick={() => {
              rotate((angle + 90) % 360);
              pan(origin);
            }}
          >
            <RotateCw />
          </button>
          <button
            type="button"
            aria-label="Reset view"
            onClick={() => {
              adjust(1);
              rotate(0);
            }}
          >
            <RotateCcw />
          </button>
        </div>
      </footer>
    </>
  );
}
