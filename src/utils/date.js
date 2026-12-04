import moment from "moment";

const checkDateDiff = (dateEnd) => {
  const oneDay = 24 * 60 * 60 * 1000; // hours*minutes*seconds*milliseconds
  const firstDate = new Date();
  const secondDate = new Date(dateEnd);
  const diffDays = Math.round(Math.abs((firstDate - secondDate) / oneDay));
  return diffDays;
};

const parseMiniGameExpiry = (value, allowRelativeDays) => {
  const expiry = String(value ?? "").trim();
  if (/^\d+$/.test(expiry)) {
    const days = Number(expiry);
    if (allowRelativeDays && Number.isSafeInteger(days)) {
      const date = moment().add(days, "days");
      if (date.isValid()) return date;
    }
    return null;
  }

  const date = expiry.includes("T")
    ? moment(expiry, moment.ISO_8601, true).utcOffset(420)
    : moment(expiry, ["DD-MM-YYYY", "YYYY-MM-DD"], true);
  return date.isValid() ? date : null;
};

const getMiniGameExpiry = (config, routeExpiry) => {
  const allowRelativeDays = config?.ExpiredDateType !== "NGAY_HET_HAN";
  const date =
    parseMiniGameExpiry(config?.ExpiredDate, allowRelativeDays) ??
    parseMiniGameExpiry(routeExpiry, allowRelativeDays) ??
    moment().add(7, "days");
  return date.set({ hour: 23, minute: 59, second: 0, millisecond: 0 });
};

export { checkDateDiff, getMiniGameExpiry };
