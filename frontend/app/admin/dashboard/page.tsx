"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { AppShell } from "@/components/shared/AppShell";
import { AdminConsultationItem, AdminDashboardStats } from "@/types/academic";
import { apiFetch, ApiError } from "@/lib/api";
import {
  Users,
  Clock,
  CheckCircle2,
  AlertTriangle,
  BarChart3,
  ArrowRight,
  Sparkles,
  ShieldAlert,
  Loader2,
  AlertCircle,
} from "lucide-react";

const BAR_COLORS = [
  "bg-blue-900",
  "bg-emerald-600",
  "bg-amber-500",
  "bg-purple-600",
];

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [pendingConsultations, setPendingConsultations] = useState<
    AdminConsultationItem[]
  >([]);
  const [isLoading, setIsLoading] = useState(true);
  const [forbiddenMsg, setForbiddenMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    async function loadDashboard() {
      setIsLoading(true);
      setForbiddenMsg(null);
      setErrorMsg(null);

      try {
        const [statsRes, consultRes] = await Promise.all([
          apiFetch<{ success: boolean; stats: AdminDashboardStats }>(
            "/api/admin/dashboard/stats"
          ),
          apiFetch<{
            success: boolean;
            consultations: AdminConsultationItem[];
          }>("/api/admin/consultations?status=PENDING"),
        ]);

        if (!mounted) return;
        setStats(statsRes.stats);
        setPendingConsultations((consultRes.consultations || []).slice(0, 5));
      } catch (err) {
        if (!mounted) return;
        if (err instanceof ApiError && err.status === 403) {
          setForbiddenMsg(err.message || "Access denied: Admin role required");
        } else {
          setErrorMsg(
            err instanceof ApiError
              ? err.message
              : "Gagal memuat data dashboard admin."
          );
        }
      } finally {
        if (mounted) setIsLoading(false);
      }
    }

    loadDashboard();
    return () => {
      mounted = false;
    };
  }, []);

  if (forbiddenMsg) {
    return (
      <AppShell
        title="Dashboard Dosen Wali & Laporan"
        subtitle="Monitoring perkembangan studi mahasiswa bimbingan dan validasi rekomendasi AI"
      >
        <div className="max-w-xl mx-auto mt-12 bg-white border border-rose-200 rounded-2xl p-8 text-center shadow-sm space-y-4">
          <div className="w-14 h-14 bg-rose-50 text-rose-600 rounded-2xl mx-auto flex items-center justify-center">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <span className="inline-block text-[11px] font-mono font-bold uppercase px-2.5 py-1 rounded bg-rose-100 text-rose-800">
            HTTP 403 Forbidden
          </span>
          <h3 className="text-lg font-bold text-slate-900">
            403 {forbiddenMsg}
          </h3>
          <p className="text-xs text-slate-500 leading-relaxed">
            Halaman dan endpoint ini dilindungi Role-Based Access Control (RBAC).
            Akun dengan role <strong className="text-slate-700">MAHASISWA</strong>{" "}
            tidak memiliki izin mengakses modul Dosen / Admin.
          </p>
          <div className="pt-2">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-900 hover:bg-blue-800 text-white text-xs font-bold rounded-xl transition"
            >
              <span>Kembali ke Dashboard Mahasiswa</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </AppShell>
    );
  }

  const statCards = [
    {
      label: "Mahasiswa Terdaftar",
      value: stats ? String(stats.totalStudents) : "0",
      change: `${stats?.totalCourses ?? 0} mata kuliah aktif`,
      icon: Users,
      color: "text-blue-900 bg-blue-50",
    },
    {
      label: "Konsultasi Pending",
      value: stats ? String(stats.pendingCount) : "0",
      change: "Butuh validasi dosen wali",
      icon: Clock,
      color: "text-amber-700 bg-amber-50",
    },
    {
      label: "Konsultasi Approved",
      value: stats ? String(stats.approvedCount) : "0",
      change: `${stats?.approvalRate ?? 0}% tingkat persetujuan`,
      icon: CheckCircle2,
      color: "text-emerald-700 bg-emerald-50",
    },
    {
      label: "Catatan Revisi",
      value: stats ? String(stats.revisedCount) : "0",
      change: `Rata-rata AI: ${stats?.avgResponseTimeMs ?? 0}ms`,
      icon: AlertTriangle,
      color: "text-purple-700 bg-purple-50",
    },
  ];

  const careerInterests = stats?.careerDistribution || [];
  const topInterest = careerInterests.reduce(
    (best, cur) => (cur.count > (best?.count ?? -1) ? cur : best),
    careerInterests[0]
  );

  return (
    <AppShell
      title="Dashboard Dosen Wali & Laporan"
      subtitle="Monitoring perkembangan studi mahasiswa bimbingan dan validasi rekomendasi AI"
    >
      <div className="max-w-7xl mx-auto space-y-6">
        {errorMsg && (
          <div className="p-4 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-medium flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {isLoading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 flex items-center justify-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-5 h-5 animate-spin text-blue-900" />
            <span>Memuat statistik & laporan akademik...</span>
          </div>
        ) : (
          <>
            {/* Summary Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {statCards.map((s, idx) => {
                const Icon = s.icon;
                return (
                  <div
                    key={idx}
                    className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between"
                  >
                    <div>
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                        {s.label}
                      </span>
                      <div className="text-2xl font-extrabold text-slate-900 mt-1">
                        {s.value}
                      </div>
                      <span className="text-[11px] text-slate-500 font-medium mt-1 block">
                        {s.change}
                      </span>
                    </div>
                    <div
                      className={`w-12 h-12 rounded-xl flex items-center justify-center font-bold ${s.color}`}
                    >
                      <Icon className="w-6 h-6" />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Charts & Pending Table Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Laporan Distribusi Minat Karir (5 Cols) */}
              <div className="lg:col-span-5 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-5">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-blue-900" />
                    <h4 className="font-bold text-slate-900 text-sm">
                      Distribusi Minat Karir Mahasiswa
                    </h4>
                  </div>
                  <span className="text-[11px] text-slate-400 font-semibold">
                    Live Database
                  </span>
                </div>

                <p className="text-xs text-slate-500">
                  Data agregat dari profil akademik mahasiswa di PostgreSQL.
                </p>

                <div className="space-y-4">
                  {careerInterests.map((item, idx) => (
                    <div key={item.title} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="text-slate-700">{item.title}</span>
                        <span className="text-slate-900 font-bold">
                          {item.count} mhs ({item.percentage}%)
                        </span>
                      </div>
                      <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            BAR_COLORS[idx % BAR_COLORS.length]
                          } transition-all`}
                          style={{ width: `${item.percentage}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {topInterest && (
                  <div className="p-3 bg-blue-50 rounded-xl border border-blue-100 text-xs text-blue-900 flex items-start gap-2">
                    <Sparkles className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>Insight AI:</strong> Bidang minat tertinggi saat ini adalah{" "}
                      <em>{topInterest.title}</em> ({topInterest.percentage}% dari total{" "}
                      {stats?.totalStudents ?? 0} mahasiswa).
                    </span>
                  </div>
                )}
              </div>

              {/* List Konsultasi Menunggu Review (7 Cols) */}
              <div className="lg:col-span-7 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h4 className="font-bold text-slate-900 text-sm">
                      Permintaan Validasi Terbaru (Pending)
                    </h4>
                    <p className="text-xs text-slate-500">
                      Konsultasi AI mahasiswa yang memerlukan persetujuan Dosen Wali
                    </p>
                  </div>
                  <Link
                    href="/admin/validations"
                    className="text-xs font-bold text-blue-900 hover:text-blue-800 flex items-center gap-1"
                  >
                    <span>Lihat Semua</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                {pendingConsultations.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                    Semua konsultasi mahasiswa sudah divalidasi!
                  </div>
                ) : (
                  <div className="space-y-3">
                    {pendingConsultations.map((c) => (
                      <div
                        key={c.id}
                        className="p-4 bg-slate-50 hover:bg-slate-100/80 rounded-xl border border-slate-200 transition flex items-center justify-between"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-slate-900">
                              {c.student?.nama || "Mahasiswa"} ({c.student?.nim || "-"})
                            </span>
                            <span className="text-[10px] bg-amber-100 text-amber-800 font-bold px-2 py-0.5 rounded">
                              {c.statusValidasi}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 mt-1 line-clamp-1">
                            &ldquo;{c.pertanyaan}&rdquo;
                          </p>
                        </div>
                        <Link
                          href={`/admin/validations?id=${c.id}`}
                          className="px-3 py-1.5 bg-blue-900 hover:bg-blue-800 text-white rounded-lg text-xs font-bold shrink-0 ml-3"
                        >
                          Review
                        </Link>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
