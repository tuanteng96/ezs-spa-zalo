import { GiftIcon } from "@heroicons/react/24/outline";
import clsx from "clsx";
import React from "react";
import { useLayout } from "../../layout/LayoutProvider";

export default function ReviewStaffGift({ quantity, onChange, disabled }) {
  const { GlobalConfig } = useLayout();
  const config = GlobalConfig?.Admin;
  const configuredQuantities = config?.Tang_qua_nhan_vien_sl;
  if (!config?.Tang_qua_nhan_vien || typeof configuredQuantities !== "string") {
    return null;
  }

  const quantities = [...new Set(
    configuredQuantities.split(",").map(Number).filter(
      (value) => Number.isSafeInteger(value) && value > 0
    )
  )];
  if (!quantities.length) return null;

  return (
    <div className="mt-4 border-t pt-3 text-left" role="group" aria-label="Tặng quà nhân viên">
      <div className="mb-2 text-sm font-semibold">
        Tặng quà nhân viên
      </div>
      <div className="flex flex-wrap gap-2">
        {quantities.map((option) => (
          <button
            key={option}
            type="button"
            disabled={disabled}
            aria-pressed={quantity === option}
            className={clsx(
              "inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border px-3 text-sm font-medium text-gray-900 touch-manipulation focus-visible:ring-2 focus-visible:ring-gray-700 disabled:opacity-60",
              quantity === option
                ? "border-app bg-app/20"
                : "border-gray-300 bg-white hover:bg-gray-100"
            )}
            onClick={() => onChange(quantity === option ? null : option)}
          >
            <GiftIcon className="h-4 w-4" aria-hidden="true" />
            {option} gift
          </button>
        ))}
      </div>
    </div>
  );
}
