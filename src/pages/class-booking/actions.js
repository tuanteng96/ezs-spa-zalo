import moment from "moment";
import ClassBookingAPI from "../../api/class-booking.api";
import BookingAPI from "../../api/booking.api";
import ConfigsAPI from "../../api/configs.api";
import {
  attendeeId, attendees, canCancel, cardAllowsDate, dayRange, findAttendee,
  sameId, slotRestriction, timeFormat,
} from "./rules";

export async function loadClassBans() {
  const { data } = await ConfigsAPI.getNames("camlophoc", { ignoreRoot: true });
  const value = data?.data?.[0]?.Value;
  const bans = value ? JSON.parse(value) : [];
  if (!Array.isArray(bans)) throw new Error("Không tải được cấu hình khóa lịch lớp.");
  return bans;
}

function sessionBody(session, lists) {
  return {
    ID: session.ID,
    CreateDate: moment(session.CreateDate).format("YYYY-MM-DD HH:mm"),
    StockID: session.StockID,
    TimeBegin: moment(session.TimeBegin).format(timeFormat),
    OrderServiceClassID: session.OrderServiceClassID ?? session.Class?.ID,
    TeacherID: session.TeacherID,
    Member: { ...session.Member, Lists: lists },
    MemberID: 0,
    Desc: "",
  };
}

async function latestMemberSession(session, member, token) {
  const begin = moment(session.TimeBegin).format("YYYY-MM-DD HH:mm");
  const data = await ClassBookingAPI.sessions({
    StockID: [session.StockID ?? session.Stock?.ID].filter(Boolean),
    ClassIDs: [session.OrderServiceClassID ?? session.Class?.ID],
    MemberIDs: [member.ID], BeginFrom: begin, BeginTo: begin,
  }, token);
  const current = data.Items?.find((item) => sameId(item.ID, session.ID));
  if (!current || !findAttendee(current, member.ID)) {
    throw new Error("Lịch học đã bị hủy hoặc không còn tồn tại.");
  }
  return current;
}

async function sendContact(member, stock, content) {
  try {
    await BookingAPI.contact({
      contact: {
        StockID: stock.ID, Fullname: member.FullName, Phone1: member.MobilePhone,
        MemberID: member.ID, Address: "", Email: "",
        Content: `${member.FullName} / ${member.MobilePhone || ""} ${content}`,
      },
    });
  } catch {
    return "Không gửi được thông báo tới cơ sở.";
  }
  return "";
}

async function notifyClass(type, item, timeBegin, stock, members, coaches) {
  try {
    await window.noti27?.LOP_HOC?.({
      type,
      Class: { ...item, TimeBegin: timeBegin },
      Stock: { ID: stock.ID, Title: stock.Title },
      Members: members,
      RefUserIds: coaches,
    });
  } catch {
    return "Không gửi được thông báo lớp tới cơ sở.";
  }
  return "";
}

export async function bookClass({ member, token, stock, card, slot, coach, admin }) {
  if (!member?.ID || !stock || !card || !slot) throw new Error("Vui lòng chọn đủ thông tin đặt lịch.");
  const date = slot.start.format("YYYY-MM-DD");
  if (!cardAllowsDate(card, date) || !card.ClassList?.some((entry) => sameId(entry.ID, slot.item.ID))) {
    throw new Error("Thẻ liệu trình không áp dụng cho lớp hoặc ngày này.");
  }
  const wantsCoach = coach && Number(slot.item.MemberTotal) === 1;
  const range = dayRange(date);
  const [data, bans] = await Promise.all([
    ClassBookingAPI.sessions({
      ...range, StockID: [stock.ID], ClassIDs: wantsCoach ? [] : [slot.item.ID],
      ProdIDs: wantsCoach ? [] : [card.ProdID], Ps: 1000,
    }, token),
    loadClassBans(),
  ]);
  const atStart = (item) => moment(item.TimeBegin).isSame(slot.start, "minute");
  if (wantsCoach && data.Items?.some((item) => atStart(item) && sameId(item.TeacherID, coach.ID))) {
    throw new Error("Huấn luyện viên đã có lịch giờ này. Vui lòng chọn giờ khác hoặc đổi huấn luyện viên.");
  }
  const session = data.Items?.find((item) =>
    atStart(item) && sameId(item.OrderServiceClassID ?? item.Class?.ID, slot.item.ID),
  );
  if (findAttendee(session, member.ID)) throw new Error("Bạn đã đặt suất học này.");
  const restriction = slotRestriction({ ...slot, session }, { admin, bans, stockId: stock.ID });
  if (restriction) throw new Error(`${restriction}. Vui lòng chọn suất khác.`);

  const entry = {
    Member: { MemberID: member.ID, ID: member.ID, FullName: member.FullName, Phone: member.MobilePhone },
    Os: { OsID: card.OS.ID, ID: card.OS.ID, Title: card.OS.OrderTitle },
    Status: "",
  };

  const body = session ? sessionBody(session, [...attendees(session), entry]) : {
    ID: 0, StockID: stock.ID, TimeBegin: slot.start.format(timeFormat),
    OrderServiceClassID: slot.item.ID, TeacherID: "", MemberID: 0, Desc: "",
    Member: {
      Lists: [entry], Status: "",
      ...(wantsCoach && { UserRequest: { ID: coach.ID, FullName: coach.FullName } }),
    },
  };
  const saved = await ClassBookingAPI.saveSession(body, token);
  if (!(session ? saved.Updated : saved.Inserted)?.length) {
    throw new Error("Không thể đặt lớp. Vui lòng tải lại lịch và thử lại.");
  }
  const openedCoach = !session ? body.Member.UserRequest : null;
  const pendingCoach = openedCoach?.FullName;
  try {
    await ClassBookingAPI.saveCard({
      ID: card.OS.ID, Desc: "(Đã xếp lớp)", UserID: 0, removeDesc: true,
    }, token);
  } catch {
    return { cardUpdatePending: true, pendingCoach };
  }
  const contactWarning = await sendContact(member, stock, `đăng ký học lớp ${slot.item.Title}${wantsCoach && !session ? ` với huấn luyện viên ${coach.FullName}` : ""} tại cơ sở ${stock.Title} ngày ${slot.start.format("DD-MM-YYYY")} lúc ${slot.start.format("HH:mm")} - Dịch vụ thẻ ${card.OS.OrderTitle || ""}`);
  const noticeWarning = !session
    ? await notifyClass("Đặt lịch mở lớp", slot.item, body.TimeBegin, stock, [entry.Member], openedCoach ? [openedCoach] : [])
    : "";
  return { pendingCoach, warning: contactWarning || noticeWarning };
}

