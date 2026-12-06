"use client";

import React, { useState, useEffect, useMemo } from "react";
import { AppShell } from "@/components/shared/AppShell";
import { StudyPathNode } from "@/components/study-path/StudyPathNode";
import { CourseNode, StudyPathSummary } from "@/types/academic";
import { apiFetch, ApiError } from "@/lib/api";
import {
  Sliders,
  RotateCcw,
  Sparkles,
  CheckCircle2,
  TrendingUp,
  Eye,
  AlertCircle,
  Loader2,
} from "lucide-react";

interface StudyPathResponse {
  success: boolean;
  summary: StudyPathSummary;
  nodes: CourseNode[];
}

export default function SimulationPage() {
  const [baseNodes, setBaseNodes] = useState<CourseNode[]>([]);
  const [completedCredits, setCompletedCredits] = useState<number>(0);
  const [simulatedCourseCode, setSimulatedCourseCode] = useState<string>("");
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    async function loadData() {
      setIsLoading(true);
      setErrorMsg(null);
      try {
        const res = await apiFetch<StudyPathResponse>("/api/students/me/study-path");
        if (!mounted) return;
        const nodes = res.nodes || [];
        setBaseNodes(nodes);
        setCompletedCredits(res.summary?.completedCredits || 0);

        const paramCourse =
          typeof window !== "undefined"
            ? new URLSearchParams(window.location.search).get("course")
            : null;

        if (paramCourse && nodes.some((n) => n.code === paramCourse)) {
          setSimulatedCourseCode(paramCourse);
        } else {
          const defaultChoice =
            nodes.find((n) => n.status === "RECOMMENDED") ||
            nodes.find((n) => n.status === "UNTAKEN");
          if (defaultChoice) setSimulatedCourseCode(defaultChoice.code);
        }
      } catch (err) {
        if (mounted) {
          setErrorMsg(
            err instanceof ApiError
              ? err.message
              : "Gagal memuat data kurikulum untuk simulasi."
          );
        }
      } finally {
        if (mounted) setIsLoading(false);
      }
    }
    loadData();
    return () => {
      mounted = false;
    };
  }, []);

  const availableChoices = useMemo(() => {
    return baseNodes.filter((c) => c.status !== "COMPLETED");
  }, [baseNodes]);

  const selectedCourse = useMemo(() => {
    return baseNodes.find((c) => c.code === simulatedCourseCode) || null;
  }, [baseNodes, simulatedCourseCode]);

  // Courses whose prerequisites include the simulated course
  const unlockedCourses = useMemo(() => {
    if (!simulatedCourseCode) return [];
    return baseNodes.filter(
      (c) =>
        c.code !== simulatedCourseCode &&
        c.status !== "COMPLETED" &&
        c.prerequisites.includes(simulatedCourseCode)
    );
  }, [baseNodes, simulatedCourseCode]);

  const unlockedCodeSet = useMemo(() => {
    return new Set(unlockedCourses.map((c) => c.code));
  }, [unlockedCourses]);

  // Preview semesters: show simulated course's semester + unlocked semesters (or semesters 5 & 6)
  const previewSemesters = useMemo(() => {
    const sems = new Set<number>();
    if (selectedCourse) sems.add(selectedCourse.semester);
    for (const u of unlockedCourses) sems.add(u.semester);
    if (sems.size === 0) {
      sems.add(5);
      sems.add(6);
    }
    return Array.from(sems).sort((a, b) => a - b);
  }, [selectedCourse, unlockedCourses]);

  const handleReset = () => {
    setSimulatedCourseCode("");
  };

  return (
    <AppShell
      title="Simulasi What-if (Uji Skenario Studi)"
      subtitle="Eksplorasi dampak pengambilan mata kuliah tanpa mengubah data permanen akademik"
    >
      <div className="max-w-7xl mx-auto space-y-4">
        {errorMsg && (
          <div className="p-4 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-medium flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Banner Alert Preview Only */}
        <div className="bg-amber-50 border border-amber-200 text-amber-900 px-4 py-3 rounded-xl flex items-center justify-between text-xs gap-3">
          <div className="flex items-center gap-2">
            <Eye className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              <strong>Mode Simulasi Aktif:</strong> Perubahan di halaman ini hanya bersifat kalkulasi simulasi sementara (frontend state). Data tidak disimpan ke database.
            </span>
          </div>
          <button
            type="button"
            onClick={handleReset}
            className="flex items-center gap-1.5 px-3 py-1 bg-white hover:bg-amber-100 border border-amber-300 rounded-lg text-amber-800 font-bold transition shadow-2xs shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Simulasi
          </button>
        </div>

        {isLoading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 flex items-center justify-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-5 h-5 animate-spin text-blue-900" />
            <span>Memuat graf prasyarat kurikulum...</span>
          </div>
        ) : (
          /* Split Screen Layout */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Sisi Kiri: Form & Kontrol Simulasi (4 Cols) */}
            <div className="lg:col-span-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-5">
              <div>
                <div className="flex items-center gap-2 text-blue-900 font-bold text-sm mb-1">
                  <Sliders className="w-4 h-4" />
                  <span>Pilih Mata Kuliah untuk Diuji</span>
                </div>
                <p className="text-xs text-slate-500">
                  Pilih mata kuliah di bawah untuk melihat efek penambahan SKS dan prasyarat terbuka di semester lanjutan.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                  Daftar Mata Kuliah Tersedia:
                </label>
                <select
                  value={simulatedCourseCode}
                  onChange={(e) => setSimulatedCourseCode(e.target.value)}
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-800 focus:bg-white focus:border-blue-900 focus:outline-none transition"
                >
                  <option value="">-- Pilih Mata Kuliah --</option>
                  {availableChoices.map((item) => (
                    <option key={item.code} value={item.code}>
                      {item.code} - {item.name} ({item.credits} SKS • Sem {item.semester})
                    </option>
                  ))}
                </select>
              </div>

              {/* Impact Calculation Card */}
              {selectedCourse ? (
                <div className="bg-blue-50/80 border border-blue-200 rounded-xl p-4 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-blue-900">
                    <Sparkles className="w-4 h-4 text-emerald-600" />
                    <span>Dampak Skenario ({selectedCourse.code}):</span>
                  </div>

                  <div className="space-y-2 text-xs text-slate-700">
                    <div className="flex items-start gap-2 bg-white p-2.5 rounded-lg border border-blue-100">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <div>
                        <strong>Proyeksi SKS Lulus:</strong> Bertambah{" "}
                        {selectedCourse.credits} SKS menjadi{" "}
                        <span className="text-blue-900 font-bold">
                          {completedCredits + selectedCourse.credits} SKS
                        </span>
                      </div>
                    </div>

                    <div className="flex items-start gap-2 bg-white p-2.5 rounded-lg border border-blue-100">
                      <TrendingUp className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <div>
                        <strong>Membuka Prasyarat:</strong>{" "}
                        {unlockedCourses.length > 0 ? (
                          <span className="font-bold text-slate-900">
                            {unlockedCourses
                              .map((u) => `${u.code} (${u.name})`)
                              .join(", ")}
                          </span>
                        ) : (
                          <span>
                            Mata kuliah spesialisasi akhir (tidak menjadi prasyarat MK lain).
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-4 bg-slate-50 rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-400">
                  Pilih mata kuliah di atas untuk melihat simulasi dampak.
                </div>
              )}

              <div className="pt-2 border-t border-slate-100">
                <span className="text-[11px] text-slate-400 block text-center">
                  Simulasi dihitung dari graf ketergantungan prasyarat di PostgreSQL.
                </span>
              </div>
            </div>

            {/* Sisi Kanan: Preview Study Path (8 Cols) */}
            <div className="lg:col-span-8 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h4 className="text-sm font-bold text-slate-900">
                    Preview Study Path (Dampak Skenario)
                  </h4>
                  <p className="text-xs text-slate-500">
                    Node berwarna biru menunjukkan mata kuliah yang disimulasikan dan MK lanjutan yang terbuka.
                  </p>
                </div>
                <span className="text-xs font-semibold px-2.5 py-1 bg-blue-100 text-blue-900 rounded-lg">
                  Live Preview
                </span>
              </div>

              <div className="space-y-5 pt-2">
                {previewSemesters.map((sem) => {
                  const semNodes = baseNodes.filter((c) => c.semester === sem);
                  if (semNodes.length === 0) return null;

                  return (
                    <div key={sem} className="pt-2 first:pt-0 border-t first:border-t-0 border-slate-100">
                      <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-2">
                        Semester {sem}:
                      </span>
                      <div className="flex flex-wrap gap-3">
                        {semNodes.map((c) => {
                          const isSimulated = c.code === simulatedCourseCode;
                          const isUnlocked = unlockedCodeSet.has(c.code);

                          return (
                            <StudyPathNode
                              key={c.code}
                              code={c.code}
                              name={c.name}
                              credits={c.credits}
                              semester={c.semester}
                              status={
                                isSimulated || isUnlocked ? "RECOMMENDED" : c.status
                              }
                              grade={c.grade}
                              prerequisites={c.prerequisites}
                              aiReason={
                                isSimulated
                                  ? "Sedang diuji dalam skenario simulasi What-if."
                                  : isUnlocked
                                  ? `Terbuka karena prasyarat ${simulatedCourseCode} terpenuhi di simulasi ini!`
                                  : c.aiReason
                              }
                            />
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
