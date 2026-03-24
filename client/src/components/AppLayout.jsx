import { useEffect, useMemo, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { useAuth } from "../context/useAuth";

const THEME_KEY = "maths_daily_theme";

const navLinkClass = (isDark) =>
  ({ isActive }) =>
    `px-3 py-2 rounded-lg text-sm font-semibold transition ${
      isActive
        ? "bg-purple-700 text-white"
        : isDark
          ? "bg-black/40 text-slate-200 hover:bg-purple-900/40"
          : "bg-white/80 text-slate-700 hover:bg-purple-100"
    }`;

export const AppLayout = ({ children }) => {
  const { isAuthenticated, user, logout } = useAuth();
  const [theme, setTheme] = useState(() => localStorage.getItem(THEME_KEY) || "light");

  const isDark = theme === "dark";

  useEffect(() => {
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  const rootClass = useMemo(
    () =>
      `min-h-screen ${
        isDark
          ? "app-theme-dark bg-gradient-to-br from-black via-purple-950 to-black text-slate-100"
          : "app-theme-light bg-gradient-to-br from-white via-purple-50 to-purple-100 text-slate-800"
      }`,
    [isDark]
  );

  const switchTheme = () => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  };

  return (
    <div className={rootClass}>
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <header
          className={`mb-6 rounded-2xl border p-4 backdrop-blur ${
            isDark ? "border-purple-500/30 bg-black/50" : "border-purple-200/60 bg-white/85"
          }`}
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <Link to="/learn" className={`text-2xl font-extrabold tracking-tight ${isDark ? "text-purple-200" : "text-purple-900"}`}>
              Maths Daily
            </Link>
            <div className="flex flex-wrap items-center gap-2">
              <NavLink to="/learn" className={navLinkClass(isDark)}>
                Learn
              </NavLink>
              <NavLink to="/practice" className={navLinkClass(isDark)}>
                Daily Practice
              </NavLink>
              <NavLink to="/stats" className={navLinkClass(isDark)}>
                Stats
              </NavLink>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1" aria-label="status colors">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-rose-500" title="Critical" />
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-amber-400" title="Warning" />
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-emerald-500" title="Good" />
              </div>

              <button
                type="button"
                onClick={switchTheme}
                className={`rounded-lg px-3 py-2 text-sm font-semibold ${
                  isDark
                    ? "border border-purple-400/40 bg-purple-900/40 text-purple-100 hover:bg-purple-800/40"
                    : "border border-purple-200 bg-white text-purple-800 hover:bg-purple-50"
                }`}
              >
                {isDark ? "Light Mode" : "Dark Mode"}
              </button>

              {isAuthenticated ? (
                <>
                  <span className={`text-sm font-medium ${isDark ? "text-purple-100" : "text-slate-700"}`}>{user?.name}</span>
                  <button
                    type="button"
                    onClick={logout}
                    className="rounded-lg bg-rose-600 px-3 py-2 text-sm font-semibold text-white hover:bg-rose-700"
                  >
                    Logout
                  </button>
                </>
              ) : (
                <div className="flex gap-2">
                  <Link
                    to="/login"
                    className="rounded-lg bg-purple-700 px-3 py-2 text-sm font-semibold text-white hover:bg-purple-800"
                  >
                    Login
                  </Link>
                  <Link
                    to="/signup"
                    className={`rounded-lg border px-3 py-2 text-sm font-semibold ${
                      isDark ? "border-purple-400/40 text-purple-100 hover:bg-purple-900/40" : "border-purple-300 hover:bg-purple-50"
                    }`}
                  >
                    Sign up
                  </Link>
                </div>
              )}
            </div>
          </div>
        </header>
        {children}
      </div>
    </div>
  );
};
