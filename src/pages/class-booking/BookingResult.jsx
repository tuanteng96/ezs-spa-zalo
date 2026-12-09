import React, { useEffect, useId, useRef } from "react";
import { Link } from "react-router-dom";
import {
  CalendarDaysIcon,
  CheckIcon,
  ClockIcon,
  ExclamationTriangleIcon,
  MapPinIcon,
  TicketIcon,
  UserIcon,
} from "@heroicons/react/24/outline";

export default function BookingResult({ result, onBookAgain }) {
  const titleId = useId();
  const heading = useRef(null);
  const { summary, cardUpdatePending, pendingCoach, warning } = result;
  const details = [
    {
      label: "Thời gian",
      value: `${summary.start} – ${summary.end}`,
      hint: summary.date,
      icon: ClockIcon,
    },
    { label: "Cơ sở", value: summary.stock, icon: MapPinIcon },
    { label: "Thẻ liệu trình", value: summary.card, icon: TicketIcon },
    { label: "HLV yêu cầu", value: pendingCoach, hint: "Chờ cơ sở xác nhận", icon: UserIcon },
  ].filter(({ value }) => Boolean(value));

  useEffect(() => {
    heading.current?.focus();
  }, []);

  return (
    <section aria-labelledby={titleId} className="mx-auto max-w-lg px-4 pb-8 pt-7 text-gray-900 sm:px-6">
      <div className="mb-5 flex flex-col items-center text-center">
        <div className="mb-3 grid h-14 w-14 place-items-center rounded-full bg-[#e9f7ef] text-[#186645]">
          <CheckIcon className="h-7 w-7" aria-hidden="true" />
        </div>
        <h2 id={titleId} ref={heading} tabIndex={-1}
          className="scroll-mt-16 text-[24px] font-bold leading-8 tracking-tight focus:outline-none">
          {cardUpdatePending ? "Đã ghi nhận lịch học" : "Đặt lịch thành công"}
        </h2>
      </div>

      {(cardUpdatePending || warning) && (
        <div role="note" className="mb-4 flex items-start gap-2.5 rounded-xl bg-[#fff4df] px-3.5 py-3 text-sm leading-5 text-[#704515]">
          <ExclamationTriangleIcon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          {cardUpdatePending ? (
            <div className="min-w-0">
              <div className="font-semibold">Chưa cập nhật thẻ liệu trình</div>
              <p className="mt-1 !mb-0">Vui lòng liên hệ cơ sở để được hỗ trợ cập nhật thẻ.</p>
            </div>
          ) : <p className="!mb-0">{warning}</p>}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        <h3 className="break-words border-b border-gray-200 bg-gray-100 px-4 py-3 text-lg font-semibold leading-6">
          {summary.title}
        </h3>
        <dl className="divide-y divide-gray-200 px-4">
          {details.map(({ label, value, hint, icon: Icon }) => (
            <div key={label} className="flex items-start gap-3 py-3">
              <Icon className="mt-0.5 h-5 w-5 shrink-0 text-gray-700" aria-hidden="true" />
              <div className="min-w-0">
                <dt className="text-xs font-medium leading-4 text-gray-700">{label}</dt>
                <dd className="mt-0.5 break-words text-sm font-semibold leading-5 tabular-nums">
                  <span>{value}</span>
                  {hint && <span className="mt-0.5 block font-normal text-gray-700">{hint}</span>}
                </dd>
              </div>
            </div>
          ))}
        </dl>
      </div>

      <div className="mt-5 grid gap-2.5">
        <Link to="/class-booking/history"
          className="flex min-h-[48px] items-center justify-center gap-2 rounded-lg border border-app bg-white px-4 py-2.5 font-semibold text-gray-900 hover:bg-app/10 active:bg-app/20 focus-visible:ring-2 focus-visible:ring-gray-700">
          <CalendarDaysIcon className="h-5 w-5" aria-hidden="true" />
          Xem lịch học
        </Link>
        <button type="button" onClick={onBookAgain}
          className="min-h-[48px] rounded-lg border border-gray-300 bg-white px-4 py-2.5 font-semibold hover:bg-gray-100 active:bg-gray-200 focus-visible:ring-2 focus-visible:ring-gray-700">
          Đặt lịch tiếp
        </button>
      </div>
    </section>
  );
}
