import moment from "moment";

export const classFlags = (config) => {
  const admin = config?.Admin;
  const classes = Boolean(admin?.lop_hoc_pt);
  return {
    classes,
    classOnly: classes && Boolean(admin?.lop_hoc_pt_only),
    checkIn: classes && Boolean(admin?.lop_hoc_pt_only_checkin),
  };
};

export const sameId = (left, right) =>
  left != null && right != null && String(left) === String(right);

export const attendees = (session) => session?.Member?.Lists || [];
export const attendeeId = (entry) => entry?.Member?.MemberID ?? entry?.Member?.ID;
export const findAttendee = (session, memberId) =>
  attendees(session).find((entry) => sameId(attendeeId(entry), memberId));

export const bookingDate = () => moment().format("YYYY-MM-DD");
export const timeFormat = "YYYY-MM-DD HH:mm:ss";
export const endOfBooking = (start, minutes) => moment(start).add(Number(minutes) || 0, "minutes");

export const dayRange = (date) => ({
  BeginFrom: `${date} 00:00:00`,
  BeginTo: `${date} 23:59:59`,
});

export function buildSlots(classes, sessions, date, memberId) {
  const weekday = moment(date, "YYYY-MM-DD", true).day();
  return classes
    .filter((item) => !item.Title?.includes("(*)"))
    .map((item) => {
      const override = item.TimeSlotCustom?.find((rule) =>
        moment(date).isBetween(rule.DateFrom, rule.DateTo, "day", "[]"),
      );
      const timetable = override ? override.TimeSlot : item.TimeSlot;
      const slots = (timetable || [])
        .filter((entry) => Number(entry.Index) === weekday)
        .flatMap((entry) => entry.Items || [])
        .map(({ from }) => moment(`${date} ${from}`, ["YYYY-MM-DD HH:mm", timeFormat], true))
        .filter((start) => start.isValid())
        .map((start) => {
          const session = sessions.find((entry) =>
            sameId(entry.OrderServiceClassID ?? entry.Class?.ID, item.ID)
            && moment(entry.TimeBegin).isSame(start, "minute"),
          );
          return { key: `${item.ID}-${start.format("HH:mm")}`, item, start, session };
        })
        .filter(({ session }) => !findAttendee(session, memberId))
        .sort((a, b) => a.start.diff(b.start));
      return { item, slots: [...new Map(slots.map((slot) => [slot.key, slot])).values()] };
    })
    .filter(({ slots }) => slots.length);
}

export function slotRestriction({ item, start, session }, { admin, bans, stockId, now = moment() }) {
  const count = attendees(session).length;
  const limit = Number(session?.Class?.MemberTotal ?? item.MemberTotal);
  if (count > 0) {
    if (limit > 0 && count >= limit) return "Đã đầy";
    const end = endOfBooking(start, session?.Class?.Minutes ?? item.Minutes);
    return now.isAfter(end) ? "Đã kết thúc" : "";
  }

  const openingNotice = Number(item.MO_LOP) > 0 ? Number(item.MO_LOP) : Number(admin?.lop_hoc_pt_phut) || 0;
  if (start.diff(now, "minutes") < openingNotice || start.isBefore(now)) return "Đã qua giờ đăng ký";

  const stockRules = bans.find((entry) => sameId(entry.StockID, stockId))?.BanClasses || [];
  const isClosed = stockRules.some(({ Classes, Dates }) => {
    if (!Classes?.some((entry) => sameId(entry.ID, item.ID) || sameId(entry.ID, -1))) return false;
    if (!Dates?.length) return true;
    return Dates.some(({ date, times }) => {
      if (date && date !== start.format("YYYY-MM-DD")) return false;
      if (!times?.length) return true;
      return times.some((range) => {
        const from = moment(`${start.format("YYYY-MM-DD")} ${range.start}`, "YYYY-MM-DD HH:mm", true);
        const to = moment(`${start.format("YYYY-MM-DD")} ${range.end}`, "YYYY-MM-DD HH:mm", true);
        return start.isSameOrAfter(from) && start.isBefore(to);
      });
    });
  });
  return isClosed ? "Đã đóng lịch" : "";
}

export function canCancel(session, admin, now = moment()) {
  const classNotice = Number(session.Class?.HUY_LOP);
  const notice = classNotice > 0 ? classNotice : Number(admin?.pt_huy_lich_phut) || 0;
  return moment(session.TimeBegin).diff(now, "minutes") > notice;
}

export function cardAllowsDate(card, date) {
  return Boolean(card?.OS?.ID && date && date >= bookingDate()
    && (!card.OS.EndDate || date <= moment(card.OS.EndDate).format("YYYY-MM-DD")));
}

export function parseCheckInCode(content, server) {
  const domain = new URL(server, window.location.origin).hostname.replace(/\./g, "_").toUpperCase();
  const qr = String(content || "").trim();
  const match = qr.match(/(?:^|\/)checkin-os\/([A-Z0-9_-]+)\/(\d+)(?:-(\d+))?\/?$/i);
  if (!match || match[1].toUpperCase() !== domain) throw new Error("Mã QR không hợp lệ.");
  return { path: `checkin-os/${match[1]}/${match[2]}`, timeStamp: match[3] || "" };
}
