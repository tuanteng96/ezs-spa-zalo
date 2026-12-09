import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation } from "react-router-dom";
import { getUserInfo } from "zmp-sdk";
import { Spinner, useNavigate, useSnackbar } from "zmp-ui";
import { classCardEligibility } from "../api/class-booking.api";
import { SheetRegistration } from "../components/SheetRegistration";
import { useLayout } from "./LayoutProvider";
import { SheetStocks } from "../components/sheet-stocks";
import BookingChoicesSheet, { bookingMode } from "../components/BookingChoicesSheet";

const ConfigContext = createContext();

const useConfigs = () => {
  return useContext(ConfigContext);
};

const MasterLayout = ({ children }) => {
  const [ZaloInfo, setZaloInfo] = useState(null);
  const { splashScreen, Auth, AccessToken, GlobalConfig } = useLayout();
  const location = useLocation();
  const navigate = useNavigate();
  const cache = useQueryClient();
  const { openSnackbar } = useSnackbar();

  const [sheetProtected, setSheetProtected] = useState(false);
  const [bookingChoice, setBookingChoice] = useState(null);
  const [classBookingCheck, setClassBookingCheck] = useState(null);
  const classBookingRequest = useRef(null);

  useEffect(() => {
    setBookingChoice(null);
    setClassBookingCheck(null);
    return () => {
      classBookingRequest.current = null;
    };
  }, [location.key, Auth?.ID]);

  useEffect(() => {
    getUserInfo({
      success: (data) => {
        const { userInfo } = data;
        setZaloInfo(userInfo);
      },
      fail: (error) => {
        // xử lý khi gọi api thất bại
        setZaloInfo(error);
      },
    });
  }, [Auth]);

  const openSheetProtected = () => {
    setSheetProtected(true);
  };

  const closeSheetProtected = () => {
    setSheetProtected(false);
  };

  function resetClassBookingCheck() {
    classBookingRequest.current = null;
    setClassBookingCheck(null);
  }

  async function openClassBooking(state, { inSheet = false, replace = false } = {}) {
    const goToClass = () => navigate("/class-booking", { state, replace });
    const token = Auth?.token || AccessToken;
    if (!token || !(Number(Auth?.ID) > 0)) {
      goToClass();
      return;
    }
    if (classBookingRequest.current) return;
    const request = {};
    classBookingRequest.current = request;
    setClassBookingCheck({ loading: true, inSheet });

    let canBook;
    let error;
    try {
      canBook = await cache.fetchQuery(classCardEligibility(Auth.ID, token));
    } catch {
      error = "Không kiểm tra được thẻ liệu trình. Vui lòng thử lại.";
    }
    if (classBookingRequest.current !== request) return;
    classBookingRequest.current = null;
    setClassBookingCheck(error && inSheet ? { error, inSheet } : null);
    if (error) {
      if (!inSheet) openSnackbar({ text: error, type: "warning" });
      return;
    }
    if (!canBook) {
      openSnackbar({
        text: "Bạn chưa có thẻ liệu trình để tham gia lớp.",
        type: "warning",
        position: inSheet ? "top" : "bottom",
      });
      return;
    }
    goToClass();
  }

  function openBooking(to = "/booking", state, event) {
    if (event) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
    }
    const search = to.split("?")[1];
    const mode = bookingMode(GlobalConfig, search, state);
    if (mode === "choices") {
      resetClassBookingCheck();
      setBookingChoice({ search, state: { prevState: location.pathname + location.search, ...state }, key: location.key });
    } else if (mode === "class") {
      openClassBooking(state);
    } else {
      navigate(to, { state });
    }
  }

  return (
    <ConfigContext.Provider
      value={{
        ZaloInfo,
        openBooking,
        openClassBooking,
        resetClassBookingCheck,
        classBookingCheck,
        sheetProtected,
        openSheetProtected,
        closeSheetProtected
      }}
    >
      {children}
      <BookingChoicesSheet
        visible={bookingChoice !== null && bookingChoice.key === location.key}
        config={GlobalConfig}
        search={bookingChoice?.search}
        state={bookingChoice?.state}
        classBookingCheck={classBookingCheck}
        onBookClass={() => openClassBooking(bookingChoice?.state, { inSheet: true })}
        onClose={() => {
          resetClassBookingCheck();
          setBookingChoice(null);
        }}
      />
      {classBookingCheck?.loading && !classBookingCheck.inSheet && (
        <div role="status" className="pointer-events-none fixed inset-x-0 bottom-20 z-[10000] flex justify-center px-4">
          <div className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 shadow-3xl">
            <Spinner visible />
            Đang kiểm tra thẻ liệu trình…
          </div>
        </div>
      )}
      <SheetRegistration open={sheetProtected} onClose={closeSheetProtected} />
      {!splashScreen && <SheetStocks />}
    </ConfigContext.Provider>
  );
};

export { MasterLayout, useConfigs };
