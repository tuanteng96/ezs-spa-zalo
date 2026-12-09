import React, { useEffect, useId, useRef } from "react";
import { CalendarDaysIcon, ChevronRightIcon, QrCodeIcon, UserGroupIcon, XMarkIcon } from "@heroicons/react/24/outline";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { Sheet } from "zmp-ui";
import { classFlags } from "../pages/class-booking/rules";

export function bookingMode(config, search, state) {
  const flags = classFlags(config);
  const params = new URLSearchParams(search);

  if (!flags.classes || params.get("kind") === "service" || params.has("Type") || state?.formState?.ID) {
    return "service";
  }
  const fromService = params.has("initialValues") || state?.formState?.Roots?.some((root) => root.ID);
  if (flags.classOnly && (!flags.checkIn || fromService)) return "class";
  return "choices";
}

export default function BookingChoicesSheet({ visible, config, search, state, onClose, replace, onBookClass, classBookingCheck }) {
  const content = useRef(null);
  const id = useId();
  const flags = classFlags(config);
  const serviceSearch = new URLSearchParams(search);
  serviceSearch.set("kind", "service");
  const choices = [
    !flags.classOnly && {
      key: "service",
      title: "Đặt lịch dịch vụ",
      description: "Chọn dịch vụ và khung giờ phù hợp",
      path: `/booking?${serviceSearch}`,
      icon: CalendarDaysIcon,
    },
    {
      key: "class",
      title: "Đặt lịch theo lớp",
      description: "Chọn buổi học theo thẻ liệu trình",
      path: "/class-booking",
      icon: UserGroupIcon,
    },
    flags.checkIn && {
      key: "checkin",
      title: "Check-in lớp học",
      description: "Quét mã QR cho lớp học hôm nay",
      path: "/class-booking/checkin",
      icon: QrCodeIcon,
    },
  ].filter(Boolean);

  useEffect(() => {
    if (!visible) return;
    const trigger = document.activeElement;
    let innerFrame;
    const frame = requestAnimationFrame(() => {
      innerFrame = requestAnimationFrame(() => content.current?.querySelector("a")?.focus());
    });
    return () => {
      cancelAnimationFrame(frame);
      if (innerFrame) cancelAnimationFrame(innerFrame);
      if (trigger?.isConnected && content.current?.contains(document.activeElement)) trigger.focus();
    };
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    const handleKey = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onClose();
        return;
      }
      if (event.key !== "Tab") return;
      const actions = content.current?.querySelectorAll("a, button");
      if (!actions?.length) return;
      const first = actions[0];
      const last = actions[actions.length - 1];
      const boundary = event.shiftKey ? first : last;
      if (!content.current.contains(event.target) || event.target === boundary) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    };
    document.addEventListener("keydown", handleKey, true);
    return () => document.removeEventListener("keydown", handleKey, true);
  }, [onClose, visible]);

  return createPortal(
    <Sheet visible={visible} autoHeight onClose={onClose} zIndex={10000}>
      <div ref={content} role="dialog" aria-modal="true" aria-labelledby={`${id}-title`}
        className="mx-auto w-full max-w-lg overflow-y-auto px-4 pb-5 text-gray-900 sm:px-6">
        <div className="mb-3 flex min-h-[44px] items-center justify-between gap-4">
          <h2 id={`${id}-title`} className="text-[22px] font-semibold leading-7 tracking-tight">Đặt lịch</h2>
          <button type="button" aria-label="Đóng" onClick={onClose}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-gray-800 hover:bg-gray-100 active:bg-gray-200 focus-visible:ring-2 focus-visible:ring-gray-700">
            <XMarkIcon className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <ul className="space-y-2.5">
          {choices.map(({ key, title, description, path, icon: Icon }) => (
            <li key={key}>
              <Link to={path} state={state} replace={replace}
                aria-disabled={key === "class" && classBookingCheck?.loading ? true : undefined}
                onClick={key === "class" && onBookClass ? (event) => {
                  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                  event.preventDefault();
                  onBookClass();
                } : undefined}
                aria-labelledby={`${id}-${key}`} aria-describedby={`${id}-${key}-description`}
                className="flex min-h-[72px] items-center gap-3 rounded-xl border border-gray-300 bg-white p-3 hover:border-gray-400 hover:bg-gray-100 active:bg-gray-200 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gray-700">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-app/20">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span id={`${id}-${key}`} className="block text-base font-semibold leading-5">{title}</span>
                  <span id={`${id}-${key}-description`} className="mt-1 block text-sm leading-5 text-gray-700">
                    {key === "class" && classBookingCheck?.loading
                      ? <span role="status">Đang kiểm tra thẻ liệu trình…</span>
                      : description}
                  </span>
                </span>
                <ChevronRightIcon className="h-4 w-4 shrink-0 text-gray-700" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
        {classBookingCheck?.error && (
          <p role="alert" className="mt-3 rounded-lg bg-gray-100 px-3 py-2 text-sm text-gray-900">
            {classBookingCheck.error}
          </p>
        )}
      </div>
    </Sheet>,
    document.body,
  );
}
