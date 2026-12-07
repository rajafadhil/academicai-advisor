"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Navigation } from "./Navigation";
import { Bell, Search, Loader2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

interface AppShellProps {
  children: React.ReactNode;
  title: string;
  subtitle?: string;
}

export const AppShell: React.FC<AppShellProps> = ({ children, title, subtitle }) => {
  const router = useRouter();
  const { token, isLoading, aiMode, aiModel } = useAuth();

  useEffect(() => {
    if (!isLoading && !token) {
      router.replace("/login");
    }
  }, [isLoading, token, router]);

  if (isLoading || !token) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3 text-slate-500">
        <Loader2 className="w-8 h-8 animate-spin text-blue-900" />
        <p className="text-xs font-medium">Memuat sesi akademik Anda...</p>
      </div>
    );
  }

  const aiLabel =
    aiMode === "google-gemma"
      ? `AI Engine: Google Gemma (${aiModel || "gemma-4-26b-a4b-it"})`
      : aiMode === "local-fallback"
      ? "AI Engine: Local Semantic"
      : aiMode === "offline"
      ? "AI Engine: Offline"
      : "AI Engine: Checking...";

  const isOffline = aiMode === "offline";

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Sidebar Nav */}
      <Navigation />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Topbar */}
        <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between sticky top-0 z-30 shadow-xs">
          <div>
            <h2 className="text-lg font-bold text-slate-800 tracking-tight leading-none">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-slate-500 mt-1">{subtitle}</p>
            )}
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-slate-100 rounded-lg text-slate-500 text-xs w-64">
              <Search className="w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Cari mata kuliah, silabus, topik..."
                className="bg-transparent border-none outline-none w-full text-slate-700 placeholder-slate-400"
              />
            </div>

            <div className="relative cursor-pointer p-2 rounded-lg hover:bg-slate-100 text-slate-600 transition">
              <Bell className="w-4 h-4" />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-white" />
            </div>

            <div className="flex items-center gap-2 pl-2 border-l border-slate-200 text-xs">
              <span
                className={`w-2 h-2 rounded-full ${
                  isOffline ? "bg-rose-500" : "bg-emerald-500 animate-ping"
                }`}
              />
              <span className="font-semibold text-slate-700 hidden md:inline">
                {aiLabel}
              </span>
            </div>
          </div>
        </header>

        {/* Scrollable Page Body */}
        <main className="flex-1 p-6 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  );
};
