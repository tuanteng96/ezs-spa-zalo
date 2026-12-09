import React, { useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckIcon, MagnifyingGlassIcon, XMarkIcon } from "@heroicons/react/24/outline";
import moment from "moment";
import { NavLink, Navigate, useLocation, useNavigate } from "react-router-dom";
import PullToRefresh from "react-simple-pull-to-refresh";
import { Button, DatePicker, Icon, Modal, Page, Text } from "zmp-ui";
import { scanQRCode } from "zmp-sdk";
import ClassBookingAPI, { classCardEligibility } from "../../api/class-booking.api";
import { useLayout } from "../../layout/LayoutProvider";
import { bookClass, cancelClass, checkInClass, loadClassBans } from "./actions";
import { SheetProvince } from "../../components/sheet-stocks/SheetProvince";
import { formatArray } from "../../utils/formatArray";
import BookingPicker from "./BookingPicker";
import BookingResult from "./BookingResult";
import {
  attendees, bookingDate, buildSlots, canCancel, cardAllowsDate, classFlags, dayRange,
  endOfBooking, findAttendee, parseCheckInCode, sameId, slotRestriction,
} from "./rules";

const button = "min-h-[44px] rounded-lg px-3 py-2 text-sm font-semibold focus-visible:ring-2 focus-visible:ring-gray-700 disabled:opacity-50";
const secondary = `${button} border border-gray-300 bg-white text-gray-900`;
const field = "mt-1 min-h-[44px] w-full min-w-0 rounded-sm border bg-white px-3 text-sm focus-visible:ring-2 focus-visible:ring-app";
const pageSize = 20;
const bookingSection = "border-b bg-white p-3 last:border-b-0";
const bookingHeading = "mb-3 text-sm font-semibold uppercase";
const bookingLink = "block text-left text-primary underline focus-visible:ring-2 focus-visible:ring-app";
const dateChoice = "min-h-[44px] min-w-0 rounded-sm px-1.5 py-3 text-center text-[15px] leading-5 focus-visible:ring-2 focus-visible:ring-app disabled:opacity-60";
const slotChoice = "flex min-h-[40px] min-w-0 flex-col items-center justify-center rounded-sm border px-1 py-1 text-center text-[13px] font-semibold leading-4 tabular-nums focus-visible:ring-2 focus-visible:ring-app";
const selectedDateChoice = "bg-app text-white";
const availableDateChoice = "bg-[rgba(77,89,149,0.06)] text-[#767a7f]";

function ClassPage({ title, children, fullWidth = false, background = "bg-white" }) {
  const navigate = useNavigate();
  const { state } = useLocation();

  return (
    <Page className={`page !pb-safe-bottom ${background}`} hideScrollbar>
      <header className="navbar fixed inset-x-0 top-0 z-[999] flex items-center justify-between border-b bg-white">
        <div className="relative flex h-full min-w-0 flex-1 items-center pl-10">
          <button
            type="button"
            aria-label="Quay lại"
            onClick={() => state?.prevState ? navigate(state.prevState) : window.history.state?.idx > 0 ? navigate(-1) : navigate("/")}
            className="absolute left-0 flex h-full w-10 items-center justify-center focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-app"
          >
            <Icon icon="zi-chevron-left-header" className="text-app" aria-hidden="true" />
          </button>
          <h1 className="min-w-0 truncate">
            <Text.Title className="text-app">{title}</Text.Title>
          </h1>
        </div>
      </header>
      <main className={fullWidth ? undefined : "mx-auto max-w-xl space-y-4 px-4 pb-8 pt-4"}>
        {children}
      </main>
    </Page>
  );
}

