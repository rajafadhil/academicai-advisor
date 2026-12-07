"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { AppShell } from "@/components/shared/AppShell";
import { StudentProfile } from "@/types/academic";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import {
  Sparkles,
  Network,
  Sliders,
  MessageSquare,
  Award,
  BookOpen,
  Target,
  CheckCircle2,
  ArrowRight,
  TrendingUp,
  UserCheck,
  AlertCircle,
  Loader2,
} from "lucide-react";

export default function DashboardPage() {
  const { user, refreshUser } = useAuth();
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Editable form fields (UC-02 / FR-01)
  const [careerInterest, setCareerInterest] = useState("");
  const [semester, setSemester] = useState(5);
  const [ipk, setIpk] = useState(3.5);
  const [isSaving, setIsSaving] = useState(false);
  const [isSaved, setIsSaved] = useState(false);

  useEffect(() => {
    let mounted = true;
    async function loadProfile() {
      setIsLoading(true);
      setErrorMsg(null);
      try {
        const res = await apiFetch<{ success: boolean; student: StudentProfile }>(
          "/api/students/me"
        );
        if (mounted && res.student) {
          setProfile(res.student);
          setCareerInterest(res.student.minatKarir || "");
          setSemester(res.student.semester || 1);
          setIpk(res.student.ipk ?? 0);
        }
      } catch (err) {
        if (mounted) {
          setErrorMsg(
            err instanceof ApiError
              ? err.message
              : "Gagal memuat profil akademik mahasiswa."
          );
        }
      } finally {
        if (mounted) setIsLoading(false);
      }
    }
    loadProfile();
    return () => {
      mounted = false;
    };
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setErrorMsg(null);
    setIsSaved(false);

    try {
      const res = await apiFetch<{
        success: boolean;
        student: StudentProfile;
      }>("/api/students/me", {
        method: "PUT",
        body: JSON.stringify({
          minatKarir: careerInterest,
          semester: Number(semester),
          ipk: Number(ipk),
        }),
      });

      if (res.student) {
        setProfile((prev) => (prev ? { ...prev, ...res.student } : res.student));
      }
      await refreshUser();
      setIsSaved(true);
      setTimeout(() => setIsSaved(false), 3000);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : "Gagal menyimpan perubahan profil."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const displayName = profile?.nama || user?.nama || "Mahasiswa";
  const displayNim = profile?.nim || user?.nim || "-";
  const displayGpa = profile?.ipk ?? user?.ipk ?? 0;
  const displaySemester = profile?.semester ?? user?.semester ?? 1;
  const completedCredits = profile?.completedCredits ?? 0;
  const targetCredits = profile?.targetSks || 144;
  const dosenWali = profile?.dosenWali || user?.dosenWali || "Dr. Ani Wijaya, M.Kom";
  const sksPercentage = Math.min(
    100,
    Math.round((completedCredits / targetCredits) * 100)
  );

  return (
    <AppShell
      title="Dashboard Akademik Mahasiswa"
      subtitle={`Selamat datang kembali, ${displayName} (${displayNim})`}
    >
      <div className="space-y-6 max-w-7xl mx-auto">
        {errorMsg && (
          <div className="p-4 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-medium flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="bg-white p-5 rounded-2xl border border-slate-200 h-28 animate-pulse"
              />
            ))}
          </div>
        ) : (
          /* Quick Stats Grid */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  IPK Kumulatif
                </span>
                <div className="text-2xl font-extrabold text-blue-900 mt-1">
                  {displayGpa.toFixed(2)}
                </div>
                <span className="text-[11px] text-emerald-600 font-semibold flex items-center gap-1 mt-1">
                  <TrendingUp className="w-3 h-3" />{" "}
                  {displayGpa >= 3.5
                    ? "Sangat Memuaskan (Cum Laude Track)"
                    : displayGpa >= 3.0
                    ? "Memuaskan"
                    : "Perlu Peningkatan"}
                </span>
              </div>
              <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-900 flex items-center justify-center font-bold">
                <Award className="w-6 h-6" />
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Semester Aktif
                </span>
                <div className="text-2xl font-extrabold text-slate-800 mt-1">
                  Semester {displaySemester}
                </div>
                <span className="text-[11px] text-slate-500 mt-1 block">
                  {profile?.jurusan || "S1 Teknologi Informasi"}
                </span>
              </div>
              <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
                <BookOpen className="w-6 h-6" />
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
              <div className="flex-1 pr-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Progress Kelulusan SKS
                </span>
                <div className="text-2xl font-extrabold text-emerald-600 mt-1">
                  {completedCredits}{" "}
                  <span className="text-sm font-normal text-slate-400">
                    / {targetCredits} SKS
                  </span>
                </div>
                <div className="w-full bg-slate-100 h-2 rounded-full mt-2 overflow-hidden">
                  <div
                    className="bg-emerald-500 h-full rounded-full transition-all"
                    style={{ width: `${sksPercentage}%` }}
                  />
                </div>
              </div>
              <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold shrink-0">
                <Target className="w-6 h-6" />
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Dosen Pembimbing
                </span>
                <div className="text-sm font-bold text-slate-800 mt-1 leading-snug">
                  {dosenWali}
                </div>
                <span className="text-[11px] text-emerald-600 font-medium flex items-center gap-1 mt-1">
                  <CheckCircle2 className="w-3 h-3" />{" "}
                  {profile?.totalConsultations ?? 0} Konsultasi Tercatat
                </span>
              </div>
              <div className="w-12 h-12 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center font-bold">
                <UserCheck className="w-6 h-6" />
              </div>
            </div>
          </div>
        )}

        {/* Feature Entry Point Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <Link
            href="/consultation"
            className="group bg-gradient-to-br from-blue-900 to-indigo-900 text-white p-6 rounded-2xl shadow-md hover:shadow-xl transition-all hover:-translate-y-1 relative overflow-hidden"
          >
            <div className="absolute top-0 right-0 p-6 opacity-10 group-hover:opacity-20 transition">
              <MessageSquare className="w-32 h-32" />
            </div>
            <div className="w-10 h-10 rounded-xl bg-white/10 backdrop-blur-md flex items-center justify-center mb-4 text-emerald-300">
              <Sparkles className="w-5 h-5" />
            </div>
            <span className="text-xs font-bold uppercase tracking-wider text-blue-200">
              Core Feature
            </span>
            <h3 className="text-xl font-bold mt-1 text-white">Konsultasi AI</h3>
            <p className="text-blue-100 text-xs mt-2 leading-relaxed">
              Tanyakan rekomendasi mata kuliah berbasis AI dengan analisis prasyarat otomatis dan alasan transparan.
            </p>
            <div className="mt-5 flex items-center gap-2 text-xs font-bold text-emerald-300">
              <span>Mulai Konsultasi</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </div>
          </Link>

          <Link
            href="/study-path"
            className="group bg-white p-6 rounded-2xl border border-slate-200 shadow-xs hover:shadow-md transition-all hover:-translate-y-1"
          >
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-900 flex items-center justify-center mb-4">
              <Network className="w-5 h-5" />
            </div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Peta Kurikulum
            </span>
            <h3 className="text-xl font-bold mt-1 text-slate-900">Study Path Graph</h3>
            <p className="text-slate-500 text-xs mt-2 leading-relaxed">
              Visualisasi pohon mata kuliah interaktif dengan color coding lulus, berjalan, dan rekomendasi AI.
            </p>
            <div className="mt-5 flex items-center gap-2 text-xs font-bold text-blue-900">
              <span>Buka Study Path</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </div>
          </Link>

          <Link
            href="/simulation"
            className="group bg-white p-6 rounded-2xl border border-slate-200 shadow-xs hover:shadow-md transition-all hover:-translate-y-1"
          >
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4">
              <Sliders className="w-5 h-5" />
            </div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              What-if Analysis
            </span>
            <h3 className="text-xl font-bold mt-1 text-slate-900">Simulasi Rencana Studi</h3>
            <p className="text-slate-500 text-xs mt-2 leading-relaxed">
              Uji coba skenario pengambilan mata kuliah pilihan dan lihat dampaknya secara langsung tanpa risiko.
            </p>
            <div className="mt-5 flex items-center gap-2 text-xs font-bold text-emerald-600">
              <span>Jalankan Simulasi</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </div>
          </Link>
        </div>

        {/* Section UC-02: Form Profil Akademik & Minat Karir */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-6">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Profil Preferensi Akademik & Minat Karir
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                AI menggunakan informasi ini untuk memberikan rekomendasi mata kuliah yang personal dan relevan.
              </p>
            </div>
            {isSaved && (
              <span className="text-xs font-semibold px-3 py-1 bg-emerald-100 text-emerald-800 rounded-lg flex items-center gap-1.5 animate-in fade-in">
                <CheckCircle2 className="w-3.5 h-3.5" /> Tersimpan ke Database!
              </span>
            )}
          </div>

          <form onSubmit={handleSaveProfile} className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="md:col-span-1">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                Minat Karir & Spesialisasi
              </label>
              <input
                type="text"
                value={careerInterest}
                onChange={(e) => setCareerInterest(e.target.value)}
                placeholder="Contoh: Artificial Intelligence & Data Science"
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:border-blue-900 focus:outline-none transition"
              />
              <p className="text-[11px] text-slate-400 mt-1.5">
                Digunakan untuk semantic matching silabus MK.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                Semester Aktif (1 - 14)
              </label>
              <input
                type="number"
                min={1}
                max={14}
                value={semester}
                onChange={(e) => setSemester(Number(e.target.value))}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:border-blue-900 focus:outline-none transition font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                IPK Kumulatif (0.00 - 4.00)
              </label>
              <input
                type="number"
                step="0.01"
                min={0}
                max={4}
                value={ipk}
                onChange={(e) => setIpk(Number(e.target.value))}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:border-blue-900 focus:outline-none transition font-bold"
              />
            </div>

            <div className="md:col-span-3 flex justify-end">
              <button
                type="submit"
                disabled={isSaving || isLoading}
                className="px-6 py-2.5 bg-blue-900 hover:bg-blue-800 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow transition flex items-center gap-2"
              >
                {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{isSaving ? "Menyimpan..." : "Simpan Perubahan Profil"}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </AppShell>
  );
}
