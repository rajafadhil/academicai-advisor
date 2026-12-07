"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/shared/AppShell";
import { AIRecommendationCard } from "@/components/consultation/AIRecommendationCard";
import { AISkeletonLoader } from "@/components/consultation/AISkeletonLoader";
import { RecommendationItem } from "@/types/academic";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import {
  Send,
  Sparkles,
  RotateCcw,
  Bot,
  User,
  Info,
  CheckCircle2,
  Clock,
} from "lucide-react";

interface Message {
  id: string;
  sender: "user" | "assistant";
  text: string;
  recommendations?: RecommendationItem[];
  studyPathImpact?: string;
  responseTimeMs?: number;
  isError?: boolean;
  timestamp: string;
}

interface ConsultResponse {
  success: boolean;
  data: {
    consultationId: number;
    status: string;
    aiMode: string;
    responseTimeMs: number;
    confidenceScore: number;
    generalAdvice: string;
    studyPathImpact: string;
    recommendations: RecommendationItem[];
  };
}

export default function ConsultationPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [inputQuery, setInputQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [consultationId, setConsultationId] = useState<number | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);

  const studentName = user?.nama || "Mahasiswa";
  const studentGpa = user?.ipk ?? 0;
  const studentSem = user?.semester ?? 1;
  const studentInterest = user?.minatKarir || "Teknologi Informasi";

  useEffect(() => {
    if (messages.length === 0 && user) {
      setMessages([
        {
          id: "msg-init",
          sender: "assistant",
          text: `Halo ${user.nama}! Saya AcademicAI Advisor Anda. Berdasarkan data akademik Anda (Semester ${user.semester}, IPK ${user.ipk.toFixed(2)}, minat: "${user.minatKarir || "Teknologi Informasi"}"), silakan tanyakan rencana pengambilan mata kuliah atau jalur spesialisasi Anda.`,
          timestamp: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
        },
      ]);
    }
  }, [user, messages.length]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputQuery.trim();

    if (!trimmed || trimmed.length < 10) {
      setValidationError(
        "Pertanyaan tidak boleh kosong atau terlalu pendek (minimal 10 karakter)"
      );
      return;
    }

    if (trimmed.length > 500) {
      setValidationError("Pertanyaan terlalu panjang (maksimal 500 karakter)");
      return;
    }

    setValidationError(null);
    setInputQuery("");

    const userMsg: Message = {
      id: `msg-${Date.now()}`,
      sender: "user",
      text: trimmed,
      timestamp: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setIsLoading(true);

    try {
      const res = await apiFetch<ConsultResponse>("/api/consult", {
        method: "POST",
        body: JSON.stringify({
          question: trimmed,
          consultationId,
        }),
      });

      const result = res.data;
      setConsultationId(result.consultationId);

      const aiReply: Message = {
        id: `msg-${Date.now() + 1}`,
        sender: "assistant",
        text: result.generalAdvice,
        recommendations: result.recommendations,
        studyPathImpact: result.studyPathImpact,
        responseTimeMs: result.responseTimeMs,
        timestamp: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };

      setMessages((prev) => [...prev, aiReply]);
    } catch (err) {
      const errText =
        err instanceof ApiError
          ? err.message
          : "Gagal memproses konsultasi AI. Pastikan backend aktif.";

      setMessages((prev) => [
        ...prev,
        {
          id: `msg-err-${Date.now()}`,
          sender: "assistant",
          text: errText,
          isError: true,
          timestamp: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    setConsultationId(null);
    setValidationError(null);
    setMessages([
      {
        id: `msg-reset-${Date.now()}`,
        sender: "assistant",
        text: `Sesi percakapan baru dimulai (${studentName}). Konteks riwayat sebelumnya telah direset. Apa yang ingin Anda diskusikan untuk semester berikutnya?`,
        timestamp: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
      },
    ]);
  };

  const handleQuickPrompt = (prompt: string) => {
    setInputQuery(prompt);
    setValidationError(null);
  };

  return (
    <AppShell
      title="Konsultasi Akademik AI"
      subtitle="Dialog cerdas perencanaan studi dengan prinsip Explainable AI (XAI)"
    >
      <div className="max-w-4xl mx-auto flex flex-col h-[calc(100vh-140px)]">
        {/* Header Action Bar */}
        <div className="bg-white p-3 px-4 rounded-xl border border-slate-200 mb-3 flex items-center justify-between shadow-xs gap-2">
          <div className="flex items-center gap-2 text-xs text-slate-600 truncate">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
            <span className="truncate">
              Konteks Mahasiswa: <strong>{studentName}</strong> (Sem {studentSem}, IPK{" "}
              {studentGpa.toFixed(2)}) • Minat: {studentInterest}
            </span>
          </div>

          <button
            type="button"
            onClick={handleReset}
            className="text-xs text-slate-500 hover:text-slate-800 flex items-center gap-1.5 px-2.5 py-1 rounded-lg hover:bg-slate-100 transition shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Mulai Percakapan Baru</span>
          </button>
        </div>

        {/* Message Area */}
        <div className="flex-1 overflow-y-auto space-y-5 p-2 pr-3">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex gap-3 ${
                msg.sender === "user" ? "justify-end" : "justify-start"
              }`}
            >
              {msg.sender === "assistant" && (
                <div className="w-9 h-9 rounded-xl bg-blue-900 text-white flex items-center justify-center shrink-0 shadow-sm mt-0.5">
                  <Bot className="w-5 h-5 text-emerald-400" />
                </div>
              )}

              <div
                className={`max-w-[85%] rounded-2xl p-4 sm:p-5 shadow-xs ${
                  msg.sender === "user"
                    ? "bg-[#1e3a8a] text-white rounded-tr-xs"
                    : msg.isError
                    ? "bg-rose-50 text-rose-800 border border-rose-200 rounded-tl-xs"
                    : "bg-white text-slate-800 border border-slate-200 rounded-tl-xs"
                }`}
              >
                <div className="flex items-center justify-between gap-4 mb-2">
                  <span
                    className={`text-[11px] font-bold uppercase tracking-wider ${
                      msg.sender === "user"
                        ? "text-blue-200"
                        : msg.isError
                        ? "text-rose-700"
                        : "text-blue-900"
                    }`}
                  >
                    {msg.sender === "user" ? "Pertanyaan Anda" : "AcademicAI Advisor"}
                  </span>
                  <div className="flex items-center gap-2">
                    {typeof msg.responseTimeMs === "number" && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-500">
                        <Clock className="w-3 h-3" />
                        {msg.responseTimeMs}ms
                      </span>
                    )}
                    <span
                      className={`text-[10px] ${
                        msg.sender === "user" ? "text-blue-300" : "text-slate-400"
                      }`}
                    >
                      {msg.timestamp}
                    </span>
                  </div>
                </div>

                {/* Text Content */}
                <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.text}</p>

                {/* AI Recommendations Cards (Explainability Core) */}
                {msg.recommendations && msg.recommendations.length > 0 && (
                  <div className="mt-5 space-y-4">
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-600">
                      <Sparkles className="w-4 h-4 text-emerald-600" />
                      <span>Rekomendasi Terpilih (Explainable AI):</span>
                    </div>

                    {msg.recommendations.map((rec) => (
                      <AIRecommendationCard
                        key={rec.courseCode}
                        courseCode={rec.courseCode}
                        courseName={rec.courseName}
                        credits={rec.credits}
                        semester={rec.semester}
                        confidenceScore={rec.confidenceScore}
                        reasons={rec.reasons}
                        careerBenefit={rec.careerBenefit}
                        prerequisites={rec.prerequisites}
                        syllabusSnippet={rec.syllabusSnippet}
                        onSimulate={(code) => {
                          router.push(`/simulation?course=${code}`);
                        }}
                      />
                    ))}

                    {msg.studyPathImpact && (
                      <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <div>
                          <strong>Dampak Pada Jalur Kelulusan:</strong>{" "}
                          {msg.studyPathImpact}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {msg.sender === "user" && (
                <div className="w-9 h-9 rounded-xl bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 shadow-sm mt-0.5">
                  <User className="w-5 h-5" />
                </div>
              )}
            </div>
          ))}

          {/* Loading Skeleton */}
          {isLoading && (
            <div className="flex gap-3 justify-start">
              <div className="w-9 h-9 rounded-xl bg-blue-900 text-white flex items-center justify-center shrink-0">
                <Bot className="w-5 h-5 text-emerald-400" />
              </div>
              <div className="w-full max-w-[85%]">
                <AISkeletonLoader />
              </div>
            </div>
          )}
        </div>

        {/* Input Area with 10-char Validation */}
        <div className="pt-3">
          {/* Quick Prompts */}
          <div className="flex items-center gap-2 mb-2 overflow-x-auto pb-1 text-xs text-slate-600">
            <span className="text-[11px] font-semibold text-slate-400 shrink-0">
              Contoh Cepat:
            </span>
            <button
              type="button"
              onClick={() =>
                handleQuickPrompt(
                  "MK apa yang cocok untuk saya semester depan jika ingin fokus di Machine Learning?"
                )
              }
              className="px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg shrink-0 text-slate-700 transition"
            >
              Fokus Machine Learning
            </button>
            <button
              type="button"
              onClick={() =>
                handleQuickPrompt(
                  "Rekomendasi mata kuliah pilihan untuk karir MLOps & Cloud Engineer"
                )
              }
              className="px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg shrink-0 text-slate-700 transition"
            >
              Mata kuliah MLOps & Cloud
            </button>
            <button
              type="button"
              onClick={() =>
                handleQuickPrompt(
                  "Bagaimana jika saya tertarik di bidang Cyber Security dan Forensik?"
                )
              }
              className="px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg shrink-0 text-slate-700 transition"
            >
              Jalur Cyber Security
            </button>
          </div>

          <form
            onSubmit={handleSendMessage}
            className="bg-white p-2.5 rounded-2xl border border-slate-200 shadow-md"
          >
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={inputQuery}
                onChange={(e) => {
                  setInputQuery(e.target.value);
                  if (validationError && e.target.value.trim().length >= 10) {
                    setValidationError(null);
                  }
                }}
                placeholder="Tuliskan pertanyaan atau rencana akademik Anda (minimal 10 karakter)..."
                className="flex-1 px-3 py-2 text-sm bg-transparent outline-none text-slate-800 placeholder-slate-400"
              />
              <button
                type="submit"
                disabled={isLoading}
                className="px-4 py-2.5 bg-blue-900 hover:bg-blue-800 disabled:opacity-50 text-white rounded-xl font-bold text-xs flex items-center gap-2 transition shadow-xs"
              >
                <span>Kirim</span>
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>

            {validationError && (
              <div className="px-3 pt-2 text-[11px] text-rose-600 font-medium flex items-center gap-1">
                <Info className="w-3.5 h-3.5" />
                <span>{validationError}</span>
              </div>
            )}
          </form>
        </div>
      </div>
    </AppShell>
  );
}
