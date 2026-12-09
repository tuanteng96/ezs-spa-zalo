import React, { lazy, Suspense } from "react";
import { Route } from "react-router";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { AnimationRoutes, Spinner } from "zmp-ui";
import { Navigation } from "../components/Navigation";
import { MasterLayout, useConfigs } from "./MasterLayout";
import ProtectedRoute from "./_core/ProtectedRoute";
import BookingChoicesSheet, { bookingMode } from "../components/BookingChoicesSheet";

const CataloguePage = lazy(() => import("../pages/catalogue"));
const CatalogueServicePage = lazy(
  () => import("../pages/catalogue/CatalogueService"),
);
const CatalogueDetailPage = lazy(() => import("../pages/catalogue/detail"));

const CartPage = lazy(() => import("../pages/cart"));
const CartFinish = lazy(() => import("../pages/cart/CartFinish"));

const CheckInPage = lazy(() => import("../pages/checkin"));

const UserPage = lazy(() => import("../pages/user"));

const CustomerDiary = lazy(() => import("../pages/user/CustomerDiary"));
const CustomerOrders = lazy(() => import("../pages/user/CustomerOrders"));
const CustomerVoucher = lazy(() => import("../pages/user/CustomerVoucher"));
const CustomerWalletCard = lazy(
  () => import("../pages/user/CustomerWalletCard"),
);

const CustomerPoints = lazy(
  () => import("../pages/user/CustomerPoints"),
);
const CustomerPointsChange = lazy(
  () => import("../pages/user/CustomerPointsChange"),
);
const CustomerService = lazy(() => import("../pages/user/CustomerService"));
const CustomerBookingManage = lazy(
  () => import("../pages/user/CustomerBookingManage"),
);
const CustomerProfile = lazy(() => import("../pages/user/CustomerProfile"));
const CustomerBranch = lazy(() => import("../pages/user/CustomerBranch"));
const CustomerBranchDetail = lazy(
  () => import("../pages/user/CustomerBranchDetail"),
);

const BookingPage = lazy(() => import("../pages/booking"));
const ClassBookingPage = lazy(() => import("../pages/class-booking"));

const SearchPage = lazy(() => import("../pages/search"));

const ContactPage = lazy(() => import("../pages/contact"));

import HomePage from "../pages/home";
import HomeGoBeautyPage from "../pages/home/indexGoBeauty.jsx";

import { SheetRating } from "../components/SheetRating";
import { useLayout } from "./LayoutProvider";

const WheelPage = lazy(() => import("../pages/games/Wheel"));

const GiftPage = lazy(() => import("../pages/games/Gift"));

const CustomerMemberChangeCode = lazy(() => import("../pages/user/CustomerMemberChangeCode"));

const CustomerMemberAff = lazy(() => import("../pages/user/CustomerMemberAff"));

const CustomerMemberGroup = lazy(() => import("../pages/user/CustomerMemberGroup"));

const CustomerHistoryService = lazy(() => import("../pages/user/CustomerHistoryService"));

const CustomerRating = lazy(() => import("../pages/user/CustomerRating"));

const CustomerAffs = lazy(() => import("../pages/user/CustomerAffs"));

const NewsPage = lazy(() => import("../pages/news"));
const NewsDetailPage = lazy(() => import("../pages/news/detail"));

const AdvDetailPage = lazy(() => import("../pages/news/detail-adv"));

const SuspensedView = ({ children }) => {
  return (
    <Suspense
      fallback={
        <div className="fixed top-0 left-0 w-full h-full z-[10001] flex justify-center items-center bg-white">
          <Spinner visible />
        </div>
      }
    >
      {children}
    </Suspense>
  );
};

function BookingEntry() {
  const { GlobalConfig } = useLayout();
  const { openClassBooking, resetClassBookingCheck, classBookingCheck } = useConfigs();
  const { search, state } = useLocation();
  const navigate = useNavigate();
  const mode = bookingMode(GlobalConfig, search, state);
  if (mode === "service") return <BookingPage />;
  if (mode === "class") return <Navigate to="/class-booking" replace state={state} />;
  const close = () => {
    resetClassBookingCheck();
    if (state?.prevState || !window.history.state?.idx) {
      navigate(state?.prevState || "/", { replace: true });
    } else {
      navigate(-1);
    }
  };
  return <BookingChoicesSheet visible config={GlobalConfig} search={search} state={state}
    classBookingCheck={classBookingCheck} replace onClose={close}
    onBookClass={() => openClassBooking(state, { inSheet: true, replace: true })} />;
}

