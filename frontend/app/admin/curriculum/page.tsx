"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { AppShell } from "@/components/shared/AppShell";
import { CourseRecord } from "@/types/academic";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import {
  Plus,
  Search,
  Trash2,
  Edit,
  X,
  Sparkles,
  CheckCircle2,
  FileText,
  ShieldAlert,
  ArrowRight,
  Loader2,
  AlertCircle,
} from "lucide-react";

interface CourseFormState {
  kodeMk: string;
  namaMk: string;
  sks: number;
  semesterIdeal: number;
  kategori: string;
  deskripsi: string;
  silabus: string;
  prereqInput: string;
}

const EMPTY_FORM: CourseFormState = {
  kodeMk: "",
  namaMk: "",
  sks: 3,
  semesterIdeal: 5,
  kategori: "Pilihan Peminatan",
  deskripsi: "",
  silabus: "",
  prereqInput: "",
};

export default function AdminCurriculumPage() {
  const { user } = useAuth();
  const [courses, setCourses] = useState<CourseRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState<CourseFormState>(EMPTY_FORM);

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successToast, setSuccessToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isForbidden = user && user.role !== "ADMIN";

  useEffect(() => {
    if (isForbidden) {
      setIsLoading(false);
      return;
    }
    let mounted = true;
    async function loadCourses() {
      setIsLoading(true);
      setErrorMsg(null);
      try {
        const res = await apiFetch<{
          success: boolean;
          courses: CourseRecord[];
        }>("/api/courses");
        if (mounted) {
          setCourses(res.courses || []);
        }
      } catch (err) {
        if (mounted) {
          setErrorMsg(
            err instanceof ApiError
              ? err.message
              : "Gagal memuat daftar mata kuliah."
          );
        }
      } finally {
        if (mounted) setIsLoading(false);
      }
    }
    loadCourses();
    return () => {
      mounted = false;
    };
  }, [isForbidden]);

  if (isForbidden) {
    return (
      <AppShell
        title="Manajemen Kurikulum & Embedding AI"
        subtitle="Kelola silabus dan deskripsi mata kuliah yang menjadi basis pengetahuan (knowledge base) AI"
      >
        <div className="max-w-xl mx-auto mt-12 bg-white border border-rose-200 rounded-2xl p-8 text-center shadow-sm space-y-4">
          <div className="w-14 h-14 bg-rose-50 text-rose-600 rounded-2xl mx-auto flex items-center justify-center">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <span className="inline-block text-[11px] font-mono font-bold uppercase px-2.5 py-1 rounded bg-rose-100 text-rose-800">
            HTTP 403 Forbidden
          </span>
          <h3 className="text-lg font-bold text-slate-900">
            403 Access denied: Admin role required
          </h3>
          <p className="text-xs text-slate-500">
            Hanya Dosen Wali / Admin yang dapat menambah, mengubah, atau menghapus mata kuliah kurikulum.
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

  const filteredCourses = courses.filter(
    (c) =>
      c.kodeMk.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.namaMk.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.kategori.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const openCreateModal = () => {
    setEditingId(null);
    setFormData(EMPTY_FORM);
    setErrorMsg(null);
    setIsModalOpen(true);
  };

  const openEditModal = (course: CourseRecord) => {
    setEditingId(course.id);
    setFormData({
      kodeMk: course.kodeMk,
      namaMk: course.namaMk,
      sks: course.sks,
      semesterIdeal: course.semesterIdeal,
      kategori: course.kategori,
      deskripsi: course.deskripsi,
      silabus: course.silabus,
      prereqInput: (course.prerequisites || []).map((p) => p.kodeMk).join(", "),
    });
    setErrorMsg(null);
    setIsModalOpen(true);
  };

  const handleSaveCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.kodeMk || !formData.namaMk) return;

    setIsSubmitting(true);
    setErrorMsg(null);

    const prerequisiteCodes = formData.prereqInput
      .split(",")
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);

    const payload = {
      kodeMk: formData.kodeMk.trim().toUpperCase(),
      namaMk: formData.namaMk.trim(),
      sks: Number(formData.sks),
      semesterIdeal: Number(formData.semesterIdeal),
      kategori: formData.kategori,
      deskripsi: formData.deskripsi.trim(),
      silabus: formData.silabus.trim(),
      prerequisiteCodes,
    };

    try {
      if (editingId !== null) {
        const res = await apiFetch<{
          success: boolean;
          course: CourseRecord;
        }>(`/api/admin/courses/${editingId}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        setCourses((prev) =>
          prev.map((c) => (c.id === editingId ? res.course : c))
        );
        setSuccessToast(
          `Mata kuliah ${res.course.kodeMk} berhasil diperbarui & di-re-embedding!`
        );
      } else {
        const res = await apiFetch<{
          success: boolean;
          course: CourseRecord;
        }>("/api/admin/courses", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setCourses((prev) => [res.course, ...prev]);
        setSuccessToast(
          `Mata kuliah ${res.course.kodeMk} berhasil ditambahkan dan siap dipakai AI!`
        );
      }

      setIsModalOpen(false);
      setFormData(EMPTY_FORM);
      setEditingId(null);
      setTimeout(() => setSuccessToast(null), 3500);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : "Gagal menyimpan data mata kuliah."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (course: CourseRecord) => {
    if (!confirm(`Yakin ingin menghapus mata kuliah ${course.kodeMk} - ${course.namaMk}?`)) {
      return;
    }

    setErrorMsg(null);
    try {
      await apiFetch(`/api/admin/courses/${course.id}`, {
        method: "DELETE",
      });
      setCourses((prev) => prev.filter((c) => c.id !== course.id));
      setSuccessToast(`Mata kuliah ${course.kodeMk} berhasil dihapus.`);
      setTimeout(() => setSuccessToast(null), 3000);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : "Gagal menghapus mata kuliah."
      );
    }
  };

  return (
    <AppShell
      title="Manajemen Kurikulum & Embedding AI"
      subtitle="Kelola silabus dan deskripsi mata kuliah yang menjadi basis pengetahuan (knowledge base) AI"
    >
      <div className="max-w-7xl mx-auto space-y-6">
        {successToast && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold flex items-center gap-2 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{successToast}</span>
          </div>
        )}

        {errorMsg && (
          <div className="p-4 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-medium flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Action Header & Search */}
        <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <div className="relative flex-1 min-w-[240px] max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari berdasarkan kode, nama, atau kategori..."
              className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none focus:border-blue-900 focus:bg-white transition"
            />
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="px-4 py-2.5 bg-blue-900 hover:bg-blue-800 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-xs transition"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Mata Kuliah Baru</span>
          </button>
        </div>

        {/* Courses Table */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          {isLoading ? (
            <div className="p-10 flex items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-5 h-5 animate-spin text-blue-900" />
              <span>Memuat kurikulum dari database...</span>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase font-bold text-[10px] tracking-wider">
                  <tr>
                    <th className="px-5 py-3.5">Kode</th>
                    <th className="px-5 py-3.5">Nama Mata Kuliah</th>
                    <th className="px-5 py-3.5">SKS</th>
                    <th className="px-5 py-3.5">Semester Ideal</th>
                    <th className="px-5 py-3.5">Kategori</th>
                    <th className="px-5 py-3.5">Prasyarat</th>
                    <th className="px-5 py-3.5">Status Vektor AI</th>
                    <th className="px-5 py-3.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {filteredCourses.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50/70 transition">
                      <td className="px-5 py-4 font-mono font-bold text-blue-900">
                        {c.kodeMk}
                      </td>
                      <td className="px-5 py-4">
                        <div className="font-bold text-slate-900 text-sm">
                          {c.namaMk}
                        </div>
                        <p className="text-[11px] text-slate-400 line-clamp-1 mt-0.5">
                          {c.deskripsi}
                        </p>
                      </td>
                      <td className="px-5 py-4 font-semibold">{c.sks} SKS</td>
                      <td className="px-5 py-4">Semester {c.semesterIdeal}</td>
                      <td className="px-5 py-4">
                        <span className="px-2 py-0.5 rounded-md font-semibold text-[10px] bg-slate-100 text-slate-700 border border-slate-200">
                          {c.kategori}
                        </span>
                      </td>
                      <td className="px-5 py-4 font-mono text-[11px] text-slate-500">
                        {c.prerequisites && c.prerequisites.length > 0
                          ? c.prerequisites.map((p) => p.kodeMk).join(", ")
                          : "-"}
                      </td>
                      <td className="px-5 py-4">
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          <Sparkles className="w-3 h-3 text-emerald-500" />
                          Embedded
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(c)}
                            className="p-1.5 hover:bg-slate-100 text-slate-600 rounded-lg transition"
                            title="Edit"
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(c)}
                            className="p-1.5 hover:bg-rose-50 text-rose-600 rounded-lg transition"
                            title="Hapus"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Modal Tambah / Edit MK */}
        {isModalOpen && (
          <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white w-full max-w-2xl max-h-[90vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95">
              <div className="p-5 bg-[#1e3a8a] text-white flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold">
                    {editingId !== null
                      ? `Edit Mata Kuliah (${formData.kodeMk})`
                      : "Tambah Mata Kuliah Baru"}
                  </h3>
                  <p className="text-xs text-blue-200 mt-0.5">
                    Field silabus dan deskripsi akan otomatis dikonversi menjadi embedding vektor untuk AI Advisor.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSaveCourse} className="p-6 overflow-y-auto space-y-4 text-xs">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Kode Mata Kuliah
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Contoh: TI310"
                      value={formData.kodeMk}
                      onChange={(e) =>
                        setFormData({ ...formData, kodeMk: e.target.value.toUpperCase() })
                      }
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono focus:border-blue-900 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Nama Mata Kuliah
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Contoh: Cloud Computing Architecture"
                      value={formData.namaMk}
                      onChange={(e) => setFormData({ ...formData, namaMk: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:border-blue-900 outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Beban SKS
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={8}
                      value={formData.sks}
                      onChange={(e) =>
                        setFormData({ ...formData, sks: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:border-blue-900 outline-none text-center font-bold"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Semester Ideal
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={8}
                      value={formData.semesterIdeal}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          semesterIdeal: Number(e.target.value),
                        })
                      }
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:border-blue-900 outline-none text-center font-bold"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Kategori
                    </label>
                    <select
                      value={formData.kategori}
                      onChange={(e) =>
                        setFormData({ ...formData, kategori: e.target.value })
                      }
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:border-blue-900 outline-none"
                    >
                      <option value="Wajib">Wajib</option>
                      <option value="Pilihan Peminatan">Pilihan Peminatan</option>
                      <option value="Wajib Prodi">Wajib Prodi</option>
                      <option value="Wajib Universitas">Wajib Universitas</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Kode Mata Kuliah Prasyarat (Opsional, pisahkan koma)
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: TI201, MAT202"
                    value={formData.prereqInput}
                    onChange={(e) =>
                      setFormData({ ...formData, prereqInput: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono focus:border-blue-900 outline-none"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Deskripsi Ringkas (Untuk Semantic Search)
                  </label>
                  <textarea
                    rows={2}
                    required
                    minLength={5}
                    placeholder="Jelaskan tujuan umum mata kuliah ini..."
                    value={formData.deskripsi}
                    onChange={(e) =>
                      setFormData({ ...formData, deskripsi: e.target.value })
                    }
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:border-blue-900 outline-none"
                  />
                </div>

                <div className="bg-blue-50/60 p-3 rounded-xl border border-blue-200/80">
                  <div className="flex items-center gap-1.5 text-blue-900 font-bold mb-1">
                    <FileText className="w-4 h-4" />
                    <span>Silabus Lengkap (Vector Embedding Corpus)</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mb-2">
                    Masukkan topik mingguan, kompetensi, dan teknologi yang dipelajari. Teks ini akan di-embedding untuk RAG Pipeline.
                  </p>
                  <textarea
                    rows={4}
                    required
                    minLength={5}
                    placeholder="Contoh: Docker, Kubernetes, CI/CD Pipeline, MLflow..."
                    value={formData.silabus}
                    onChange={(e) =>
                      setFormData({ ...formData, silabus: e.target.value })
                    }
                    className="w-full p-2.5 bg-white border border-blue-200 rounded-lg focus:border-blue-900 outline-none text-xs"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold rounded-lg transition"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-5 py-2 bg-blue-900 hover:bg-blue-800 disabled:opacity-50 text-white font-bold rounded-lg shadow-sm transition flex items-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                    <span>
                      {isSubmitting
                        ? "Menyimpan..."
                        : editingId !== null
                        ? "Simpan Perubahan & Re-embed"
                        : "Simpan & Buat Embedding"}
                    </span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
