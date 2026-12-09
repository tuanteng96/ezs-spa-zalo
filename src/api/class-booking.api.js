import http from "../utils/http";

const post = async (action, body, token) => {
  const { data } = await http.request({
    method: "post",
    url: `/api/v3/${action}`,
    data: JSON.stringify(body),
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  const hasErrors = [data?.error, data?.Error].some((error) =>
    Array.isArray(error) ? error.length > 0 : Boolean(error),
  );
  if (!data || hasErrors) {
    throw new Error("Không thể xử lý lịch học. Vui lòng thử lại.");
  }
  return data;
};

const ClassBookingAPI = {
  cards: (memberId, date, token) =>
    post("OS25@Min", {
      MemberIDs: [memberId], ProdIDs: [], Date: date,
      ...(date == null && { SkipStatus: 1 }),
    }, token),
  classes: (stockId, classIds, token) =>
    post("OSC@ClassList", { StockID: [stockId], ClassIDs: classIds, From: null, To: null, Pi: 1, Ps: 1000 }, token),
  sessions: (filters, token) =>
    post("OSC@ClassMemberList", {
      StockID: [], From: null, To: null, ClassIDs: [], TeachIDs: [], MemberIDs: [],
      Pi: 1, Ps: 20, ...filters,
    }, token),
  coaches: (stockId, groupTitle, token) =>
    post("User24@Get", {
      Key: "", GroupIDs: [], Status: [0, 1], Levels: [], StockIDs: [stockId],
      GroupTitle: groupTitle, Pi: 1, Ps: 1000,
    }, token),
  saveSession: (session, token) => post("OSC@ClassMemberEDIT", { arr: [session] }, token),
  saveCard: (card, token) => post("OS25@UpdateList", { arr: [card] }, token),
  deleteSession: (id, token) => post("OSC@ClassMemberDelete", { delete: [id] }, token),
};

export const classCardEligibility = (memberId, token) => ({
  queryKey: ["ClassCards", memberId, "eligibility"],
  queryFn: async () => {
    const { lst } = await ClassBookingAPI.cards(memberId, null, token);
    return lst?.some((item) => item?.ClassList?.length > 0) || false;
  },
  retry: false,
});

export default ClassBookingAPI;
