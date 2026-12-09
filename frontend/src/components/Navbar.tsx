'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Cpu, LogOut, LayoutDashboard, Wrench, BookOpen, LogIn } from 'lucide-react';
import { api, errorMessage, type User } from '@/utils/api';

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const [logoutError, setLogoutError] = useState('');
  useEffect(() => {
    let active = true;
    const refresh = () => {
      void api<{ user: User }>('/auth/profile').then(
        ({ user }) => { if (active) setUser(user); },
        () => { if (active) setUser(null); },
      );
    };
    refresh();
    window.addEventListener('repair-auth-changed', refresh);
    return () => {
      active = false;
      window.removeEventListener('repair-auth-changed', refresh);
    };
  }, [pathname]);

  async function handleLogout() {
    try {
      await api('/auth/signout', 'POST');
      setUser(null);
      setDropdownOpen(false);
      setLogoutError('');
      router.replace('/');
    } catch (cause) {
      setLogoutError(errorMessage(cause));
    }
  }

  const navLinks = [
    { name: 'Live Repair', href: '/diagnose', icon: Wrench },
    { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
    { name: 'Knowledge Base', href: '/knowledge-base', icon: BookOpen },
  ];

  return (
    <header className="sticky top-0 z-50 w-full px-3 py-3 sm:px-6">
      <div className="mx-auto max-w-7xl glass-panel rounded-2xl px-3 py-3 flex flex-wrap gap-3 items-center sm:px-6 justify-between shadow-xl">
        {/* Brand Logo */}
        <Link href="/" className="flex items-center gap-2 group">
          <div className="relative flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-accent shadow-lg shadow-primary/20">
            <Cpu className="w-5 h-5 text-white group-hover:rotate-12 transition-transform duration-300" />
            <div className="absolute inset-0 rounded-xl blur-md bg-primary/20 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
          </div>
          <span className="text-xl font-bold tracking-tight text-white">
            RepairAI <span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">Copilot</span>
          </span>
        </Link>

        {/* Desktop Navigation */}
        <nav aria-label="Main navigation" className="order-last flex w-full flex-wrap items-center gap-1 lg:order-none lg:w-auto">
          {navLinks.map((link) => {
            const isActive = pathname === link.href;
            const Icon = link.icon;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`flex items-center gap-2 px-2 py-2 rounded-xl text-xs sm:px-3 sm:text-sm font-medium transition-all duration-200 ${
                  isActive
                    ? 'bg-primary/10 text-primary glow-border'
                    : 'text-gray-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon className="w-4 h-4" />
                {link.name}
              </Link>
            );
          })}
        </nav>

        {/* User Account / Auth Actions */}
        <div className="relative">
          {user ? (
            <div className="flex items-center gap-3">
              <button
                onClick={() => setDropdownOpen(!dropdownOpen)} aria-label="Account menu" aria-expanded={dropdownOpen}
                className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 hover:border-primary/40 hover:bg-white/10 transition-all duration-200 cursor-pointer"
              >
                <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-primary to-accent flex items-center justify-center font-bold text-sm text-white">
                  {user.fullName.charAt(0)}
                </div>
                <span className="hidden sm:inline text-sm font-medium text-gray-200">{user.fullName}</span>
              </button>

              {dropdownOpen && (
                <div className="absolute right-0 top-12 w-48 glass-panel rounded-xl py-2 shadow-2xl border border-white/10 animate-in fade-in slide-in-from-top-2 duration-150">
                  <div className="px-4 py-2 border-b border-white/5">
                    <p className="text-xs text-gray-400 truncate">Logged in as</p>
                    <p className="text-sm text-white font-medium truncate">{user.email}</p>
                  </div>
                  <Link
                    href="/dashboard"
                    onClick={() => setDropdownOpen(false)}
                    className="flex items-center gap-2 px-4 py-2.5 text-sm text-gray-300 hover:text-white hover:bg-white/5 transition-colors"
                  >
                    <LayoutDashboard className="w-4 h-4 text-primary" />
                    My Dashboard
                  </Link>
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-red-400 hover:text-red-300 hover:bg-white/5 transition-colors text-left border-t border-white/5 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    Sign Out
                  </button>
                  {logoutError && <p role="alert" className="px-4 text-xs text-red-300">{logoutError}</p>}
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <Link
                href="/dashboard"
                className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-black bg-primary hover:bg-primary/90 hover:shadow-lg hover:shadow-primary/30 transition-all duration-200"
              >
                <LogIn className="w-4 h-4" />
                Sign In
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
