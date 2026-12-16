import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./auth/AuthContext";
import AppLayout from "./components/AppLayout";
import LoginPage from "./pages/LoginPage";
import DashboardPage from "./pages/DashboardPage";
import UsersPage from "./pages/UsersPage";
import HierarchyPage from "./pages/HierarchyPage";
import PermissionsPage from "./pages/PermissionsPage";
import LeadAddPage from "./pages/LeadAddPage";
import LeadsPage from "./pages/LeadsPage";
import LeadWorkflowPage from "./pages/LeadWorkflowPage";
import SiteSurveyPage from "./pages/SiteSurveyPage";
import SettingsPage from "./pages/SettingsPage";
import TicketsPage from "./pages/TicketsPage";
import ProductsPage from "./pages/ProductsPage";
import CategoriesPage from "./pages/CategoriesPage";
import SerialsPage from "./pages/SerialsPage";
import BillingPage from "./pages/BillingPage";
import TrackSerialsPage from "./pages/TrackSerialsPage";
import MyStockPage from "./pages/MyStockPage";
import NotificationsPage from "./pages/NotificationsPage";
import FindRecordsPage from "./pages/FindRecordsPage";
import CreateMissingRecordsPage from "./pages/CreateMissingRecordsPage";
import SyncPmPortalPage from "./pages/SyncPmPortalPage";
import UpdateLeadDataPage from "./pages/UpdateLeadDataPage";
import ImportLeadsExcelPage from "./pages/ImportLeadsExcelPage";

function ProtectedRoute() {
  const { user, loading } = useAuth();
  if (loading)
    return (
      <div className="page-loader">
        <span className="spinner" />
        Loading Duak Energy Pvt Ltd…
      </div>
    );
  return user ? <AppLayout /> : <Navigate to="/login" replace />;
}

function GlobalScopeRoute({ children }) {
  const { user } = useAuth();
  const isAdminOrAdminEmployee = user?.role?.code === 'ADMIN' || (user?.role?.code === 'EMPLOYEE' && Boolean(user?.hasGlobalScope || user?.isGlobalScope));
  if (!isAdminOrAdminEmployee) {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}

export default function App() {
  const { user } = useAuth();
  return (
    <Routes>
      <Route
        path="/login"
        element={user ? <Navigate to="/dashboard" replace /> : <LoginPage />}
      />
      <Route element={<ProtectedRoute />}>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/users" element={<UsersPage />} />
        <Route path="/clients" element={<UsersPage defaultGroup="client" />} />
        <Route path="/hierarchy" element={<HierarchyPage />} />
        <Route path="/permissions" element={<PermissionsPage />} />
        <Route path="/products" element={<ProductsPage />} />
        <Route path="/products/categories" element={<CategoriesPage />} />
        <Route path="/products/serials" element={<SerialsPage />} />
        <Route path="/billing" element={<BillingPage />} />
        <Route path="/track-serials" element={<TrackSerialsPage />} />
        <Route path="/my-stock" element={<MyStockPage />} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/view-all-notification" element={<NotificationsPage />} />
        <Route path="/leads/add" element={<LeadAddPage />} />
        <Route path="/leads/approval" element={<LeadsPage mode="approval" />} />
        <Route path="/leads/closure" element={<LeadsPage mode="closure" />} />
        <Route path="/leads" element={<LeadsPage mode="list" />} />
        <Route path="/find-records" element={<GlobalScopeRoute><FindRecordsPage /></GlobalScopeRoute>} />
        <Route path="/leads/find-records" element={<GlobalScopeRoute><FindRecordsPage /></GlobalScopeRoute>} />
        <Route path="/create-missing-records" element={<GlobalScopeRoute><CreateMissingRecordsPage /></GlobalScopeRoute>} />
        <Route path="/leads/create-missing-records" element={<GlobalScopeRoute><CreateMissingRecordsPage /></GlobalScopeRoute>} />
        <Route path="/sync-pm-portal" element={<GlobalScopeRoute><SyncPmPortalPage /></GlobalScopeRoute>} />
        <Route path="/leads/sync-pm-portal" element={<GlobalScopeRoute><SyncPmPortalPage /></GlobalScopeRoute>} />
        <Route path="/update-data" element={<GlobalScopeRoute><UpdateLeadDataPage /></GlobalScopeRoute>} />
        <Route path="/leads/update-data" element={<GlobalScopeRoute><UpdateLeadDataPage /></GlobalScopeRoute>} />
        <Route path="/leads/import-excel" element={<GlobalScopeRoute><ImportLeadsExcelPage /></GlobalScopeRoute>} />
        <Route path="/import-excel" element={<GlobalScopeRoute><ImportLeadsExcelPage /></GlobalScopeRoute>} />
        <Route path="/leads/:id/workflow" element={<LeadWorkflowPage />} />
        <Route path="/leads/:id/survey" element={<SiteSurveyPage />} />
        <Route path="/tickets" element={<TicketsPage />} />
        <Route path="/settings/states" element={<SettingsPage mode="states" />} />
        <Route path="/settings/financial" element={<SettingsPage mode="financial" />} />
        <Route path="/settings/web" element={<SettingsPage mode="web" />} />
      </Route>
      <Route
        path="*"
        element={<Navigate to={user ? "/dashboard" : "/login"} replace />}
      />
    </Routes>
  );
}