export async function cancelClass({ session, member, token, admin }) {
  const current = await latestMemberSession(session, member, token);
  if (!canCancel(current, admin)) throw new Error("Đã quá thời gian cho phép hủy lịch.");
  const entry = findAttendee(current, member.ID);
  const cardId = entry.Os?.ID ?? entry.Os?.OsID;
  if (!cardId) throw new Error("Không tìm thấy lượt thẻ của lịch học. Vui lòng liên hệ cơ sở.");

  const lists = attendees(current).filter((item) => !sameId(attendeeId(item), member.ID));
  const saved = await ClassBookingAPI.saveSession(sessionBody(current, lists), token);
  const updated = saved.Updated?.[0];
  if (!updated || findAttendee(updated, member.ID)) {
    throw new Error("Không thể hủy lịch. Vui lòng tải lại danh sách và thử lại.");
  }
  try {
    await ClassBookingAPI.saveCard({ ID: cardId, BookDate: null, Status: "", UserID: "", Desc: "" }, token);
  } catch {
    return { warning: "Lịch đã được hủy nhưng chưa hoàn lượt thẻ. Vui lòng liên hệ cơ sở." };
  }

  const stock = current.Stock ?? session.Stock ?? { ID: current.StockID };
  const contactWarning = await sendContact(member, stock, `hủy lịch theo lớp ${current.Class?.Title || ""} tại cơ sở ${stock.Title || ""} ngày ${moment(current.TimeBegin).format("DD-MM-YYYY")} lúc ${moment(current.TimeBegin).format("HH:mm")} - Dịch vụ thẻ ${entry.Os?.Title || ""}`);
  if (Array.isArray(updated.Member?.Lists) && updated.Member.Lists.length === 0) {
    try {
      await ClassBookingAPI.deleteSession(current.ID, token);
    } catch {
      return { warning: "Lịch đã được hủy và thẻ đã được hoàn lượt. Cơ sở cần xử lý suất học trống." };
    }
    const noticeWarning = await notifyClass(
      "Đặt lịch xóa lớp", current.Class, current.TimeBegin, stock,
      attendees(current).map((item) => item.Member), current.Teacher ? [current.Teacher] : [],
    );
    return { warning: contactWarning || noticeWarning };
  }
  return { warning: contactWarning };
}

export async function checkInClass({ session, member, token, qr, firebase }) {
  const current = await latestMemberSession(session, member, token);
  const entry = findAttendee(current, member.ID);
  if (entry.Status) throw new Error("Lịch này đã được điểm danh.");
  if (!moment(current.TimeBegin).isSame(moment(), "day")) throw new Error("Chỉ có thể điểm danh lớp học hôm nay.");

  const checkedIn = { ...entry, Status: "DIEM_DANH_DEN" };
  const lists = attendees(current).map((item) => item === entry ? checkedIn : item);
  const saved = await ClassBookingAPI.saveSession(sessionBody(current, lists), token);
  if (!saved.Updated?.length) throw new Error("Không thể điểm danh. Vui lòng thử lại.");

  const cardId = entry.Os?.ID ?? entry.Os?.OsID;
  if (cardId) {
    try {
      const card = await ClassBookingAPI.saveCard({
        ID: cardId, BookDate: moment(current.TimeBegin).format("YYYY-MM-DD HH:mm"), Status: "done",
      }, token);
      if (card.Phacdo?.some((id) => sameId(id, cardId))) return {};
    } catch {
      return { warning: "Đã ghi nhận điểm danh nhưng chưa cập nhật được lượt thẻ. Vui lòng liên hệ cơ sở." };
    }
  }

  try {
    const databaseURL = firebase?.databaseURL || (firebase?.projectId && `https://${firebase.projectId}-default-rtdb.firebaseio.com`);
    const database = new URL(databaseURL);
    if (database.protocol !== "https:" || !/\.(firebaseio\.com|firebasedatabase\.app)$/.test(database.hostname)) {
      throw new Error("Cấu hình ký xác nhận không hợp lệ.");
    }
    const response = await fetch(`${database.href.replace(/\/$/, "")}/${qr.path}/${encodeURIComponent(member.ID)}.json`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...checkedIn, TimeBegin: moment(current.TimeBegin).format("HH:mm:ss DD-MM-YYYY"),
        Stock: current.Stock ?? session.Stock, Class: { Title: current.Class?.Title, ID: current.Class?.ID },
        TokenDate: moment().format("HH:mm:ss DD-MM-YYYY"), timeStamp: qr.timeStamp,
      }),
    });
    if (!response.ok) throw new Error("Không thể mở ký xác nhận.");
    return { signAtDesk: true };
  } catch {
    return { warning: "Đã điểm danh. Vui lòng nhờ lễ tân mở ký xác nhận." };
  }
}