const Layout = () => {
  const { Ratings, GlobalConfig } = useLayout()

  return (
    <MasterLayout>
      <AnimationRoutes forceRefresh>
        <Route path="/" element={GlobalConfig?.DOMAIN_GOBEAUTY ? <HomeGoBeautyPage /> : <HomePage />} />
        <Route
          path="/catalogue"
          element={
            <SuspensedView>
              <CataloguePage />
            </SuspensedView>
          }
        />
        <Route
          path="/catalogue/:id"
          element={
            <SuspensedView>
              <CatalogueDetailPage />
            </SuspensedView>
          }
        />
        <Route
          path="/catalogue/service/:id"
          element={
            <SuspensedView>
              <CatalogueServicePage />
            </SuspensedView>
          }
        />
        <Route
          path="/news"
          element={
            <SuspensedView>
              <NewsPage />
            </SuspensedView>
          }
        />
        <Route
          path="/news/:id"
          element={
            <SuspensedView>
              <NewsDetailPage />
            </SuspensedView>
          }
        />
        <Route
          path="/adv/:id"
          element={
            <SuspensedView>
              <AdvDetailPage />
            </SuspensedView>
          }
        />
        <Route
          path="/cart"
          element={
            <SuspensedView>
              <CartPage />
            </SuspensedView>
          }
        />
        <Route
          path="/cart/finish"
          element={
            <ProtectedRoute>
              <SuspensedView>
                <CartFinish />
              </SuspensedView>
            </ProtectedRoute>
          }
        />
        <Route
          path="/user"
          element={
            <SuspensedView>
              <UserPage />
            </SuspensedView>
          }
        />
        <Route
          path="/user/profile"
          element={
            <ProtectedRoute>
              <SuspensedView>
                <CustomerProfile />
              </SuspensedView>
            </ProtectedRoute>
          }
        />
        <Route
          path="/user/customer-branch"
          element={
            <ProtectedRoute>
              <SuspensedView>
                <CustomerBranch />
              </SuspensedView>
            </ProtectedRoute>
          }
        />
        <Route
          path="/user/customer-branch/:id"
          element={
            <ProtectedRoute>
              <SuspensedView>
                <CustomerBranchDetail />
              </SuspensedView>
            </ProtectedRoute>
          }
        />
        <Route
          path="/user/customer-diary"
          element={
            <ProtectedRoute>
              <SuspensedView>
                <CustomerDiary />
              </SuspensedView>
            </ProtectedRoute>
          }
        />
        <Route
          path="/user/member-affiliate"
          element={
            <ProtectedRoute>
              <SuspensedView>
                <CustomerMemberAff />
              </SuspensedView>
            </ProtectedRoute>
          }
        />
        <Route
          path="/user/customer-voucher-change"
          element={
            <ProtectedRoute>
              <SuspensedView>
                <CustomerMemberChangeCode />
              </SuspensedView>
            </ProtectedRoute>
          }
        />
        <Route
          path="/user/customer-service"
          element={
            <ProtectedRoute>
              <SuspensedView>
                <CustomerService />
              </SuspensedView>
            </ProtectedRoute>
          }
        />
        <Route
          path="/user/customer-orders"
          element={
            <ProtectedRoute>
              <SuspensedView>
                <CustomerOrders />
              </SuspensedView>
            </ProtectedRoute>
          }
        />
        <Route
          path="/user/customer-voucher"
          element={
            <ProtectedRoute>
              <SuspensedView>
                <CustomerVoucher />
              </SuspensedView>
            </ProtectedRoute>
          }
        />
        <Route
          path="/user/customer-wallet-card"
          element={
            <ProtectedRoute>
              <SuspensedView>
                <CustomerWalletCard />
              </SuspensedView>
            </ProtectedRoute>
          }
        />
        <Route
          path="/user/customer-points"
          element={
            <ProtectedRoute>
              <SuspensedView>
                <CustomerPoints />
              </SuspensedView>
            </ProtectedRoute>
          }
        />
        <Route
          path="/user/customer-points-change"
          element={
            <ProtectedRoute>
              <SuspensedView>
                <CustomerPointsChange />
              </SuspensedView>
            </ProtectedRoute>
          }
        />
        <Route
          path="/user/customer-rating"
          element={
            <ProtectedRoute>
              <SuspensedView>
                <CustomerRating />
              </SuspensedView>
            </ProtectedRoute>
          }
        />
        <Route
          path="/user/customer-affs"
          element={
            <ProtectedRoute>
              <SuspensedView>
                <CustomerAffs />
              </SuspensedView>
            </ProtectedRoute>
          }
        />
        <Route
          path="/user/customer-booking-manage"
          element={
            <ProtectedRoute>
              <SuspensedView>
                <CustomerBookingManage />
              </SuspensedView>
            </ProtectedRoute>
          }
        />
        <Route
          path="/user/customer-history-service"
          element={
            <ProtectedRoute>
              <SuspensedView>
                <CustomerHistoryService />
              </SuspensedView>
            </ProtectedRoute>
          }
        />
        <Route
          path="/user/customer-member-group"
          element={
            <ProtectedRoute>
              <SuspensedView>
                <CustomerMemberGroup />
              </SuspensedView>
            </ProtectedRoute>
          }
        />
        <Route
          path="/checkin"
          element={
            <ProtectedRoute>
              <SuspensedView>
                <CheckInPage />
              </SuspensedView>
            </ProtectedRoute>
          }
        />
        <Route
          path="/booking"
          element={
            <SuspensedView>
              <BookingEntry />
            </SuspensedView>
          }
        />
        <Route
          path="/class-booking/*"
          element={
            <ProtectedRoute>
              <SuspensedView>
                <ClassBookingPage />
              </SuspensedView>
            </ProtectedRoute>
          }
        />
        <Route
          path="/search"
          element={
            <SuspensedView>
              <SearchPage />
            </SuspensedView>
          }
        />
        <Route
          path="/contact"
          element={
            <SuspensedView>
              <ContactPage />
            </SuspensedView>
          }
        />
        <Route
          path="/minigame/wheel"
          element={
            <SuspensedView>
              <WheelPage />
            </SuspensedView>
          }
        />
        <Route
          path="/minigame/gift"
          element={
            <SuspensedView>
              <GiftPage />
            </SuspensedView>
          }
        />
      </AnimationRoutes>
      <Navigation />
      {
        GlobalConfig?.IPAD?.openRating && Ratings && Ratings.length > 0 && <SheetRating data={Ratings} />
      }
    </MasterLayout>
  );
};

export { Layout };