function BookingForm({ member, token, config, stocks, currentStock }) {
  const cache = useQueryClient();
  const formId = useId();
  const busy = useRef(false);
  const dateTrigger = useRef(null);
  const dateDraft = useRef("");
  const [picker, setPicker] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  const [stockId, setStockId] = useState(null);
  const [cardId, setCardId] = useState(null);
  const [date, setDate] = useState("");
  const [slotKey, setSlotKey] = useState("");
  const [coachId, setCoachId] = useState("");
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const today = bookingDate();
  const tomorrow = moment(today).add(1, "day").format("YYYY-MM-DD");
  const customDate = date && date !== today && date !== tomorrow;
  const stock = stocks.find((item) => sameId(item.ID, stockId ?? config?.Stocksclassactive))
    ?? (stockId == null ? stocks.find((item) => sameId(item.ID, currentStock?.ID)) : null);
  const cards = useQuery({
    queryKey: ["ClassCards", member.ID, today],
    queryFn: async () => (await ClassBookingAPI.cards(member.ID, today, token)).lst?.filter((item) => item.OS?.ID && item.ClassList?.length) || [],
  });
  const card = cards.data?.find((item) => sameId(item.OS.ID, cardId))
    ?? (cardId == null && cards.data?.length === 1 ? cards.data[0] : null);
  const cardMax = card?.OS?.EndDate ? moment(card.OS.EndDate).format("YYYY-MM-DD") : undefined;
  const classIds = card?.ClassList.map((item) => item.ID) || [];

  const availability = useQuery({
    queryKey: ["ClassSlots", member.ID, stock?.ID, card?.OS?.ID, classIds, date],
    enabled: Boolean(stock && classIds.length && cardAllowsDate(card, date)),
    queryFn: async () => {
      const [classes, sessions, bans] = await Promise.all([
        ClassBookingAPI.classes(stock.ID, classIds, token),
        ClassBookingAPI.sessions({
          ...dayRange(date), StockID: [stock.ID], ProdIDs: [card.ProdID], Ps: 1000,
        }, token),
        loadClassBans(),
      ]);
      const applicable = (classes.Items || []).filter((item) => classIds.some((id) => sameId(id, item.ID)));
      return { groups: buildSlots(applicable, sessions.Items || [], date, member.ID), bans };
    },
  });
  const groups = availability.data?.groups || [];
  const expanded = groups.find(({ item }) => sameId(item.ID, expandedId));
  const selected = groups.flatMap((group) => group.slots).find((slot) => slot.key === slotKey);
  const coachOptions = useQuery({
    queryKey: ["ClassCoaches", stock?.ID, config?.Admin?.ten_nhom_hlv],
    enabled: Boolean(stock && Number(expanded?.item.MemberTotal) === 1),
    queryFn: async () => (await ClassBookingAPI.coaches(stock.ID, config?.Admin?.ten_nhom_hlv, token)).Items || [],
  });

  function clearSlot() {
    setSlotKey("");
    setCoachId("");
    setSearch("");
    setError("");
  }

  function changeDate(value) {
    setDate(value);
    clearSlot();
  }

  function chooseStock(item) {
    if (!sameId(item.ID, stock?.ID)) {
      setStockId(item.ID);
      changeDate("");
      setExpandedId(null);
    }
    setPicker(null);
  }

  async function submit(event) {
    event.preventDefault();
    if (busy.current) return;
    if (!stock || !card || !date || !selected) {
      setError(!stock ? "Vui lòng chọn cơ sở." : !card ? "Vui lòng chọn thẻ liệu trình."
        : !date ? "Vui lòng chọn thời gian." : "Vui lòng chọn lớp học và khung giờ.");
      return;
    }
    busy.current = true;
    setSaving(true);
    setError("");
    try {
      const booked = await bookClass({
        member, token, stock, card, slot: selected,
        coach: coachOptions.data?.find((item) => sameId(item.ID, coachId)),
        admin: config?.Admin,
      });
      setResult({
        ...booked,
        productId: card.ProdID,
        summary: {
          title: selected.item.Title,
          date: selected.start.format("DD/MM/YYYY"),
          start: selected.start.format("HH:mm"),
          end: endOfBooking(selected.start, selected.item.Minutes).format("HH:mm"),
          stock: stock.Title,
          card: card.Prod?.Title || card.OS.OrderTitle,
        },
      });
      await Promise.all([
        cache.invalidateQueries({ queryKey: ["ClassCards", member.ID] }),
        cache.invalidateQueries({ queryKey: ["ClassSlots", member.ID] }),
        cache.invalidateQueries({ queryKey: ["ClassMemberSessions", member.ID] }),
      ]);
    } catch (failure) {
      setError(failure.message || "Không thể đặt lịch. Vui lòng thử lại.");
      await availability.refetch().catch(() => { });
    } finally {
      setSaving(false);
      busy.current = false;
    }
  }

  const normalize = (value) => String(value || "").toLocaleLowerCase("vi")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
  const shownGroups = groups.filter(({ item }) => normalize(item.Title).includes(normalize(search.trim())));

  return (
    <ClassPage title="Đặt lịch theo lớp" fullWidth>
      {result ? (
        <BookingResult result={result} onBookAgain={() => {
          changeDate("");
          setExpandedId(null);
          setCardId(cards.data?.find((item) => sameId(item.ProdID, result.productId))?.OS.ID ?? null);
          setResult(null);
        }} />
      ) : (
        <form id={formId} className="pb-20" onSubmit={submit}>
          <fieldset disabled={saving}>
            <section className={`${bookingSection} pt-[18px]`}>
              <h2 className={bookingHeading}>1. Chọn cơ sở gần bạn</h2>
              {config?.APP?.ByProvince ? (
                <>
                  <p className="!mb-0 break-words">
                    {stock ? <>Bạn đang đặt lịch tại <strong className="pl-1.5 font-medium text-app">{stock.Title}</strong></>
                      : "Bạn chưa chọn cơ sở đặt lịch."}
                  </p>
                  <button type="button" className={`${bookingLink} mt-1.5`}
                    onClick={() => setPicker("stock")}>
                    {stock ? "Thay đổi cơ sở ?" : "Chọn cơ sở ?"}
                  </button>
                </>
              ) : stocks.length > 0 ? (
                <div className={stocks.length > 1 ? "grid grid-cols-2 gap-3" : "grid gap-3"}>
                  {stocks.map((item) => {
                    const active = sameId(item.ID, stock?.ID);
                    return (
                      <button key={item.ID} type="button" aria-pressed={active} onClick={() => chooseStock(item)}
                        className={`min-h-[44px] min-w-0 break-words rounded-sm p-3 text-center font-medium focus-visible:ring-2 focus-visible:ring-app ${active ? "bg-app text-white" : "bg-light"}`}>
                        {item.Title}
                      </button>
                    );
                  })}
                </div>
              ) : <p className="!mb-0">Không có cơ sở nhận đặt lịch.</p>}
            </section>

            <section className={bookingSection}>
              <h2 className={bookingHeading}>2. Chọn thẻ liệu trình</h2>
              <p className="!mb-0 break-words">
                {card ? <>Bạn đang chọn thẻ <strong className="font-medium text-app">
                  {card.Prod?.Title || card.OS.OrderTitle}
                  {Array.isArray(card.OSList) && ` (Còn ${card.OSList.length} buổi)`}
                </strong></> : cards.isLoading ? "Đang kiểm tra thẻ liệu trình…" : "Bạn chưa chọn thẻ liệu trình."}
              </p>
              <button type="button" className={`${bookingLink} mt-1.5`} onClick={() => {
                if (stock) setPicker("card");
                else setError("Vui lòng chọn cơ sở trước.");
              }}>
                {card ? "Thay đổi thẻ liệu trình ?" : "Chọn thẻ liệu trình ?"}
              </button>
            </section>

            <section className={bookingSection}>
              <h2 className={bookingHeading}>3. Chọn thời gian</h2>
              <div className="grid grid-cols-3 gap-3">
                {[{ value: today, title: "Hôm nay" }, { value: tomorrow, title: "Ngày mai" }].map(({ value, title }) => (
                  <button key={value} type="button" aria-pressed={date === value}
                    disabled={Boolean(cardMax && value > cardMax)}
                    onClick={() => changeDate(value)}
                    className={`${dateChoice} ${date === value ? selectedDateChoice : availableDateChoice}`}>
                    {title}
                  </button>
                ))}
                <button type="button" aria-pressed={Boolean(customDate)}
                  disabled={Boolean(cardMax && cardMax < today)}
                  className={`${dateChoice} ${customDate ? selectedDateChoice : availableDateChoice}`}
                  onClick={() => {
                    dateDraft.current = date || today;
                    dateTrigger.current?.click();
                  }}>
                  {customDate ? moment(date).format("DD/MM/YYYY") : "Ngày khác"}
                </button>
              </div>
              <div className="hidden">
                <DatePicker
                  value={moment(date || today).toDate()}
                  startDate={moment(today).toDate()}
                  endDate={cardMax ? moment(cardMax).toDate() : undefined}
                  title="Chọn ngày đặt lịch"
                  columnsFormat="DD-MM-YYYY"
                  mask
                  maskClosable
                  suffix={<span ref={dateTrigger} />}
                  onChange={(value) => { dateDraft.current = moment(value).format("YYYY-MM-DD"); }}
                  action={{ text: "Chọn", close: true, onClick: () => changeDate(dateDraft.current) }}
                />
              </div>
            </section>

            <section className={bookingSection}>
              <h2 className={bookingHeading}>4. Chọn lớp học</h2>
              {stock && card && date && (
                <div className="relative mb-3">
                  <MagnifyingGlassIcon className="pointer-events-none absolute left-3 top-1/2 z-10 h-5 w-5 -translate-y-1/2 text-gray-500" aria-hidden="true" />
                  <input type="search" name="classSearch" aria-label="Nhập tên lớp" placeholder="Nhập tên lớp ?"
                    spellCheck={false} value={search} onChange={(event) => setSearch(event.target.value)}
                    className="min-h-[44px] w-full rounded-sm border bg-white py-2 pl-10 pr-11 text-sm focus-visible:ring-2 focus-visible:ring-app" />
                  {search && (
                    <button type="button" aria-label="Xóa tên lớp" onClick={() => setSearch("")}
                      className="absolute inset-y-0 right-0 grid w-11 place-items-center focus-visible:ring-2 focus-visible:ring-app">
                      <XMarkIcon className="h-5 w-5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              )}
              {availability.isFetching && <p role="status">Đang tải lớp học…</p>}
              {availability.isError && (
                <button type="button" className={`${bookingLink} min-h-[44px]`} onClick={() => availability.refetch()}>Tải lại lớp học</button>
              )}
              {!stock || !card || !date ? <p className="text-sm text-gray-700">Chọn cơ sở, thẻ liệu trình và ngày để xem lớp học.</p>
                : !availability.isFetching && !availability.isError && !shownGroups.length && (
                  <p className="text-sm text-gray-700">Chưa tìm thấy lớp học phù hợp. Vui lòng thay đổi từ khóa, ngày hoặc thẻ liệu trình.</p>
                )}
              <div className="space-y-3">
                {shownGroups.map(({ item, slots }) => {
                  const isExpanded = sameId(item.ID, expandedId);
                  const panel = `class-slots-${item.ID}`;
                  return (
                    <div key={item.ID} className={`overflow-hidden rounded-sm border bg-white ${isExpanded ? "border-app" : ""}`}>
                      <h3>
                        <button type="button" aria-expanded={isExpanded} aria-controls={panel}
                          className={`flex min-h-[48px] w-full items-center justify-between gap-2 px-3 py-3.5 text-left font-semibold focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-app ${isExpanded ? "bg-app text-white" : "bg-light"}`}
                          onClick={() => {
                            if (isExpanded) return;
                            setExpandedId(item.ID);
                            setSlotKey("");
                            setCoachId("");
                            setError("");
                          }}>
                          <span className="min-w-0 break-words">{item.Title}</span>
                          {isExpanded && <CheckIcon className="h-5 w-5 shrink-0" aria-hidden="true" />}
                        </button>
                      </h3>
                      {isExpanded && (
                        <div id={panel} className="p-3">
                          <div className="grid grid-cols-2 gap-x-2 gap-y-2.5 min-[360px]:grid-cols-3">
                            {slots.map((slot) => {
                              const restriction = slotRestriction(slot, { admin: config?.Admin, stockId: stock.ID, bans: availability.data.bans });
                              const active = slotKey === slot.key;
                              const count = attendees(slot.session).length;
                              return (
                                <button key={slot.key} type="button" disabled={Boolean(restriction)} aria-pressed={active}
                                  className={`${slotChoice} ${active ? "border-app bg-app text-white" : restriction ? "bg-stripes text-muted" : "bg-white"}`}
                                  onClick={() => {
                                    setSlotKey(active ? "" : slot.key);
                                    setError("");
                                  }}>
                                  <span className="whitespace-nowrap">{slot.start.format("HH:mm")} - {endOfBooking(slot.start, item.Minutes).format("HH:mm")}</span>
                                  {restriction !== "Đã qua giờ đăng ký" && (restriction || count > 0) && (
                                    <span className="text-[11px] leading-3">{restriction || `(${count}/${item.MemberTotal})`}</span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                          {Number(item.MemberTotal) === 1 && (
                            <div className="mt-3">
                              <label className="block text-sm">
                                Huấn luyện viên
                                <select name="coach" className={field} value={coachId} disabled={coachOptions.isLoading}
                                  onChange={(event) => setCoachId(event.target.value)}>
                                  <option value="">{coachOptions.isLoading ? "Đang tải HLV…" : "Chọn huấn luyện viên"}</option>
                                  {(coachOptions.data || []).map((coach) => <option key={coach.ID} value={coach.ID}>{coach.FullName}</option>)}
                                </select>
                              </label>
                              {coachOptions.isError && (
                                <button type="button" className={`${bookingLink} min-h-[44px]`} onClick={() => coachOptions.refetch()}>Tải lại danh sách HLV</button>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          </fieldset>

          {createPortal(<div className="fixed inset-x-0 bottom-0 z-50 bg-white pb-safe-bottom">
            <div>
              {error && <p className="!mb-0 border-t border-gray-200 px-4 py-2 text-sm text-red-700" role="alert">{error}</p>}
              <button type="submit" form={formId} disabled={saving}
                className="h-12 w-full bg-app text-sm font-semibold uppercase text-white focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gray-700 disabled:opacity-70">
                {saving ? "Đang đặt lịch…" : "Đặt lịch ngay"}
              </button>
            </div>
          </div>, document.body)}
          {picker === "stock" && (
            <SheetProvince
              open
              active={stock?.ID}
              stocks={stocks}
              onHide={() => setPicker(null)}
              onChange={chooseStock}
            />
          )}
          {picker === "card" && <BookingPicker items={cards.data || []}
            selected={card?.OS.ID}
            loading={cards.isLoading}
            error={cards.isError}
            onRetry={() => cards.refetch()}
            onClose={() => setPicker(null)}
            onChoose={(item) => {
              setCardId(item.OS.ID);
              if (!cardAllowsDate(item, date)) setDate("");
              clearSlot();
              setPicker(null);
            }}
          />}
        </form>
      )}
    </ClassPage>
  );
}

function ClassHistory({ member, token, config, checkIn }) {
  const cache = useQueryClient();
  const busy = useRef(false);
  const [pending, setPending] = useState(null);
  const [confirmation, setConfirmation] = useState(null);
  const [message, setMessage] = useState(null);
  const today = bookingDate();
  const flags = classFlags(config);
  const eligibility = useQuery({
    ...classCardEligibility(member.ID, token),
    enabled: checkIn,
  });
  const canLoadSessions = !checkIn || eligibility.data === true;

  const sessions = useInfiniteQuery({
    queryKey: ["ClassMemberSessions", member.ID, today, checkIn],
    enabled: canLoadSessions,
    queryFn: ({ pageParam = 1 }) => ClassBookingAPI.sessions({
      MemberIDs: [member.ID],
      ...dayRange(today),
      BeginTo: checkIn ? dayRange(today).BeginTo : null,
      Pi: pageParam, Ps: pageSize,
    }, token),
    getNextPageParam: (last, pages) => {
      const count = pages.reduce((sum, page) => sum + (page.Items?.length || 0), 0);
      if (!last.Items?.length) return undefined;
      return Number.isFinite(Number(last.Total)) && last.Total != null
        ? count < Number(last.Total) ? pages.length + 1 : undefined
        : last.Items?.length === pageSize ? pages.length + 1 : undefined;
    },
  });
  const unique = new Map(sessions.data?.pages.flatMap((page) => (page.Items || []).map((item) => [String(item.ID), item])));
  const items = [...unique.values()].filter((item) => {
    const entry = findAttendee(item, member.ID);
    return !checkIn || (entry && !entry.Status);
  });
  const days = formatArray.groupbyDDHHMM(items.map((item) => ({
    ...item, timelineDate: moment(item.TimeBegin).format("YYYY-MM-DDTHH:mm:ss"),
  })), "timelineDate");

  async function run(session, type) {
    if (busy.current) return;
    busy.current = true;
    setPending(session.ID);
    setConfirmation(null);
    setMessage(null);
    try {
      let result;
      if (type === "checkin") {
        let scan;
        try {
          scan = await scanQRCode();
        } catch {
          throw new Error("Chưa quét được mã QR. Bạn có thể thử lại.");
        }
        const qr = parseCheckInCode(scan.content, window.SERVER || window.location.origin);
        result = await checkInClass({ session, member, token, qr, firebase: config?.APP?.Firebase });
        setMessage({ text: result.warning || (result.signAtDesk ? "Điểm danh thành công. Bạn có thể ký xác nhận tại quầy lễ tân." : "Điểm danh thành công.") });
      } else {
        result = await cancelClass({ session, member, token, admin: config?.Admin });
        setMessage({ text: result.warning || "Đã hủy lịch học." });
      }
    } catch (failure) {
      setMessage({ text: failure.message || "Không thể cập nhật lịch. Vui lòng thử lại.", error: true });
    } finally {
      await Promise.all([
        cache.invalidateQueries({ queryKey: ["ClassMemberSessions", member.ID] }),
        cache.invalidateQueries({ queryKey: ["ClassCards", member.ID] }),
        cache.invalidateQueries({ queryKey: ["ClassSlots", member.ID] }),
      ]);
      setPending(null);
      busy.current = false;
    }
  }

  const tabLink = ({ isActive }) => `zaui-tabs-tabbar-item !max-w-none border-b-2 text-center !text-sm focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary ${isActive ? "zaui-tabs-tabbar-item-active border-primary" : "border-transparent"}`;
  const loadError = checkIn && eligibility.isError
    ? { text: "Không kiểm tra được thẻ liệu trình.", retry: eligibility.refetch, loading: eligibility.isFetching }
    : sessions.isError
      ? { text: "Không tải được lịch học.", retry: sessions.refetch, loading: sessions.isFetching }
      : null;

  return (
    <ClassPage title={checkIn ? "Lịch học hôm nay" : "Quản lý lịch học"} fullWidth background="bg-light">
      {flags.checkIn && (
        <nav aria-label="Điều hướng lịch học" className="tab-scrollbar !h-auto">
          <div className="zaui-tabs-tabbar">
            <NavLink className={tabLink} to="/class-booking/history" end>Danh sách lịch học</NavLink>
            <NavLink className={tabLink} to="/class-booking/checkin" end>Check-in lớp</NavLink>
          </div>
        </nav>
      )}
      <PullToRefresh className="ezs-ptr" onRefresh={() => canLoadSessions ? sessions.refetch() : eligibility.refetch()}>
        <div className="mx-auto max-w-xl space-y-4 p-3">
          {loadError && (
            <div>
              <p role="alert" className="!mb-1">{loadError.text}</p>
              <button type="button" className={bookingLink} onClick={() => loadError.retry()} disabled={loadError.loading}>
                {loadError.loading ? "Đang tải…" : "Thử lại"}
              </button>
            </div>
          )}
          {message && <p role={message.error ? "alert" : "status"} className={message.error ? "text-red-700" : "text-gray-900"}>{message.text}</p>}
          {checkIn && eligibility.isLoading && <p role="status">Đang kiểm tra thẻ liệu trình…</p>}
          {checkIn && eligibility.data === false && <p>Bạn chưa có thẻ liệu trình để điểm danh lớp.</p>}
          {canLoadSessions && sessions.isLoading && <p role="status">Đang tải lịch học…</p>}
          {sessions.isSuccess && !items.length && !sessions.hasNextPage && (
            <p>{checkIn ? "Bạn không có lớp nào cần điểm danh hôm nay." : "Bạn chưa có lịch học sắp tới."}</p>
          )}
          {days.length > 0 && (
            <ul className="relative mt-3 space-y-6 pl-7 before:absolute before:bottom-0 before:left-2 before:top-0 before:border-l before:border-dashed before:border-[#cccbcd] before:content-['']">
              {days.map(({ day, dayFull, items: dayItems }) => (
                <li key={day} className="relative before:absolute before:-left-[24px] before:top-1.5 before:h-2.5 before:w-2.5 before:rounded-full before:bg-success before:content-['']">
                  <h2 className="text-sm font-medium text-[#087f70]">{moment(dayFull).format("DD-MM-YYYY")}</h2>
                  <ul className="mt-2 space-y-2">
                    {dayItems.map((item) => {
                      const entry = findAttendee(item, member.ID);
                      const time = moment(item.TimeBegin);
                      const end = endOfBooking(time, item.Class?.Minutes);
                      const arrived = entry?.Status === "DIEM_DANH_DEN";
                      const absent = entry?.Status === "DIEM_DANH_KHONG_DEN";
                      const details = [
                        ["Lớp học", item.Class?.Title || "Lớp học"],
                        ["Thời gian", `${time.format("HH:mm")} – ${end.format("HH:mm")} ${time.format("DD/MM/YYYY")}`],
                        ["Địa điểm thực hiện", item.Stock?.Title],
                        ["Huấn luyện viên", item.Teacher?.FullName || (item.Member?.UserRequest ? "Chờ cơ sở xác nhận" : "Chưa được xếp")],
                        ["Thẻ liệu trình", entry?.Os?.Title],
                      ];
                      return (
                        <li key={item.ID} className="rounded bg-white p-3">
                          <dl className="space-y-2.5 break-words">
                            {details.filter(([, value]) => value).map(([label, value]) => (
                              <div key={label}>
                                <dt className="leading-6 text-gray-700">{label}</dt>
                                <dd className="font-semibold">{value}</dd>
                              </div>
                            ))}
                            <div>
                              <dt className="leading-6 text-gray-700">Trạng thái</dt>
                              <dd className={`font-semibold ${arrived ? "text-[#087f70]" : absent ? "text-red-700" : "text-[#8a540e]"}`}>
                                {arrived ? "Đã điểm danh" : absent ? "Vắng mặt" : "Chưa điểm danh"}
                              </dd>
                            </div>
                          </dl>
                          {checkIn ? (
                            <Button htmlType="button" className="!mt-3 !h-auto !rounded !bg-app !px-3 !py-2 !text-gray-900"
                              loading={pending === item.ID} disabled={pending !== null} onClick={() => run(item, "checkin")}>
                              Quét QR điểm danh
                            </Button>
                          ) : canCancel(item, config?.Admin) && (
                            <div className="mt-3 flex flex-wrap gap-2">
                              <Button htmlType="button" className="!h-auto !rounded !bg-success !px-3 !py-2 text-white"
                                disabled={pending !== null} onClick={() => setConfirmation({ item, edit: true })}>
                                Thay đổi lịch
                              </Button>
                              <Button htmlType="button" className="!h-auto !rounded !bg-danger !px-3 !py-2 text-white"
                                loading={pending === item.ID} disabled={pending !== null}
                                onClick={() => setConfirmation({ item, edit: false })}>
                                Hủy lịch
                              </Button>
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </li>
              ))}
            </ul>
          )}
          {sessions.hasNextPage && (
            <button type="button" className={secondary} disabled={sessions.isFetching} onClick={() => sessions.fetchNextPage()}>
              {sessions.isFetchingNextPage ? "Đang tải…" : "Tải thêm lịch học"}
            </button>
          )}
        </div>
      </PullToRefresh>
      <Modal
        visible={Boolean(confirmation)}
        title={confirmation?.edit ? "Thay đổi lịch học" : "Hủy lịch học"}
        onClose={() => setConfirmation(null)}
        actions={[
          { text: "Đóng", close: true },
          { text: "Hủy lịch", highLight: true, onClick: () => confirmation && run(confirmation.item, "cancel") },
        ]}
        description={confirmation?.edit
          ? "Để đổi suất, hãy hủy lịch hiện tại rồi tạo lịch mới."
          : `Bạn muốn hủy lịch lớp ${confirmation?.item.Class?.Title || ""}?`}
      />
    </ClassPage>
  );
}

export default function ClassBookingPage() {
  const { Auth, AccessToken, GlobalConfig, Stocks, CurrentStocks } = useLayout();
  const { pathname } = useLocation();
  const flags = classFlags(GlobalConfig);
  const checkIn = pathname.endsWith("/checkin");
  const history = pathname.endsWith("/history");
  const hasMember = Number(Auth?.ID) > 0;
  const token = Auth?.token || AccessToken;
  const eligibility = useQuery({
    ...classCardEligibility(Auth?.ID, token),
    enabled: flags.classes && hasMember && !checkIn && !history,
    staleTime: 30_000,
  });
  if (!flags.classes || (checkIn && !flags.checkIn)) return <Navigate to="/" replace />;
  if (!hasMember) {
    return <ClassPage title="Lớp học"><p role="status">Đang tải thông tin hội viên…</p></ClassPage>;
  }

  if (checkIn || history) {
    return <ClassHistory key={`${Auth.ID}-${checkIn}`} member={Auth} token={token} config={GlobalConfig} checkIn={checkIn} />;
  }
  if (!eligibility.data) {
    return (
      <ClassPage title="Đặt lịch theo lớp">
        {eligibility.isLoading && <p role="status">Đang kiểm tra thẻ liệu trình…</p>}
        {eligibility.isError && (
          <div className="space-y-2">
            <p role="alert">Không kiểm tra được thẻ liệu trình.</p>
            <button type="button" className={secondary} onClick={() => eligibility.refetch()}>Thử lại</button>
          </div>
        )}
        {eligibility.isSuccess && <p>Bạn chưa có thẻ liệu trình để tham gia lớp.</p>}
      </ClassPage>
    );
  }

  const excluded = GlobalConfig?.StocksNotBook;
  const unavailable = Array.isArray(excluded) ? excluded : String(excluded || "").split(/[^0-9]+/);
  const stocks = Stocks.filter((stock) => !sameId(stock.ID, 778) && !unavailable.some((id) => sameId(id, stock.ID)));
  return <BookingForm key={Auth.ID} member={Auth} token={token} config={GlobalConfig} stocks={stocks} currentStock={CurrentStocks} />;
}
