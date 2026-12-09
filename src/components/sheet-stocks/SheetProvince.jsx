import clsx from "clsx";
import React, { useState } from "react";
import { createPortal } from "react-dom";
import { Icon, Select, Sheet } from "zmp-ui";
import { useLayout } from "../../layout/LayoutProvider";

const { Option } = Select;

const SheetProvince = ({ onChange, active, open, onHide, StocksHide, stocks }) => {
  const { CurrentStocks, onSaveStocks, actionStocksVisible, onHideActionStocks, Stocks } = useLayout();
  const [province, setProvince] = useState("");
  const [district, setDistrict] = useState("");
  const visible = open ?? actionStocksVisible;
  const close = onHide || onHideActionStocks;
  const selected = active ?? (onChange ? undefined : CurrentStocks?.ID);

  const hiddenIds = new Set(
    (Array.isArray(StocksHide) ? StocksHide : String(StocksHide ?? "").split(/[^0-9]+/)).map(String),
  );
  const available = (stocks ?? Stocks ?? []).filter(
    (stock) => !hiddenIds.has(String(stock.ID)),
  ).map((stock) => {
    if (!stock.DescSEO) return stock;
    try {
      const place = JSON.parse(stock.DescSEO)?.place;
      if (!Array.isArray(place)) return stock;
      return {
        ...stock,
        Province: place.find((item) => item.Parentid > 0) ?? stock.Province,
        District: place.find((item) => !item.Parentid) ?? stock.District,
      };
    } catch {
      return stock;
    }
  }).sort((a, b) => Number(a.Province?.Parentid || 0) - Number(b.Province?.Parentid || 0));

  const provinces = new Map();
  const districts = new Map();
  const results = available.filter((stock) => {
    const provinceId = stock.Province?.Parentid;
    if (provinceId && stock.Province.Title) provinces.set(String(provinceId), stock.Province.Title);
    if (province && String(provinceId) !== province) return false;
    const districtId = stock.District?.ID;
    if (districtId && stock.District.Title) districts.set(String(districtId), stock.District.Title);
    return !district || String(districtId) === district;
  });

  return createPortal(
    <Sheet className="bg-white" mask autoHeight visible={visible} onClose={close} swipeToClose>
      <div className="flex h-full max-h-[60vh] flex-col" role="dialog" aria-modal="true" aria-label="Chọn cơ sở gần bạn"
        onKeyDown={(event) => {
          if (event.key === "Escape" && !event.defaultPrevented) close();
        }}>
        <div className="flex h-12 shrink-0 items-center justify-center px-4">
          Chọn cơ sở gần bạn ?
        </div>
        <div className="mt-3 grid shrink-0 grid-cols-2 gap-4 px-4 pb-4">
          <Select placeholder="Chọn tỉnh / thành phố" label="Tỉnh / Thành phố"
            onChange={(value) => { setProvince(value); setDistrict(""); }} value={province}
            closeOnSelect className="select-not-label">
            {[...provinces].map(([id, title]) => <Option key={id} value={id} title={title} />)}
          </Select>
          <Select placeholder="Chọn quận / huyện" label="Quận / Huyện"
            onChange={setDistrict} value={district} closeOnSelect className="select-not-label"
            disabled={!province || !districts.size}>
            {[...districts].map(([id, title]) => <Option key={id} value={id} title={title} />)}
          </Select>
        </div>
        <div className="min-h-0 grow overflow-auto overscroll-contain px-4">
          {results.length ? results.map((item) => {
            const isSelected = String(item.ID) === String(selected);
            return (
              <button type="button" aria-pressed={isSelected}
                className={clsx("relative mb-4 block w-full rounded-lg border text-left capitalize focus-visible:ring-2 focus-visible:ring-app",
                  isSelected ? "border-app py-4 pl-4 pr-14 text-app" : "border-[#b9bdc1] p-4")}
                key={item.ID} onClick={() => (onChange || onSaveStocks)(item)}>
                <span className="mb-1 block break-words text-[16px] font-semibold">{item.Title}</span>
                {item.Desc && <span className="block break-words font-light text-muted">{item.Desc}</span>}
                {isSelected && (
                  <span className="absolute right-4 top-1/2 -translate-y-1/2" aria-hidden="true">
                    <Icon icon="zi-check" />
                  </span>
                )}
              </button>
            );
          }) : <p role="status">Không tìm thấy cơ sở phù hợp.</p>}
        </div>
        <button type="button"
          className="h-14 shrink-0 border-t border-separator px-4 text-center font-semibold text-danger focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-app"
          onClick={close}>Đóng</button>
      </div>
    </Sheet>,
    document.body,
  );
};

export { SheetProvince };
