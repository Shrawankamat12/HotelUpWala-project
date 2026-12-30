import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, KeyRound, LogOut, Menu, PanelLeftClose, PanelLeftOpen, Search, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../../context/AuthContext.jsx';
import { authApi } from '../../../services/authService.js';
import { extractError } from '../../../utils/format.js';
import AdminNotificationBell from '../components/AdminNotificationBell.jsx';
import BrandMark from '../../../components/ui/BrandMark.jsx';
import { adminNavigation, isNavItemActive, resolveNavContext, searchNavigation } from '../utils/adminNavigation.js';

const STORAGE_KEY = 'huw-admin-sidebar-collapsed';
const readCollapsed = () => {
  try { return window.localStorage.getItem(STORAGE_KEY) === '1'; } catch { return false; }
};

export default function AdminLayout({ children }) {
  const auth = useAuth('admin');
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState(0);
  const searchRef = useRef(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [pwBusy, setPwBusy] = useState(false);
  const profileRef = useRef(null);

  const can = useCallback((perm) => {
    if (!perm || auth.user?.isSuperAdmin) return true;
    return Array.isArray(auth.user?.permissions) && auth.user.permissions.includes(perm);
  }, [auth.user]);

  const groups = useMemo(
    () => adminNavigation.map((group) => ({ ...group, items: group.items.filter((item) => can(item.perm)) })).filter((group) => group.items.length),
    [can],
  );

  const context = resolveNavContext(location);

  useEffect(() => { setMobileOpen(false); setMenuOpen(false); setQuery(''); }, [location.pathname, location.search]);
  useEffect(() => { document.title = `${context.label} · HotelUpWala Admin`; }, [context.label]);
  useEffect(() => {
    try { window.localStorage.setItem(STORAGE_KEY, collapsed ? '1' : '0'); } catch { /* storage unavailable */ }
  }, [collapsed]);
  useEffect(() => {
    if (!menuOpen) return undefined;
    const onDown = (event) => { if (!profileRef.current?.contains(event.target)) setMenuOpen(false); };
    const onKey = (event) => { if (event.key === 'Escape') setMenuOpen(false); };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('mousedown', onDown); window.removeEventListener('keydown', onKey); };
  }, [menuOpen]);

  useEffect(() => {
    const onKey = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const results = searchNavigation(groups, query);
  const hrefOf = (item) => (item.search ? `${item.to}?${item.search}` : item.to);

  function openResult(item) {
    if (!item) return;
    setQuery('');
    searchRef.current?.blur();
    navigate(hrefOf(item));
  }

  function onSearchKey(event) {
    if (event.key === 'Escape') { setQuery(''); return; }
    if (event.key === 'Enter') { openResult(results[picked]); return; }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const step = event.key === 'ArrowDown' ? 1 : -1;
    setPicked((current) => (current + step + results.length) % (results.length || 1));
  }

  async function signOut() {
    await auth.logout();
    navigate('/admin/login', { replace: true });
  }

  async function submitPassword(e) {
    e.preventDefault();
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      toast.error('New passwords do not match.');
      return;
    }
    setPwBusy(true);
    try {
      await authApi.changePassword('admin', {
        currentPassword: pwForm.currentPassword,
        newPassword: pwForm.newPassword,
      });
      toast.success('Admin password changed.');
      setPwOpen(false);
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      toast.error(extractError(err, 'Could not change password.'));
    } finally {
      setPwBusy(false);
    }
  }

  const initial = (auth.user?.name || 'A').slice(0, 1).toUpperCase();
  const railMode = collapsed && !mobileOpen;

  return (
    <div className={`font-admin text-[13px] leading-normal text-admin-text tabular-nums antialiased min-h-screen flex bg-admin-surface [&_*]:box-border [&_*::before]:box-border [&_*::after]:box-border [&_button]:font-inherit [&_input]:font-inherit [&_select]:font-inherit [&_textarea]:font-inherit [&_a]:text-inherit [&_a]:no-underline [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-admin-ink [&_:focus-visible]:outline-offset-2 [&_:focus-visible]:rounded`}>
      {mobileOpen && <button className="hidden max-[900px]:block max-[900px]:fixed max-[900px]:inset-0 max-[900px]:z-[79] max-[900px]:border-0 max-[900px]:bg-[rgb(16_24_40_/_48%)]" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />}

      <aside className={`${railMode ? 'w-[72px] basis-[72px]' : 'w-[256px] basis-[256px]'} shrink-0 h-screen sticky top-0 z-[80] flex flex-col bg-admin-ink text-admin-white transition-all duration-200 max-[900px]:fixed max-[900px]:left-0 ${mobileOpen ? '' : 'max-[900px]:-translate-x-full'}`} aria-label="Admin sidebar">
        <div className="h-16 shrink-0 flex items-center gap-3 px-5 border-b border-admin-white-7">
          <BrandMark className="w-8 h-8 shrink-0 object-contain" alt="" />
          {!railMode && <strong className="text-[15px]">HotelUpWala</strong>}
          {mobileOpen && <button type="button" className="ml-auto bg-transparent border-0 text-admin-white cursor-pointer" aria-label="Close navigation" onClick={() => setMobileOpen(false)}><X size={18} /></button>}
        </div>
        <nav className="flex-1 overflow-y-auto px-3 py-3" aria-label="Admin navigation">
          {groups.map((group) => (
            <section key={group.id} className="mb-4">
              {railMode ? <div className="h-px mb-3 bg-admin-white-7" /> : <h2 className="m-0 mb-1 px-3 text-xs font-medium text-admin-sidebar-subtle">{group.title}</h2>}
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isNavItemActive(item, location);
                return (
                  <Link key={hrefOf(item)} to={hrefOf(item)} aria-current={active ? 'page' : undefined} aria-label={item.label} title={railMode ? item.label : undefined}
                    className={`h-9 mb-0.5 flex items-center gap-3 rounded-lg px-3 ${railMode ? 'justify-center' : ''} ${active ? 'bg-admin-white-8 font-semibold shadow-[inset_3px_0_0_#fa8736]' : 'opacity-75 hover:opacity-100 hover:bg-admin-white-8'}`}>
                    <Icon size={17} strokeWidth={1.8} className="shrink-0" />
                    {!railMode && <span className="truncate">{item.label}</span>}
                  </Link>
                );
              })}
            </section>
          ))}
        </nav>
      </aside>

      <div className="min-w-0 flex-1 flex flex-col">
        <header className="h-16 shrink-0 sticky top-0 z-[60] flex items-center gap-3 px-5 bg-admin-white border-b border-admin-border-muted">
          <button type="button" className="hidden max-[900px]:grid w-9 h-9 shrink-0 place-items-center bg-transparent border-0 cursor-pointer" aria-label="Open navigation" onClick={() => setMobileOpen(true)}><Menu size={20} /></button>
          <button type="button" className="grid max-[900px]:hidden w-9 h-9 shrink-0 place-items-center bg-transparent border-0 rounded-lg cursor-pointer hover:bg-admin-surface" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => setCollapsed((value) => !value)}>
            {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
          </button>
          <div className="relative flex-1 max-w-[460px]">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-admin-muted" />
            <input ref={searchRef} type="search" value={query} placeholder="Search pages (Ctrl+K)" aria-label="Search admin pages"
              onChange={(e) => { setQuery(e.target.value); setPicked(0); }} onKeyDown={onSearchKey} onBlur={() => setQuery('')}
              className="w-full h-10 pl-9 pr-3 rounded-lg border border-solid border-admin-border-muted bg-admin-surface outline-none focus:bg-admin-white focus:border-admin-ink" />
            {query.trim() && (
              <ul className="absolute left-0 right-0 top-11 m-0 p-1 list-none max-h-80 overflow-y-auto rounded-lg border border-solid border-admin-border-muted bg-admin-white shadow-lg">
                {results.map((item, index) => (
                  <li key={hrefOf(item)}>
                    <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => openResult(item)} className={`w-full flex justify-between gap-3 px-3 py-2 rounded-md border-0 cursor-pointer text-left ${index === picked ? 'bg-admin-surface' : 'bg-transparent'}`}>
                      <span>{item.label}</span><small className="text-admin-muted">{item.group}</small>
                    </button>
                  </li>
                ))}
                {!results.length && <li className="px-3 py-2 text-admin-muted">No page matches “{query}”.</li>}
              </ul>
            )}
          </div>
          <div className="ml-auto flex items-center gap-2">
            <AdminNotificationBell />
            <div className="relative" ref={profileRef}>
              <button type="button" className="flex items-center gap-[9px] py-1.5 pr-2 pl-1.5 border border-transparent rounded-full bg-transparent text-admin-muted cursor-pointer hover:bg-admin-surface [&[aria-expanded='true']]:bg-admin-surface max-[900px]:[&>svg]:hidden max-[900px]:p-0.5" aria-haspopup="menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((value) => !value)}>
                <span className="w-7.5 h-7.5 flex-[0_0_30px] grid place-items-center rounded-full text-admin-white bg-admin-ink text-[12.5px] font-semibold">{initial}</span>
                <span className="flex flex-col items-start leading-[1.2] text-left [&_strong]:max-w-[140px] [&_strong]:overflow-hidden [&_strong]:text-admin-ink [&_strong]:text-[13px] [&_strong]:font-semibold [&_strong]:text-ellipsis [&_strong]:whitespace-nowrap [&_small]:text-admin-muted [&_small]:text-[11.5px] max-[900px]:hidden"><strong>{auth.user?.name || 'Administrator'}</strong><small>{auth.user?.isSuperAdmin ? 'Super admin' : 'Admin'}</small></span>
                <ChevronDown size={14} />
              </button>
              {menuOpen && (
                <div className="absolute top-[calc(100% + 8px)] right-0 w-[240px] p-1.5 border border-admin-border rounded-[10px] bg-admin-white shadow-[0_12px_32px_rgb(16_24_40_/_16%),_0_2px_6px_rgb(16_24_40_/_8%)] z-[120]" role="menu">
                  <div className="flex flex-col pt-2 px-2.5 pb-2.5 border-b border-admin-border-muted mb-1.5 [&_strong]:text-admin-ink [&_strong]:text-[13px] [&_small]:overflow-hidden [&_small]:text-admin-muted [&_small]:text-xs [&_small]:text-ellipsis"><strong>{auth.user?.name || 'Administrator'}</strong><small>{auth.user?.email || 'Admin account'}</small></div>
                  <button type="button" role="menuitem" className="w-full flex items-center gap-2 min-h-8 py-0 px-2.5 border-0 rounded-md text-admin-text bg-transparent text-[13px] text-left cursor-pointer enabled:hover:bg-admin-surface enabled:hover:text-admin-ink disabled:text-admin-subtle disabled:cursor-not-allowed [&.danger]:text-admin-danger [&.danger:hover:not(:disabled)]:bg-admin-danger-bg [&.success]:text-admin-success" onClick={() => { setMenuOpen(false); setPwOpen(true); }}><KeyRound size={15} /> Change password</button>
                  <div className="h-px my-[5px] mx-1.5 bg-admin-border-muted" role="separator" />
                  <button type="button" role="menuitem" className="w-full flex items-center gap-2 min-h-8 py-0 px-2.5 border-0 rounded-md text-admin-text bg-transparent text-[13px] text-left cursor-pointer enabled:hover:bg-admin-surface enabled:hover:text-admin-ink disabled:text-admin-subtle disabled:cursor-not-allowed [&.danger]:text-admin-danger [&.danger:hover:not(:disabled)]:bg-admin-danger-bg [&.success]:text-admin-success danger" onClick={signOut}><LogOut size={15} /> Sign out</button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="w-full max-w-[1480px] flex-1 my-0 mx-auto pt-6 px-7 pb-12 max-[1200px]:px-5 max-[640px]:pt-4.5 max-[640px]:px-3.5 max-[640px]:pb-9" id="admin-main">{children || <Outlet />}</main>
      </div>

      {pwOpen && (
        <div className="fixed inset-0 z-[200] grid place-items-center p-5 bg-[rgb(16_24_40_/_48%)]" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setPwOpen(false); }}>
          <section className="w-[min(520px,_100%)] max-h-[90vh] overflow-y-auto p-5.5 rounded-xl bg-admin-white shadow-[0_12px_32px_rgb(16_24_40_/_16%),_0_2px_6px_rgb(16_24_40_/_8%)] max-[640px]:p-4.5" role="dialog" aria-modal="true" aria-label="Change password">
            <div className="flex items-start justify-between mb-4 [&_h2]:m-0 [&_h2]:text-admin-ink [&_h2]:text-[17px] [&_h2]:font-[650]">
              <div><h2>Change password</h2></div>
              <button className="w-[34px] h-[34px] inline-grid place-items-center shrink-0 border border-transparent rounded-md text-admin-muted bg-transparent cursor-pointer transition-colors duration-150 enabled:hover:text-admin-ink enabled:hover:bg-admin-surface [&.active]:text-admin-ink [&.active]:bg-admin-surface disabled:opacity-50 disabled:cursor-not-allowed" onClick={() => setPwOpen(false)} aria-label="Close" data-tw-admin-icon-button="" ><X size={18} /></button>
            </div>
            <form className="flex flex-col gap-3.5 [&_label]:flex [&_label]:flex-col [&_label]:gap-1.5 [&_label]:text-admin-text [&_label]:text-[13px] [&_label]:font-medium [&_input]:w-full [&_input]:min-h-[38px] [&_input]:py-2 [&_input]:px-[11px] [&_input]:border [&_input]:border-admin-border [&_input]:rounded-md [&_input]:outline-none [&_input]:text-admin-ink [&_input]:bg-admin-white [&_input]:text-[13px] [&_select]:w-full [&_select]:min-h-[38px] [&_select]:py-2 [&_select]:px-[11px] [&_select]:border [&_select]:border-admin-border [&_select]:rounded-md [&_select]:outline-none [&_select]:text-admin-ink [&_select]:bg-admin-white [&_select]:text-[13px] [&_textarea]:w-full [&_textarea]:min-h-[38px] [&_textarea]:py-2 [&_textarea]:px-[11px] [&_textarea]:border [&_textarea]:border-admin-border [&_textarea]:rounded-md [&_textarea]:outline-none [&_textarea]:text-admin-ink [&_textarea]:bg-admin-white [&_textarea]:text-[13px] [&_textarea]:resize-y [&_input:focus]:border-admin-ink [&_input:focus]:shadow-[0_0_0_3px_#142a431f] [&_select:focus]:border-admin-ink [&_select:focus]:shadow-[0_0_0_3px_#142a431f] [&_textarea:focus]:border-admin-ink [&_textarea:focus]:shadow-[0_0_0_3px_#142a431f] [&_input[type=checkbox]]:w-4 [&_input[type=checkbox]]:h-4 [&_input[type=checkbox]]:min-h-4 [&_input[type=checkbox]]:flex-[0_0_16px] [&_input[type=checkbox]]:m-0 [&_input[type=checkbox]]:p-0 [&_input[type=checkbox]]:accent-admin-ink [&_[data-tw-admin-image-input]]:hidden [&_[data-tw-homepage-visibility-toggle]]:inline-flex [&_[data-tw-homepage-visibility-toggle]]:flex-row [&_[data-tw-homepage-visibility-toggle]]:items-center [&_[data-tw-homepage-visibility-toggle]_input[type=checkbox]]:min-h-[15px] [&_[data-tw-homepage-visibility-toggle]_input[type=checkbox]]:p-0 [&_[data-tw-homepage-visibility-toggle]_input[type=checkbox]]:border-0 gap-3" onSubmit={submitPassword}>
              <label>
                Current password
                <input type="password" required value={pwForm.currentPassword} onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })} />
              </label>
              <label>
                New password (min 8 chars, letter + number)
                <input type="password" required minLength={8} value={pwForm.newPassword} onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })} />
              </label>
              <label>
                Confirm new password
                <input type="password" required minLength={8} value={pwForm.confirmPassword} onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })} />
              </label>
              <div className="flex justify-end gap-2 mt-4.5" data-tw-admin-modal-actions="" >
                <button type="button" className="min-h-[34px] inline-flex items-center justify-center gap-1.5 py-0 px-[13px] border border-transparent rounded-md text-[13px] font-medium whitespace-nowrap cursor-pointer transition-colors duration-150 disabled:opacity-55 disabled:cursor-not-allowed [&.primary]:text-admin-white [&.primary]:bg-admin-ink [&.primary:hover:not(:disabled)]:bg-admin-ink-hover [&.secondary]:text-admin-text [&.secondary]:border-admin-border [&.secondary]:bg-admin-white [&.secondary:hover:not(:disabled)]:border-admin-border-strong [&.secondary:hover:not(:disabled)]:bg-admin-surface [&.danger]:text-admin-danger [&.danger]:border-admin-danger-border [&.danger]:bg-admin-danger-bg [&.danger-solid]:text-admin-white [&.danger-solid]:bg-admin-danger [&.danger-solid:hover:not(:disabled)]:bg-admin-danger-hover [&.success]:text-admin-success [&.success]:border-admin-success-border [&.success]:bg-admin-success-bg [&.wide]:w-full [&.wide]:min-h-[42px] secondary" onClick={() => setPwOpen(false)} data-tw-admin-button="" >Cancel</button>
                <button type="submit" className="min-h-[34px] inline-flex items-center justify-center gap-1.5 py-0 px-[13px] border border-transparent rounded-md text-[13px] font-medium whitespace-nowrap cursor-pointer transition-colors duration-150 disabled:opacity-55 disabled:cursor-not-allowed [&.primary]:text-admin-white [&.primary]:bg-admin-ink [&.primary:hover:not(:disabled)]:bg-admin-ink-hover [&.secondary]:text-admin-text [&.secondary]:border-admin-border [&.secondary]:bg-admin-white [&.secondary:hover:not(:disabled)]:border-admin-border-strong [&.secondary:hover:not(:disabled)]:bg-admin-surface [&.danger]:text-admin-danger [&.danger]:border-admin-danger-border [&.danger]:bg-admin-danger-bg [&.danger-solid]:text-admin-white [&.danger-solid]:bg-admin-danger [&.danger-solid:hover:not(:disabled)]:bg-admin-danger-hover [&.success]:text-admin-success [&.success]:border-admin-success-border [&.success]:bg-admin-success-bg [&.wide]:w-full [&.wide]:min-h-[42px] primary" disabled={pwBusy} data-tw-admin-button="" >{pwBusy ? 'Updating…' : 'Update password'}</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}