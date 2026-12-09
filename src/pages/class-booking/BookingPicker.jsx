import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { CheckIcon, XMarkIcon } from "@heroicons/react/24/outline";
import { Sheet } from "zmp-ui";
import { sameId } from "./rules";

export default function BookingPicker({ items, selected, onChoose, onClose, loading, error, onRetry }) {
  const content = useRef(null);
  const title = "Thẻ liệu trình của bạn";

  useEffect(() => {
    const trigger = document.activeElement;
    let focusFrame;
    const openFrame = requestAnimationFrame(() => {
      focusFrame = requestAnimationFrame(() => content.current?.querySelector("button")?.focus());
    });
    return () => {
      cancelAnimationFrame(openFrame);
      if (focusFrame) cancelAnimationFrame(focusFrame);
      if (trigger?.isConnected) trigger.focus();
    };
  }, []);

  return createPortal(
    <Sheet visible height="60%" zIndex={10000} onClose={onClose}>
      <div ref={content} role="dialog" aria-modal="true" aria-label={title}
        className="flex min-h-0 flex-1 flex-col text-[#25292d]"
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.stopPropagation();
            onClose();
          }
          if (event.key !== "Tab") return;
          const controls = content.current.querySelectorAll("button:not(:disabled)");
          const first = controls[0];
          const last = controls[controls.length - 1];
          if (event.target === (event.shiftKey ? first : last)) {
            event.preventDefault();
            (event.shiftKey ? last : first)?.focus();
          }
        }}>
        <header className="flex items-center justify-between gap-2 border-b border-gray-200 px-4 pb-2">
          <h2 className="font-semibold">{title}</h2>
          <button type="button" aria-label="Đóng" onClick={onClose}
            className="grid h-11 w-11 shrink-0 place-items-center rounded focus-visible:ring-2 focus-visible:ring-app">
            <XMarkIcon className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {loading ? <p className="p-4" role="status">Đang tải thẻ liệu trình…</p>
            : error ? (
              <div className="p-4">
                <p role="alert">Không tải được thẻ liệu trình.</p>
                <button type="button" className="min-h-[44px] text-[#1976d2] underline" onClick={onRetry}>Thử lại</button>
              </div>
            ) : items.length ? (
              <ul className="divide-y divide-dashed divide-gray-200">
                {items.map((item) => {
                  const id = item.OS.ID;
                  const active = sameId(id, selected);
                  const name = item.Prod?.Title || item.OS.OrderTitle;
                  const details = item.ClassList.map((entry) => entry.Title).filter(Boolean).join(", ");
                  return (
                    <li key={id}>
                      <button type="button" aria-pressed={active} onClick={() => onChoose(item)}
                        className={`flex min-h-[48px] w-full items-center justify-between gap-3 px-4 py-3 text-left focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-app ${active ? "text-app" : ""}`}>
                        <span className="min-w-0 break-words">
                          <span className="block font-medium">{name}</span>
                          {details && <span className="mt-1 block text-sm text-gray-700">{details}</span>}
                        </span>
                        {active && <CheckIcon className="h-5 w-5 shrink-0" aria-hidden="true" />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : <p className="p-4">Bạn chưa có thẻ liệu trình dùng để đặt lớp.</p>}
        </div>
      </div>
    </Sheet>,
    document.body,
  );
}
