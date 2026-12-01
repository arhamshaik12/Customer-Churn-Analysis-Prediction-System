import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  BrainCircuit,
  Database,
  FileText,
  LayoutDashboard,
  Users,
  X,
} from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";
import { calculateDashboard } from "@/lib/churn";
import { safeAppDestination } from "./app-paths";
import { useChurnData } from "./ChurnProvider";

const navigation = [
  { to: "/", label: "Overview", icon: LayoutDashboard },
  { to: "/analyst", label: "Analyst workspace", icon: Database },
  { to: "/prediction", label: "Prediction center", icon: BrainCircuit },
  { to: "/customers", label: "Customer insights", icon: Users },
  { to: "/reports", label: "Business reports", icon: FileText },
] as const;

export function AppFrame({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { rows, datasetName, isDemo, evaluation, qualityScore, user, authLoading, cloudLoading, cloudError, signOut } = useChurnData();
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [accountError, setAccountError] = useState(false);
  const dashboard = useMemo(() => calculateDashboard(rows), [rows]);
  const currentPage = navigation.find((item) => item.to === pathname)?.label ?? "Overview";
  const notices = [
    ...(dashboard.churnRate >= 25
      ? [{ tone: "risk", title: "Elevated churn rate", detail: `${dashboard.churnRate}% of this portfolio is labeled churned.` }]
      : []),
    ...(dashboard.highRisk > 0
      ? [{ tone: "warning", title: "Priority accounts identified", detail: `${dashboard.highRisk.toLocaleString()} accounts meet the current high-risk rules.` }]
      : []),
    ...(qualityScore < 100
      ? [{ tone: "warning", title: "Data quality needs review", detail: `The active file has a ${qualityScore}% completeness score.` }]
      : []),
    ...(!evaluation
      ? [{ tone: "signal", title: "Models not trained", detail: "Model-based scores appear after evaluation." }]
      : []),
  ];

  async function signOutFromWorkspace() {
    setAccountError(false);
    try {
      await signOut();
      await navigate({ to: "/auth", search: { redirect: safeAppDestination(pathname) }, replace: true });
    } catch {
      setAccountError(true);
    }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link className="brand-lockup" to="/" aria-label="Churn Signal overview">
          <span className="brand-mark"><Activity size={17} strokeWidth={2.2} /></span>
          <span className="brand-copy">
            <strong>churn<span>signal</span></strong>
            <small>INTELLIGENCE SUITE</small>
          </span>
        </Link>

        <div className="sidebar-label">WORKSPACE</div>
        <nav className="primary-nav" aria-label="Workspace">
          {navigation.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className={`nav-link ${pathname === to ? "is-active" : ""}`}
              aria-current={pathname === to ? "page" : undefined}
            >
              <Icon size={17} strokeWidth={1.8} />
              <span>{label}</span>
              {pathname === to && <ArrowUpRight className="nav-current-mark" size={14} />}
            </Link>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="active-dataset-mini">
            <span className={`dataset-status-dot ${isDemo ? "is-demo" : ""}`} />
            <span className="dataset-mini-copy">
              <strong>{datasetName}</strong>
              <small>{rows.length.toLocaleString()} records · {isDemo ? "Sample file" : "Active file"}</small>
            </span>
          </div>
          <div className="workspace-identity">
            <span className="identity-mark">CS</span>
            <span><strong>Portfolio workspace</strong><small>Churn analysis</small></span>
          </div>
        </div>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <div className="breadcrumb-line">
            <span className="breadcrumb-brand">CHURN SIGNAL</span>
            <span className="breadcrumb-separator">/</span>
            <span className="breadcrumb-page">{currentPage}</span>
          </div>
          <div className="topbar-actions">
            <span className="data-live-indicator"><i />{cloudLoading ? "Loading saved data" : isDemo ? "Sample data" : "Active dataset"}</span>
            <div className="notification-wrap">
              <Button
                aria-label="Application warnings"
                aria-expanded={notificationsOpen}
                className="icon-button"
                onClick={() => setNotificationsOpen((open) => !open)}
                size="icon"
                title="Application warnings"
                variant="outline"
              >
                <AlertTriangle size={17} />
                {notices.length > 0 && <span className="notification-count">{notices.length}</span>}
              </Button>
              {notificationsOpen && (
                <section className="notification-panel" aria-label="Application warnings">
                  <div className="notification-panel-head">
                    <div><strong>Current signals</strong><span>From {datasetName}</span></div>
                    <Button
                      aria-label="Close warnings"
                      className="icon-button"
                      onClick={() => setNotificationsOpen(false)}
                      size="icon"
                      variant="ghost"
                    >
                      <X size={16} />
                    </Button>
                  </div>
                  {notices.length === 0 ? (
                    <p className="empty-notices">No active warnings.</p>
                  ) : (
                    notices.map((notice) => (
                      <div className={`notice-row tone-${notice.tone}`} key={notice.title}>
                        <strong>{notice.title}</strong>
                        <p>{notice.detail}</p>
                      </div>
                    ))
                  )}
                  <Link className="notice-link" to="/customers" onClick={() => setNotificationsOpen(false)}>
                    View priority accounts <ArrowUpRight size={14} />
                  </Link>
                </section>
              )}
            </div>
            {authLoading ? (
              <span className="account-loading">Checking account…</span>
            ) : user ? (
              <div className="account-session">
                <span className="account-email" title={user.email ?? "Signed in"}>{user.email ?? "Signed in"}</span>
                <Button aria-label="Sign out" className="sign-out-button" onClick={signOutFromWorkspace} variant="ghost">Sign out</Button>
              </div>
            ) : (
              <Button asChild className="auth-header-button" variant="outline">
                <Link to="/auth" search={{ redirect: safeAppDestination(pathname) }}>Sign in</Link>
              </Button>
            )}
            <span className="topbar-avatar" aria-label="Churn Signal workspace">CS</span>
          </div>
        </header>
        {accountError && <div className="account-error" role="alert">You could not be signed out. Please try again.</div>}
        <main className="route-content">
          {cloudError && <div className="cloud-error" role="alert">{cloudError}</div>}
          {children}
        </main>
      </div>
    </div>
  );
}