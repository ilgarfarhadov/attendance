"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import {
  Search,
  User,
  Calendar,
  CheckCircle2,
  Clock,
  HelpCircle,
  XCircle,
  Video,
  Sparkles,
  AlertCircle,
  TrendingUp,
  WifiOff,
} from "lucide-react";

interface DailyAttendanceRecord {
  date: string;
  status: string;
}

interface StudentAttendance {
  contractNumber: string;
  fullName: string;
  overallAttendance: string;
  monthlyAttendance: string;
  onlineCount: string;
  presentCount: string;
  lateCount: string;
  excusedCount: string;
  absentCount: string;
  currentMonthName: string;
  shiftName?: string;
  dailyLogs: DailyAttendanceRecord[];
}


const LOCAL_STORAGE_KEY = "peerstack_last_attendance_data";

export default function Home() {
  const [contractSuffix, setContractSuffix] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [data, setData] = useState<StudentAttendance | null>(null);
  const [isOfflineData, setIsOfflineData] = useState<boolean>(false);

  useEffect(() => {
    const savedData = localStorage.getItem(LOCAL_STORAGE_KEY);

    if (savedData) {
      try {
        const parsed = JSON.parse(savedData);
        setTimeout(() => {
          setData(parsed);
          if (!navigator.onLine) {
            setIsOfflineData(true);
          }
        }, 0);
      } catch {
        localStorage.removeItem(LOCAL_STORAGE_KEY);
      }
    }

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contractSuffix.trim()) {
      setError("Zəhmət olmasa müqavilə nömrəsinin ardını daxil edin.");
      return;
    }

    setLoading(true);
    setError(null);
    setIsOfflineData(false);

    const fullContract = `PS290MQ${contractSuffix.trim().toUpperCase()}`;

    if (!navigator.onLine) {
      const savedData = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (savedData) {
        try {
          const parsed: StudentAttendance = JSON.parse(savedData);
          if (parsed.contractNumber.toUpperCase() === fullContract) {
            setData(parsed);
            setIsOfflineData(true);
            setLoading(false);
            return;
          }
        } catch {
          // ignore
        }
      }
      setError("İnternet bağlantısı yoxdur. Əvvəl axtarılan məlumat tapılmadı. İnterneti qoşub yenidən yoxlayın.");
      setLoading(false);
      return;
    }

    try {
      const res = await fetch(`/api/attendance?contract=${encodeURIComponent(fullContract)}`);
      const result = await res.json();

      if (!res.ok) {
        throw new Error(result.error || "Məlumat tapılmadı.");
      }

      setData(result);
      setIsOfflineData(false);
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(result));
    } catch (err: unknown) {
      const savedData = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (savedData) {
        try {
          const parsed: StudentAttendance = JSON.parse(savedData);
          if (parsed.contractNumber.toUpperCase() === fullContract) {
            setData(parsed);
            setIsOfflineData(true);
            setLoading(false);
            return;
          }
        } catch {
          // ignore
        }
      }

      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Xəta baş verdi. Yenidən cəhd edin.");
      }
    } finally {
      setLoading(false);
    }
  };

  const parsePercentage = (val: string) => {
    if (!val) return 0;
    const num = parseFloat(val.replace("%", "").replace(",", "."));
    return isNaN(num) ? 0 : Math.min(100, Math.max(0, num));
  };

  const getLastClassStatus = () => {
    if (!data || !data.dailyLogs || data.dailyLogs.length === 0) return null;
    const lastLog = data.dailyLogs[data.dailyLogs.length - 1];
    const st = lastLog.status.toLowerCase();
    
    let badgeBg = "bg-slate-800 text-slate-300 border-slate-700";
    const text = lastLog.status;
    const label = `${lastLog.date}: `;

    if (st.includes("present") || st === "p") {
      badgeBg = "bg-emerald-500/10 text-emerald-400 border-emerald-500/20";
    } else if (st.includes("late") || st === "l") {
      badgeBg = "bg-amber-500/10 text-amber-400 border-amber-500/20";
    } else if (st.includes("absent") || st === "a") {
      badgeBg = "bg-rose-500/10 text-rose-400 border-rose-500/20";
    } else if (st.includes("excused") || st === "e") {
      badgeBg = "bg-blue-500/10 text-blue-400 border-blue-500/20";
    } else if (st.includes("online")) {
      badgeBg = "bg-purple-500/10 text-purple-400 border-purple-500/20";
    }

    return (
      <span className={`inline-flex items-center gap-1 text-[11px] sm:text-xs px-2 py-0.5 rounded-md font-semibold border ${badgeBg}`}>
        <span className="opacity-70">{label}</span>
        <span>{text}</span>
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-indigo-500 selection:text-white relative overflow-hidden">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-96 bg-gradient-to-b from-indigo-900/30 via-purple-900/10 to-transparent blur-3xl -z-10 pointer-events-none" />
      <div className="absolute top-1/4 right-10 w-80 h-80 bg-blue-600/10 rounded-full blur-3xl -z-10 pointer-events-none" />

      {/* Header */}
      <header className="border-b border-slate-800/80 bg-slate-900/40 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center">
            <Image
              src="/Peerstack_logotype_white.png"
              alt="Peerstack Academy Tələbə Portalı"
              width={160}
              height={32}
              className="h-7 sm:h-8 w-auto object-contain"
              priority
            />
          </div>

          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 sm:px-3 sm:py-1 rounded-full text-[11px] sm:text-xs font-medium border ${
              isOnline
                ? "bg-indigo-500/10 text-indigo-400 border-indigo-500/20"
                : "bg-amber-500/10 text-amber-400 border-amber-500/20 animate-pulse"
            }`}
          >
            {isOnline ? (
              <>
                <Sparkles className="w-3.5 h-3.5" /> Canlı
              </>
            ) : (
              <>
                <WifiOff className="w-3.5 h-3.5" /> Offline
              </>
            )}
          </span>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-16 flex flex-col items-center">
        {/* Intro */}
        <div className="text-center max-w-xl mb-8">
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white mb-3">
            Davamiyyətinizi Yoxlayın
          </h2>
          <p className="text-slate-400 text-sm sm:text-base">
            Müqavilə nömrənizi daxil edərək dərslərdəki aktivliyinizi və aylıq davamiyyət göstəricinizi izləyin.
          </p>
        </div>

        {/* Search Card */}
        <div className="w-full bg-slate-900/60 border border-slate-800 rounded-2xl p-4 sm:p-6 shadow-2xl backdrop-blur-xl mb-8">
          <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1 flex items-center bg-slate-950 border border-slate-700/80 rounded-xl focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/20 transition-all overflow-hidden">
              <div className="bg-slate-800/80 text-slate-300 font-mono text-sm sm:text-base font-semibold px-3 sm:px-4 py-3 border-r border-slate-700 select-none flex items-center gap-1.5">
                <span>PS290MQ</span>
              </div>
              <input
                type="text"
                value={contractSuffix}
                onChange={(e) => setContractSuffix(e.target.value)}
                placeholder="məsələn: 045 və ya MQ101"
                className="w-full bg-transparent px-4 py-3 text-white placeholder-slate-500 text-sm sm:text-base focus:outline-none font-mono"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-medium px-6 py-3 rounded-xl transition-all shadow-lg shadow-indigo-600/25 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed text-sm sm:text-base cursor-pointer"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Axtarılır...</span>
                </>
              ) : (
                <>
                  <Search className="w-4 h-4" />
                  <span>Məlumatı Al</span>
                </>
              )}
            </button>
          </form>

          {error && (
            <div className="mt-4 p-3.5 bg-red-500/10 border border-red-500/20 rounded-xl flex items-center gap-3 text-red-400 text-sm animate-fade-in">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Offline Warning Banner */}
        {(isOfflineData || !isOnline) && data && (
          <div className="w-full mb-6 p-4 bg-amber-500/10 border border-amber-500/30 rounded-2xl flex items-start sm:items-center gap-3 text-amber-300 text-sm shadow-lg animate-fade-in">
            <WifiOff className="w-5 h-5 shrink-0 mt-0.5 sm:mt-0 text-amber-400" />
            <div className="flex-1">
              <p className="font-semibold text-amber-200">İnternet bağlantısı yoxdur (Offline Rejim)</p>
              <p className="text-xs text-amber-300/80 mt-0.5">
                Baxdığınız məlumatlar yaddaşda qalan sonuncu nəticədir. İnternet bərpa olunduqda məlumatları yeniləmək üçün təkrar yoxlayın.
              </p>
            </div>
          </div>
        )}

        {/* Results Container */}
        {data && (
          <div className="w-full space-y-6 animate-fade-in">
            {/* Student Header Info */}
            <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xl">
              <div className="flex items-center gap-3.5 sm:gap-4">
                <div className="h-12 w-12 sm:h-14 sm:w-14 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 shrink-0">
                  <User className="w-6 h-6 sm:w-7 sm:h-7" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h3 className="text-lg sm:text-xl font-bold text-white leading-tight">{data.fullName}</h3>
                    {getLastClassStatus()}
                  </div>
                  <div className="flex items-center gap-2 mt-1 flex-wrap">
                    <span className="text-[11px] sm:text-xs font-mono bg-slate-800 px-2.5 py-0.5 rounded-md text-indigo-300 font-semibold border border-slate-700">
                      {data.contractNumber}
                    </span>
                    <span className="text-[11px] sm:text-xs text-slate-400">• Peerstack Tələbəsi</span>
                    {data.shiftName && (
                      <span className="text-[10px] sm:text-xs bg-purple-500/10 text-purple-300 px-2.5 py-0.5 rounded-md font-semibold border border-purple-500/20">
                        {data.shiftName} Qrupu
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Attendance Percentages Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              {/* Overall Attendance */}
              <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xl flex flex-col justify-between relative overflow-hidden group">
                <div className="flex items-center justify-between mb-3 sm:mb-4">
                  <span className="text-xs sm:text-sm font-medium text-slate-400 flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-indigo-400" /> Ümumi Davamiyyət
                  </span>
                  <span className="text-[10px] sm:text-xs bg-indigo-500/10 text-indigo-400 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full font-semibold border border-indigo-500/20">
                    Bütün Kurs Üzrə
                  </span>
                </div>
                <div className="flex items-baseline gap-2 mb-3">
                  <span className="text-3xl sm:text-4xl font-extrabold text-white">{data.overallAttendance}</span>
                </div>
                {/* Progress Bar */}
                <div className="w-full bg-slate-800 h-2.5 rounded-full overflow-hidden">
                  <div
                    className="bg-gradient-to-r from-indigo-500 to-purple-500 h-full rounded-full transition-all duration-1000 ease-out"
                    style={{ width: `${parsePercentage(data.overallAttendance)}%` }}
                  />
                </div>
              </div>

              {/* Monthly Attendance */}
              <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xl flex flex-col justify-between relative overflow-hidden group">
                <div className="flex items-center justify-between mb-3 sm:mb-4">
                  <span className="text-xs sm:text-sm font-medium text-slate-400 flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-emerald-400" /> Aylıq Davamiyyət
                  </span>
                  <span className="text-[10px] sm:text-xs bg-emerald-500/10 text-emerald-400 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full font-semibold border border-emerald-500/20">
                    {data.currentMonthName || "Cari Ay"}
                  </span>
                </div>

                <div className="flex items-baseline gap-2 mb-3">
                  <span className="text-3xl sm:text-4xl font-extrabold text-white">{data.monthlyAttendance}</span>
                </div>
                {/* Progress Bar */}
                <div className="w-full bg-slate-800 h-2.5 rounded-full overflow-hidden">
                  <div
                    className="bg-gradient-to-r from-emerald-500 to-teal-400 h-full rounded-full transition-all duration-1000 ease-out"
                    style={{ width: `${parsePercentage(data.monthlyAttendance)}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Attendance Details Summary Grid */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 sm:p-6 shadow-xl">
              <h4 className="text-xs sm:text-sm font-semibold text-slate-400 uppercase tracking-wider mb-3 sm:mb-4">
                Dərs Davamiyyəti Göstəriciləri
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 sm:gap-3">
                {/* Present */}
                <div className="bg-slate-950/60 border border-emerald-500/20 rounded-xl p-3 sm:p-4 flex flex-col items-center justify-center text-center">
                  <div className="h-8 w-8 sm:h-9 sm:w-9 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center mb-1.5 sm:mb-2">
                    <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5" />
                  </div>
                  <span className="text-xl sm:text-2xl font-bold text-white">{data.presentCount}</span>
                  <span className="text-[11px] sm:text-xs text-slate-400 font-medium mt-0.5">İştirak edib</span>
                </div>

                {/* Late */}
                <div className="bg-slate-950/60 border border-amber-500/20 rounded-xl p-3 sm:p-4 flex flex-col items-center justify-center text-center">
                  <div className="h-8 w-8 sm:h-9 sm:w-9 rounded-lg bg-amber-500/10 text-amber-400 flex items-center justify-center mb-1.5 sm:mb-2">
                    <Clock className="w-4 h-4 sm:w-5 sm:h-5" />
                  </div>
                  <span className="text-xl sm:text-2xl font-bold text-white">{data.lateCount}</span>
                  <span className="text-[11px] sm:text-xs text-slate-400 font-medium mt-0.5">Gecikib</span>
                </div>

                {/* Excused */}
                <div className="bg-slate-950/60 border border-blue-500/20 rounded-xl p-3 sm:p-4 flex flex-col items-center justify-center text-center">
                  <div className="h-8 w-8 sm:h-9 sm:w-9 rounded-lg bg-blue-500/10 text-blue-400 flex items-center justify-center mb-1.5 sm:mb-2">
                    <HelpCircle className="w-4 h-4 sm:w-5 sm:h-5" />
                  </div>
                  <span className="text-xl sm:text-2xl font-bold text-white">{data.excusedCount}</span>
                  <span className="text-[11px] sm:text-xs text-slate-400 font-medium mt-0.5">İcazəli</span>
                </div>

                {/* Absent */}
                <div className="bg-slate-950/60 border border-rose-500/20 rounded-xl p-3 sm:p-4 flex flex-col items-center justify-center text-center">
                  <div className="h-8 w-8 sm:h-9 sm:w-9 rounded-lg bg-rose-500/10 text-rose-400 flex items-center justify-center mb-1.5 sm:mb-2">
                    <XCircle className="w-4 h-4 sm:w-5 sm:h-5" />
                  </div>
                  <span className="text-xl sm:text-2xl font-bold text-white">{data.absentCount}</span>
                  <span className="text-[11px] sm:text-xs text-slate-400 font-medium mt-0.5">Qayıb</span>
                </div>

                {/* Online */}
                <div className="bg-slate-950/60 border border-purple-500/20 rounded-xl p-3 sm:p-4 flex flex-col items-center justify-center text-center col-span-2 sm:col-span-1">
                  <div className="h-8 w-8 sm:h-9 sm:w-9 rounded-lg bg-purple-500/10 text-purple-400 flex items-center justify-center mb-1.5 sm:mb-2">
                    <Video className="w-4 h-4 sm:w-5 sm:h-5" />
                  </div>
                  <span className="text-xl sm:text-2xl font-bold text-white">{data.onlineCount}</span>
                  <span className="text-[11px] sm:text-xs text-slate-400 font-medium mt-0.5">Online dərs</span>
                </div>
              </div>
            </div>

            {/* Detailed Daily Attendance Log */}
            {data.dailyLogs && data.dailyLogs.length > 0 && (
              <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 sm:p-6 shadow-xl">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="text-xs sm:text-sm font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-indigo-400" /> Dərs Günləri Üzrə Detallı Jurnal
                  </h4>
                  <span className="text-xs text-slate-500">{data.dailyLogs.length} Dərs Qeydi</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 max-h-96 overflow-y-auto pr-1 custom-scrollbar">
                  {data.dailyLogs.map((log, idx) => {
                    const st = log.status.toLowerCase();
                    let badgeBg = "bg-slate-800 text-slate-300 border-slate-700";
                    let icon = null;

                    if (st.includes("present") || st === "p") {
                      badgeBg = "bg-emerald-500/10 text-emerald-400 border-emerald-500/20";
                      icon = <CheckCircle2 className="w-3.5 h-3.5" />;
                    } else if (st.includes("late") || st === "l") {
                      badgeBg = "bg-amber-500/10 text-amber-400 border-amber-500/20";
                      icon = <Clock className="w-3.5 h-3.5" />;
                    } else if (st.includes("absent") || st === "a") {
                      badgeBg = "bg-rose-500/10 text-rose-400 border-rose-500/20";
                      icon = <XCircle className="w-3.5 h-3.5" />;
                    } else if (st.includes("excused") || st === "e") {
                      badgeBg = "bg-blue-500/10 text-blue-400 border-blue-500/20";
                      icon = <HelpCircle className="w-3.5 h-3.5" />;
                    } else if (st.includes("online")) {
                      badgeBg = "bg-purple-500/10 text-purple-400 border-purple-500/20";
                      icon = <Video className="w-3.5 h-3.5" />;
                    }

                    return (
                      <div
                        key={idx}
                        className="bg-slate-950/80 border border-slate-800/80 rounded-xl p-3 flex flex-col justify-between gap-2 hover:border-slate-700 transition-all"
                      >
                        <span className="text-xs font-mono text-slate-300 font-medium">{log.date}</span>
                        <div className="flex items-center justify-between">
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-md font-semibold border ${badgeBg}`}
                          >
                            {icon}
                            <span>{log.status}</span>
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800/60 py-6 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} Peerstack Academy. Bütün hüquqlar qorunur.
      </footer>
    </div>
  );
}

