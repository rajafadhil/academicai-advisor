"use client";

import React, { useState, useEffect, useMemo } from "react";
import { AppShell } from "@/components/shared/AppShell";
import { StudyPathNode } from "@/components/study-path/StudyPathNode";
import { CourseNode, StudyPathSummary } from "@/types/academic";
import { apiFetch, ApiError } from "@/lib/api";
import { Filter, Info, AlertCircle, Loader2 } from "lucide-react";

interface StudyPathResponse {
  success: boolean;
  student: {
    id: number;
    nama: string;
    nim: string;
    semester: number;
    ipk: number;
    targetSks: number;
  };
  summary: StudyPathSummary;
  nodes: CourseNode[];
}

export default function StudyPathPage() {
  const [nodes, setNodes] = useState<CourseNode[]>([]);
  const [summary, setSummary] = useState<StudyPathSummary>({
    completedCredits: 0,
    currentCredits: 0,
    targetCredits: 144,
    progressPercent: 0,
    totalCourses: 0,
    completedCourses: 0,
    recommendedCourses: 0,
  });
  const [activeSemester, setActiveSemester] = useState<number>(5);
  const [selectedSemester, setSelectedSemester] = useState<number | "ALL">("ALL");
  const [filterStatus, setFilterStatus] = useState<string>("ALL");
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    async function loadStudyPath() {
      setIsLoading(true);
      setErrorMsg(null);
      try {
        const res = await apiFetch<StudyPathResponse>("/api/students/me/study-path");
        if (mounted) {
          setNodes(res.nodes || []);
          if (res.summary) setSummary(res.summary);
          if (res.student?.semester) setActiveSemester(res.student.semester);
        }
      } catch (err) {
        if (mounted) {
          setErrorMsg(
            err instanceof ApiError
              ? err.message
              : "Gagal memuat Study Path mahasiswa."
          );
        }
      } finally {
        if (mounted) setIsLoading(false);
      }
    }
    loadStudyPath();
    return () => {
      mounted = false;
    };
  }, []);

  const semesters = useMemo(() => {
    return Array.from(new Set(nodes.map((n) => n.semester))).sort((a, b) => a - b);
  }, [nodes]);

  const filteredCourses = useMemo(() => {
    return nodes.filter((c) => {
      if (selectedSemester !== "ALL" && c.semester !== selectedSemester) return false;
      if (filterStatus !== "ALL" && c.status !== filterStatus) return false;
      return true;
    });
  }, [nodes, selectedSemester, filterStatus]);

  return (
    <AppShell
      title="Study Path & Pohon Kurikulum"
      subtitle="Visualisasi alur mata kuliah, prasyarat keilmuan, dan rekomendasi lintasan studi AI"
    >
      <div className="space-y-6 max-w-7xl mx-auto">
        {errorMsg && (
          <div className="p-4 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-medium flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Progress & Legend Card */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Pencapaian Kurikulum
              </span>
              <h3 className="text-xl font-bold text-slate-900 mt-0.5">
                {summary.completedCredits} / {summary.targetCredits} SKS Selesai (
                {summary.progressPercent}%)
              </h3>
            </div>

            {/* Color Coding Legend */}
            <div className="flex flex-wrap items-center gap-3 text-xs font-medium">
              <div className="flex items-center gap-1.5 bg-emerald-50 text-emerald-800 px-2.5 py-1 rounded-md border border-emerald-200">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                <span>Lulus</span>
              </div>
              <div className="flex items-center gap-1.5 bg-amber-50 text-amber-800 px-2.5 py-1 rounded-md border border-amber-200">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                <span>Sedang Diambil</span>
              </div>
              <div className="flex items-center gap-1.5 bg-blue-50 text-blue-900 px-2.5 py-1 rounded-md border border-blue-200 font-bold">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-900" />
                <span>Rekomendasi AI</span>
              </div>
              <div className="flex items-center gap-1.5 bg-slate-50 text-slate-600 px-2.5 py-1 rounded-md border border-slate-200">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                <span>Belum Diambil</span>
              </div>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="w-full bg-slate-100 h-3 rounded-full overflow-hidden">
            <div
              className="bg-gradient-to-r from-emerald-500 to-teal-500 h-full rounded-full transition-all duration-500"
              style={{ width: `${summary.progressPercent}%` }}
            />
          </div>
        </div>

        {/* Filter Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-slate-200 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <Filter className="w-4 h-4 text-slate-400" />
            <span className="font-semibold text-slate-600">Semester:</span>
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => setSelectedSemester("ALL")}
                className={`px-2.5 py-1 rounded-md transition ${
                  selectedSemester === "ALL"
                    ? "bg-blue-900 text-white font-bold"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                Semua
              </button>
              {semesters.map((sem) => (
                <button
                  key={sem}
                  type="button"
                  onClick={() => setSelectedSemester(sem)}
                  className={`px-2.5 py-1 rounded-md transition ${
                    selectedSemester === sem
                      ? "bg-blue-900 text-white font-bold"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  Sem {sem}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-600">Status:</span>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-700 outline-none focus:border-blue-900"
            >
              <option value="ALL">Semua Status</option>
              <option value="COMPLETED">Lulus</option>
              <option value="CURRENT">Sedang Diambil</option>
              <option value="RECOMMENDED">Rekomendasi AI</option>
              <option value="UNTAKEN">Belum Diambil</option>
            </select>
          </div>

          <div className="text-slate-400 text-[11px] flex items-center gap-1">
            <Info className="w-3.5 h-3.5" />
            <span>Hover pada node untuk melihat prasyarat & alasan rekomendasi AI</span>
          </div>
        </div>

        {/* Timeline / Semester Tree View */}
        {isLoading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 flex items-center justify-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-5 h-5 animate-spin text-blue-900" />
            <span>Memuat data pohon kurikulum dari database...</span>
          </div>
        ) : (
          <div className="space-y-6">
            {semesters
              .filter((sem) => selectedSemester === "ALL" || selectedSemester === sem)
              .map((sem) => {
                const semCourses = filteredCourses.filter((c) => c.semester === sem);
                if (semCourses.length === 0) return null;

                const totalSemCredits = semCourses.reduce((sum, c) => sum + c.credits, 0);

                return (
                  <div
                    key={sem}
                    className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs"
                  >
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
                      <div className="flex items-center gap-2">
                        <span className="w-7 h-7 rounded-lg bg-blue-900 text-white font-bold flex items-center justify-center text-xs">
                          {sem}
                        </span>
                        <h4 className="text-sm font-bold text-slate-800">
                          Semester {sem}{" "}
                          {sem === activeSemester
                            ? "(Semester Berjalan & Saran AI)"
                            : ""}
                        </h4>
                      </div>
                      <span className="text-xs text-slate-500 font-semibold">
                        Total: {totalSemCredits} SKS
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-4 items-start">
                      {semCourses.map((course) => (
                        <StudyPathNode
                          key={course.code}
                          code={course.code}
                          name={course.name}
                          credits={course.credits}
                          semester={course.semester}
                          status={course.status}
                          grade={course.grade}
                          prerequisites={course.prerequisites}
                          aiReason={course.aiReason}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
