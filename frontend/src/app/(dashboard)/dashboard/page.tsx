"use client";

import { useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { backtestAPI, analyticsAPI, aiAPI } from "@/lib/api";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Backtest, Overview, TimeAnalysis, RiskAnalysis } from "@/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip as RTooltip, ResponsiveContainer, Cell, PieChart, Pie,
} from "recharts";
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { BotIcon, SparklesIcon, AlertCircleIcon, SettingsIcon, Loader2Icon, Trash2Icon } from "lucide-react";
import Link from "next/link";

function formatDate(dateStr: string) {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  const pad = (num: number) => String(num).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

export default function DashboardPage() {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string>("");
  const [aiResult, setAiResult] = useState<string>("");
  const [aiLoading, setAiLoading] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  const [inputStartDate, setInputStartDate] = useState("");
  const [inputEndDate, setInputEndDate] = useState("");
  const [appliedStartDate, setAppliedStartDate] = useState("");
  const [appliedEndDate, setAppliedEndDate] = useState("");
  const isFiltered = !!appliedStartDate || !!appliedEndDate;

  const handleApplyFilter = () => {
    setAppliedStartDate(inputStartDate);
    setAppliedEndDate(inputEndDate);
  };

  const handleClearFilter = () => {
    setInputStartDate("");
    setInputEndDate("");
    setAppliedStartDate("");
    setAppliedEndDate("");
  };

  const { data: backtests } = useQuery({
    queryKey: ["backtests"],
    queryFn: () => backtestAPI.list().then(r => r.data as Backtest[]),
  });

  useEffect(() => {
    if (backtests?.length && !selectedId) setSelectedId(backtests[0]._id);
  }, [backtests, selectedId]);

  useEffect(() => {
    handleClearFilter();
  }, [selectedId]);

  const { data: overview, isLoading: loadingOverview } = useQuery({
    queryKey: ["overview", selectedId, appliedStartDate, appliedEndDate],
    queryFn: () => analyticsAPI.overview(selectedId, { 
      startDate: appliedStartDate || undefined, 
      endDate: appliedEndDate || undefined 
    }).then(r => r.data as Overview),
    enabled: !!selectedId,
  });

  const { data: timeData } = useQuery({
    queryKey: ["time", selectedId, appliedStartDate, appliedEndDate],
    queryFn: () => analyticsAPI.timeAnalysis(selectedId, { 
      startDate: appliedStartDate || undefined, 
      endDate: appliedEndDate || undefined 
    }).then(r => r.data as TimeAnalysis),
    enabled: !!selectedId,
  });

  const { data: riskData } = useQuery({
    queryKey: ["risk", selectedId, appliedStartDate, appliedEndDate],
    queryFn: () => analyticsAPI.riskAnalysis(selectedId, { 
      startDate: appliedStartDate || undefined, 
      endDate: appliedEndDate || undefined 
    }).then(r => r.data as RiskAnalysis),
    enabled: !!selectedId,
  });

  const runAI = async () => {
    if (!selectedId) return;
    setAiLoading(true);
    try {
      const { data } = await aiAPI.analyze(selectedId);
      setAiResult(data.analysis);
    } catch (e: any) {
      setAiResult(e.response?.data?.message || "AI analysis failed");
    } finally {
      setAiLoading(false);
    }
  };

  const handleDeleteBacktest = async () => {
    if (!selectedId) return;
    setDeleteLoading(true);
    try {
      await backtestAPI.delete(selectedId);
      const remaining = backtests?.filter(b => b._id !== selectedId);
      if (remaining && remaining.length > 0) {
        setSelectedId(remaining[0]._id);
      } else {
        setSelectedId("");
      }
      setDeleteDialogOpen(false);
      await queryClient.invalidateQueries({ queryKey: ["backtests"] });
    } catch (e) {
      console.error("Failed to delete backtest:", e);
      alert("Xóa backtest thất bại!");
    } finally {
      setDeleteLoading(false);
    }
  };

  if (!backtests?.length) {
    return (
      <div className="flex flex-col items-center justify-center py-32 text-center">
        <div className="mb-4 rounded-2xl bg-muted/50 p-6">
          <svg viewBox="0 0 24 24" className="h-12 w-12 text-muted-foreground" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M17 8l-5-5-5 5M12 3v12" />
          </svg>
        </div>
        <h2 className="text-xl font-bold">Chưa có dữ liệu</h2>
        <p className="mt-2 text-muted-foreground">Import file CSV backtest để bắt đầu phân tích</p>
        <Button className="mt-4" onClick={() => window.location.href = "/import"}>📥 Import CSV</Button>
      </div>
    );
  }

  const profitColor = "oklch(0.75 0.18 155)";
  const lossColor = "oklch(0.65 0.2 25)";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold">Dashboard</h1>
            <p className="text-muted-foreground">Phân tích kết quả backtest</p>
          </div>
          <div className="flex items-center gap-3">
          <Select value={selectedId} onValueChange={(v) => v && setSelectedId(v)}>
            <SelectTrigger className="w-64">
              <span className="truncate">
                {backtests?.find(b => b._id === selectedId)?.name || "Chọn backtest"}
              </span>
            </SelectTrigger>
            <SelectContent>
              {backtests?.map(b => (
                <SelectItem key={b._id} value={b._id}>{b.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          {selectedId && (
            <Button
              variant="outline"
              size="icon"
              className="text-destructive hover:bg-destructive/10 hover:text-destructive shrink-0 border-border"
              onClick={() => setDeleteDialogOpen(true)}
              disabled={deleteLoading}
              title="Xóa backtest"
            >
              <Trash2Icon className="h-4 w-4" />
            </Button>
          )}

          <Sheet>
            <SheetTrigger render={<Button variant="outline" onClick={!aiResult ? runAI : undefined} />}>
              🤖 AI Advisor
            </SheetTrigger>
            <SheetContent className="w-[500px] sm:max-w-[550px] border-l border-sidebar-border bg-background/95 backdrop-blur-md">
              <SheetHeader className="border-b border-sidebar-border pb-4">
                <SheetTitle className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/20 text-primary">
                    <BotIcon className="h-5 w-5" />
                  </div>
                  <span>AI Trading Advisor</span>
                </SheetTitle>
              </SheetHeader>
              <ScrollArea className="mt-4 h-[calc(100vh-100px)] px-2">
                {aiLoading ? (
                  <div className="flex flex-col items-center justify-center py-32 space-y-5">
                    <div className="relative flex h-20 w-20 items-center justify-center rounded-full bg-primary/10 shadow-lg shadow-primary/5">
                      <Loader2Icon className="absolute h-10 w-10 text-primary animate-spin" />
                      <SparklesIcon className="h-5 w-5 text-primary animate-pulse" />
                    </div>
                    <div className="text-center space-y-1">
                      <p className="font-semibold text-primary animate-pulse">Đang phân tích chiến lược...</p>
                      <p className="text-xs text-muted-foreground">Có thể mất từ 10-30 giây tùy thuộc vào AI Model</p>
                    </div>
                  </div>
                ) : aiResult?.startsWith("AI Analysis failed") ? (
                  <div className="mt-4 rounded-xl border border-destructive/20 bg-destructive/10 p-5 shadow-sm">
                    <div className="flex items-start gap-3">
                      <AlertCircleIcon className="h-5 w-5 text-destructive mt-0.5 shrink-0" />
                      <div className="space-y-3">
                        <h4 className="font-semibold text-destructive">Lỗi phân tích AI</h4>
                        <p className="text-sm text-destructive/90 leading-relaxed">{aiResult.replace("AI Analysis failed:", "").trim()}</p>
                        <div className="pt-2">
                          <Link href="/settings" className="inline-flex items-center gap-2 rounded-md bg-background/50 px-3 py-2 text-sm font-medium text-foreground border border-destructive/30 hover:bg-destructive/20 transition-colors">
                            <SettingsIcon className="h-4 w-4" /> Kiểm tra API Key
                          </Link>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : aiResult ? (
                  <div className="prose prose-invert max-w-none text-sm leading-7 text-foreground/80
                    prose-h3:text-cyan-400 prose-h3:font-bold prose-h3:text-base 
                    prose-h3:border-l-4 prose-h3:border-cyan-500 prose-h3:pl-3 prose-h3:py-1 prose-h3:bg-cyan-500/10 prose-h3:rounded-r-md
                    prose-h3:mt-6 prose-h3:mb-3
                    prose-p:mb-4
                    prose-strong:text-foreground prose-strong:font-semibold
                    prose-ul:list-disc prose-ol:list-decimal prose-ul:mb-4 prose-li:marker:text-cyan-500/50 prose-li:mb-1.5
                    mb-12 tracking-wide
                  ">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {aiResult}
                    </ReactMarkdown>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-32 text-center">
                    <div className="mb-6 flex h-24 w-24 items-center justify-center rounded-2xl bg-sidebar-accent shadow-inner">
                      <BotIcon className="h-12 w-12 text-muted-foreground/50" />
                    </div>
                    <h3 className="mb-2 text-xl font-bold text-foreground">Sẵn sàng phân tích</h3>
                    <p className="mb-8 max-w-[300px] text-sm text-muted-foreground leading-relaxed">
                      AI sẽ đọc và đánh giá toàn bộ dữ liệu giao dịch để tìm ra điểm mạnh, điểm yếu và đưa ra chiến lược tối ưu cho bạn.
                    </p>
                    <Button onClick={runAI} size="lg" className="gap-2 shadow-lg shadow-primary/20 hover:shadow-primary/40 transition-all">
                      <SparklesIcon className="h-4 w-4" /> Phân tích dữ liệu ngay
                    </Button>
                  </div>
                )}
              </ScrollArea>
            </SheetContent>
          </Sheet>
        </div>
      </div>

      {selectedId && (
        <div className="flex flex-wrap items-center gap-3 bg-muted/30 p-2.5 rounded-lg border border-border/50">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-muted-foreground">Từ ngày:</span>
            <Input
              type="date"
              className="w-36 h-9 bg-background"
              value={inputStartDate}
              onChange={(e) => setInputStartDate(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-muted-foreground">Đến ngày:</span>
            <Input
              type="date"
              className="w-36 h-9 bg-background"
              value={inputEndDate}
              onChange={(e) => setInputEndDate(e.target.value)}
            />
          </div>
          <Button size="sm" variant="secondary" onClick={handleApplyFilter} className="gap-2 h-9 px-4">
            🔍 Áp dụng
          </Button>
          {isFiltered && (
            <Button size="sm" variant="outline" onClick={handleClearFilter} className="gap-2 h-9 px-4 border-destructive/30 text-destructive hover:bg-destructive hover:text-destructive-foreground">
              <Trash2Icon className="h-3.5 w-3.5" /> Xóa bộ lọc
            </Button>
          )}
          {isFiltered && (
            <Badge variant="outline" className="ml-auto border-primary/20 bg-primary/5 text-primary text-xs py-1">
              Đang lọc dữ liệu từ {appliedStartDate ? new Date(appliedStartDate).toLocaleDateString('vi-VN') : "..."} đến {appliedEndDate ? new Date(appliedEndDate).toLocaleDateString('vi-VN') : "..."}
            </Badge>
          )}
        </div>
      )}
    </div>

      {/* KPI Cards */}
      {loadingOverview ? (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-32" />)}
        </div>
      ) : overview && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <KPICard title="Lợi nhuận ròng" value={`$${overview.netProfit.toFixed(2)}`}
            sub={`${overview.totalTrades} giao dịch`} positive={overview.netProfit > 0} />
          <KPICard title="Tỷ lệ thắng" value={`${overview.winRate.toFixed(1)}%`}
            sub={`${overview.winningTrades} Thắng / ${overview.losingTrades} Thua`} positive={overview.winRate > 50} />
          <KPICard title="Hệ số lợi nhuận (PF)" value={(overview.profitFactor === null || overview.profitFactor === undefined || overview.profitFactor === Infinity) ? "∞" : overview.profitFactor.toFixed(2)}
            sub={`Kỳ vọng: $${overview.expectancy}`} positive={overview.profitFactor === null || overview.profitFactor === undefined || overview.profitFactor === Infinity || overview.profitFactor > 1} />
          <KPICard title="Chỉ số Sharpe" value={overview.sharpeRatio.toFixed(2)}
            sub={`TG giữ lệnh TB: ${overview.avgDurationFormatted}`} positive={overview.sharpeRatio > 0} />
        </div>
      )}

      {/* Charts Row 1 */}
      {riskData && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle className="text-base">📈 Đường cong số dư (Balance Curve)</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={280}>
                <AreaChart data={riskData.equityCurve}>
                  <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.28 0.015 250)" />
                  <XAxis dataKey="index" tick={{ fontSize: 11 }} stroke="oklch(0.5 0 250)" />
                  <YAxis tick={{ fontSize: 11 }} stroke="oklch(0.5 0 250)" domain={["auto", "auto"]} />
                  <RTooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const data = payload[0].payload;
                        return (
                          <div className="bg-popover border border-border rounded-lg p-3 shadow-md text-xs space-y-1">
                            <p className="font-semibold text-muted-foreground">Giao dịch #{data.index + 1}</p>
                            <p className="text-foreground">
                              Số dư: <span className="font-mono font-bold">${(data.balance ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2 })}</span>
                            </p>
                            <p className={data.cumProfit >= 0 ? "text-profit" : "text-loss"}>
                              LN lũy kế: <span className="font-mono font-bold">{data.cumProfit >= 0 ? "+" : ""}${data.cumProfit.toLocaleString("en-US", { minimumFractionDigits: 2 })}</span>
                            </p>
                            <p className={data.profit >= 0 ? "text-profit" : "text-loss"}>
                              LN lệnh này: <span className="font-mono font-bold">{data.profit >= 0 ? "+" : ""}${data.profit.toLocaleString("en-US", { minimumFractionDigits: 2 })}</span>
                            </p>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Area type="monotone" dataKey="balance" stroke={profitColor} fill={profitColor} fillOpacity={0.15} strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-base">📉 Sụt giảm tài khoản (Drawdown)</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={280}>
                <AreaChart data={riskData.equityCurve}>
                  <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.28 0.015 250)" />
                  <XAxis dataKey="index" tick={{ fontSize: 11 }} stroke="oklch(0.5 0 250)" />
                  <YAxis tick={{ fontSize: 11 }} stroke="oklch(0.5 0 250)" />
                  <RTooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const data = payload[0].payload;
                        return (
                          <div className="bg-popover border border-border rounded-lg p-3 shadow-md text-xs space-y-1">
                            <p className="font-semibold text-muted-foreground">Giao dịch #{data.index + 1}</p>
                            <p className="text-loss">
                              Sụt giảm (Drawdown): <span className="font-mono font-bold">${data.drawdown.toLocaleString("en-US", { minimumFractionDigits: 2 })}</span>
                            </p>
                            <p className="text-foreground/80">
                              Số dư lúc sụt giảm: <span className="font-mono font-bold">${data.balance.toLocaleString("en-US", { minimumFractionDigits: 2 })}</span>
                            </p>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Area type="monotone" dataKey="drawdown" stroke={lossColor} fill={lossColor} fillOpacity={0.2} strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Charts Row 2: Time Analysis */}
      {timeData && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle className="text-base">🕐 Hiệu suất theo giờ</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={timeData.hourly.filter(h => h.trades > 0)}>
                  <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.28 0.015 250)" />
                  <XAxis dataKey="hour" tick={{ fontSize: 11 }} stroke="oklch(0.5 0 250)" tickFormatter={v => `${v}h`} />
                  <YAxis tick={{ fontSize: 11 }} stroke="oklch(0.5 0 250)" />
                  <RTooltip
                    contentStyle={{
                      backgroundColor: "var(--popover)",
                      borderColor: "var(--border)",
                      borderRadius: "var(--radius-md)",
                    }}
                    itemStyle={{ color: "var(--popover-foreground)" }}
                    labelStyle={{ color: "var(--popover-foreground)", fontWeight: "bold" }}
                  />
                  <Bar dataKey="profit" radius={[4, 4, 0, 0]}>
                    {timeData.hourly.filter(h => h.trades > 0).map((entry, i) => (
                      <Cell key={i} fill={entry.profit >= 0 ? profitColor : lossColor} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-base">📅 Hiệu suất theo ngày</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={timeData.daily.filter(d => d.trades > 0)}>
                  <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.28 0.015 250)" />
                  <XAxis dataKey="dayName" tick={{ fontSize: 11 }} stroke="oklch(0.5 0 250)" />
                  <YAxis tick={{ fontSize: 11 }} stroke="oklch(0.5 0 250)" />
                  <RTooltip
                    contentStyle={{
                      backgroundColor: "var(--popover)",
                      borderColor: "var(--border)",
                      borderRadius: "var(--radius-md)",
                    }}
                    itemStyle={{ color: "var(--popover-foreground)" }}
                    labelStyle={{ color: "var(--popover-foreground)", fontWeight: "bold" }}
                  />
                  <Bar dataKey="profit" radius={[4, 4, 0, 0]}>
                    {timeData.daily.filter(d => d.trades > 0).map((entry, i) => (
                      <Cell key={i} fill={entry.profit >= 0 ? profitColor : lossColor} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Risk Stats & Sessions */}
      {riskData && timeData && (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card>
            <CardHeader><CardTitle className="text-base">⚡ Chỉ số rủi ro</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <StatRow label="Sụt giảm tối đa" value={`$${riskData.maxDrawdown}`} negative />
              <StatRow label="% Sụt giảm" value={`${riskData.maxDrawdownPercent}%`} negative />
              <StatRow label="Hệ số phục hồi" value={(riskData.recoveryFactor === null || riskData.recoveryFactor === undefined || riskData.recoveryFactor === Infinity) ? "∞" : riskData.recoveryFactor.toString()} />
              <StatRow label="Tỷ lệ R:R trung bình" value={riskData.avgRiskReward.toString()} />
              <StatRow label="Tổng khối lượng giao dịch" value={overview ? `${overview.totalVolume?.toFixed(2)} lots` : "0.00 lots"} />
              <StatRow label="Khối lượng giao dịch TB" value={overview ? `${overview.avgVolume?.toFixed(2)} lots` : "0.00 lots"} />
              <div className="space-y-1.5 pt-1">
                <StatRow label="Chuỗi thắng lớn nhất" value={riskData.streaks.maxWinStreak.toString()} />
                {riskData.streaks.longestWinStreakDetails && (
                  <div className="pl-3 border-l-2 border-emerald-500/40 py-1 text-[11px] text-muted-foreground space-y-0.5 bg-emerald-500/5 rounded-r">
                    <div className="flex justify-between">
                      <span>⏱️ Thời gian:</span>
                      <span className="font-mono text-foreground font-medium">
                        {formatDate(riskData.streaks.longestWinStreakDetails.startDate)} - {formatDate(riskData.streaks.longestWinStreakDetails.endDate)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>💰 Lợi nhuận:</span>
                      <span className="font-mono text-profit font-bold">
                        +${riskData.streaks.longestWinStreakDetails.profit}
                      </span>
                    </div>
                  </div>
                )}
              </div>
              <div className="space-y-1.5 pt-1">
                <StatRow label="Chuỗi thua lớn nhất" value={riskData.streaks.maxLossStreak.toString()} negative />
                {riskData.streaks.longestLossStreakDetails && (
                  <div className="pl-3 border-l-2 border-rose-500/40 py-1 text-[11px] text-muted-foreground space-y-0.5 bg-rose-500/5 rounded-r">
                    <div className="flex justify-between">
                      <span>⏱️ Thời gian:</span>
                      <span className="font-mono text-foreground font-medium">
                        {formatDate(riskData.streaks.longestLossStreakDetails.startDate)} - {formatDate(riskData.streaks.longestLossStreakDetails.endDate)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>💸 Thua lỗ:</span>
                      <span className="font-mono text-loss font-bold">
                        ${riskData.streaks.longestLossStreakDetails.profit}
                      </span>
                    </div>
                  </div>
                )}
              </div>
              
              <div className="mt-4 pt-3 border-t border-border/40 space-y-2.5">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Phân tích Vốn & An toàn</h4>
                <StatRow label="Vốn ban đầu (Backtest)" value={`$${(riskData.initialBalance ?? 10000).toLocaleString("en-US", { minimumFractionDigits: 2 })}`} />
                <StatRow label="Vốn tối thiểu tuyệt đối" value={`$${(riskData.minCapitalAbsolute ?? riskData.maxDrawdown).toLocaleString("en-US", { minimumFractionDigits: 2 })}`} negative />
                <StatRow label="Vốn khuyến nghị an toàn" value={`$${(riskData.minCapitalRecommended ?? (riskData.maxDrawdown * 1.5)).toLocaleString("en-US", { minimumFractionDigits: 2 })}`} />
                
                <div className="rounded-lg bg-primary/5 border border-primary/10 p-3 mt-2 text-[11px] text-muted-foreground leading-relaxed">
                  💡 **Khuyến nghị vốn:** Để tài khoản không bị cháy trong đợt sụt giảm tối đa (Max Drawdown: <span className="text-loss font-bold">${riskData.maxDrawdown}</span>), bạn cần vốn tối thiểu tuyệt đối là <span className="text-foreground font-semibold">${(riskData.minCapitalAbsolute ?? riskData.maxDrawdown).toLocaleString("en-US")}</span>. 
                  Để giao dịch an toàn (có 50% quỹ dự phòng), vốn khuyên dùng là <span className="text-profit font-bold">${(riskData.minCapitalRecommended ?? (riskData.maxDrawdown * 1.5)).toLocaleString("en-US")}</span>.
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-base">🌍 Hiệu suất theo phiên</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {timeData.sessions.map(s => (
                <div key={s.name} className="flex items-center justify-between">
                  <span className="text-sm">{s.name}</span>
                  <div className="text-right">
                    <span className={`font-mono text-sm font-bold ${s.profit >= 0 ? "text-profit" : "text-loss"}`}>
                      ${s.profit}
                    </span>
                    <span className="ml-2 text-xs text-muted-foreground">{s.trades} lệnh / {s.winRate}% Thắng</span>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-base">🔄 Lệnh Mua vs Lệnh Bán</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              {["buy", "sell"].map(type => {
                const stats = riskData.typeComparison[type as "buy" | "sell"];
                return (
                  <div key={type} className="rounded-lg bg-muted/30 p-3">
                    <div className="flex items-center justify-between mb-1">
                      <Badge variant={type === "buy" ? "default" : "destructive"}>{type.toUpperCase()}</Badge>
                      <span className={`font-mono font-bold ${stats.profit >= 0 ? "text-profit" : "text-loss"}`}>
                        ${stats.profit}
                      </span>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {stats.trades} lệnh · {stats.winRate}% Thắng · ${stats.avgProfit} TB
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Monthly Performance */}
      {timeData && timeData.monthly.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-base">📆 Hiệu suất theo tháng</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={timeData.monthly}>
                <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.28 0.015 250)" />
                <XAxis dataKey="monthName" tick={{ fontSize: 11 }} stroke="oklch(0.5 0 250)" />
                <YAxis tick={{ fontSize: 11 }} stroke="oklch(0.5 0 250)" />
                <RTooltip
                  contentStyle={{
                    backgroundColor: "var(--popover)",
                    borderColor: "var(--border)",
                    borderRadius: "var(--radius-md)",
                  }}
                  itemStyle={{ color: "var(--popover-foreground)" }}
                  labelStyle={{ color: "var(--popover-foreground)", fontWeight: "bold" }}
                />
                <Bar dataKey="profit" radius={[4, 4, 0, 0]}>
                  {timeData.monthly.map((entry, i) => (
                    <Cell key={i} fill={entry.profit >= 0 ? profitColor : lossColor} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {/* Strategy Breakdown */}
      {overview && overview.strategyBreakdown && overview.strategyBreakdown.length > 0 && (
        <div className="space-y-4">
          <div>
            <h2 className="text-xl font-bold">🎯 Hiệu suất theo Chiến lược (EMA)</h2>
            <p className="text-sm text-muted-foreground">Thống kê chi tiết & góc nhìn sâu về từng phương pháp giao dịch</p>
          </div>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {overview.strategyBreakdown.map((s, i) => {
              const total = s.winningTrades + s.losingTrades;
              const winPct = total > 0 ? (s.winningTrades / total) * 100 : 0;
              const lossPct = total > 0 ? (s.losingTrades / total) * 100 : 0;

              return (
                <Card key={i} className="relative overflow-hidden border border-border bg-card hover:shadow-md transition-all">
                  {/* Decorative top border based on profit */}
                  <div 
                    className="absolute top-0 left-0 right-0 h-[3px]" 
                    style={{ backgroundColor: s.profit >= 0 ? profitColor : lossColor }}
                  />
                  
                  <CardHeader className="pb-3 pt-5">
                    <div className="flex items-start justify-between">
                      <div className="space-y-1">
                        <Badge variant="outline" className="bg-primary/5 border-primary/20 text-foreground font-semibold px-2.5 py-1">
                          {s.strategy}
                        </Badge>
                        <p className="text-[10px] text-muted-foreground font-mono">Magic ID: {s.magic || "—"}</p>
                      </div>
                      <div className="text-right">
                        <p className={`font-mono text-lg font-bold ${s.profit >= 0 ? "text-profit" : "text-loss"}`}>
                          {s.profit >= 0 ? "+" : ""}${s.profit.toFixed(2)}
                        </p>
                        <p className="text-[10px] text-muted-foreground font-medium">Lợi nhuận ròng</p>
                      </div>
                    </div>
                  </CardHeader>
                  
                  <CardContent className="space-y-4">
                    {/* Win/Loss visual progress bar */}
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] text-muted-foreground font-medium">
                        <span>Tỉ lệ: Thắng ({s.winningTrades})</span>
                        <span>Thua ({s.losingTrades})</span>
                      </div>
                      <div className="flex h-2 w-full overflow-hidden rounded-full bg-muted/40">
                        {s.trades > 0 ? (
                          <>
                            {s.winningTrades > 0 && (
                              <div 
                                style={{ width: `${winPct}%`, backgroundColor: profitColor }} 
                                className="transition-all duration-500" 
                                title={`Thắng: ${s.winningTrades} lệnh (${winPct.toFixed(1)}%)`}
                              />
                            )}
                            {s.losingTrades > 0 && (
                              <div 
                                style={{ width: `${lossPct}%`, backgroundColor: lossColor }} 
                                className="transition-all duration-500" 
                                title={`Thua: ${s.losingTrades} lệnh (${lossPct.toFixed(1)}%)`}
                              />
                            )}
                          </>
                        ) : (
                          <div className="w-full bg-muted" />
                        )}
                      </div>
                    </div>

                    {/* Rich Statistics Grid */}
                    <div className="grid grid-cols-2 gap-x-4 gap-y-3 pt-3 border-t border-border/40 text-xs">
                      <div>
                        <span className="text-muted-foreground block text-[10px] uppercase font-semibold tracking-wider">Tỷ lệ thắng</span>
                        <span className="font-mono font-bold text-foreground">{s.winRate.toFixed(1)}%</span>
                        <span className="text-[10px] text-muted-foreground font-medium"> ({s.trades} lệnh)</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground block text-[10px] uppercase font-semibold tracking-wider">Hệ số LN (PF)</span>
                        <span className="font-mono font-bold text-foreground">
                          {(s.profitFactor === null || s.profitFactor === undefined || s.profitFactor === Infinity) ? "∞" : s.profitFactor.toFixed(2)}
                        </span>
                      </div>
                      <div>
                        <span className="text-muted-foreground block text-[10px] uppercase font-semibold tracking-wider">Lợi nhuận TB</span>
                        <span className={`font-mono font-bold ${s.avgProfit >= 0 ? "text-profit" : "text-loss"}`}>
                          {s.avgProfit >= 0 ? "+" : ""}${s.avgProfit.toFixed(2)}
                        </span>
                      </div>
                      <div>
                        <span className="text-muted-foreground block text-[10px] uppercase font-semibold tracking-wider">Thắng/Thua TB</span>
                        <span className="font-mono font-bold text-foreground text-[11px]">
                          <span className="text-profit">+${s.avgWin.toFixed(1)}</span>
                          <span className="text-muted-foreground font-normal mx-0.5">/</span>
                          <span className="text-loss">-${s.avgLoss.toFixed(1)}</span>
                        </span>
                      </div>
                      <div>
                        <span className="text-muted-foreground block text-[10px] uppercase font-semibold tracking-wider">Mua / Bán</span>
                        <span className="font-mono font-bold text-foreground">
                          {s.buyTrades} BUY / {s.sellTrades} SELL
                        </span>
                      </div>
                      <div>
                        <span className="text-muted-foreground block text-[10px] uppercase font-semibold tracking-wider">TG Giữ lệnh TB</span>
                        <span className="font-medium text-foreground">{s.avgDurationFormatted}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground block text-[10px] uppercase font-semibold tracking-wider">Tổng Volume</span>
                        <span className="font-mono font-bold text-foreground">
                          {s.totalVolume !== undefined ? s.totalVolume.toFixed(2) : "0.00"} <span className="text-[10px] font-normal text-muted-foreground">lots</span>
                        </span>
                      </div>
                      <div>
                        <span className="text-muted-foreground block text-[10px] uppercase font-semibold tracking-wider">Volume TB</span>
                        <span className="font-mono font-bold text-foreground">
                          {s.avgVolume !== undefined ? s.avgVolume.toFixed(2) : "0.00"} <span className="text-[10px] font-normal text-muted-foreground">lots</span>
                        </span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className="max-w-[400px] bg-background/95 backdrop-blur-md border border-border">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertCircleIcon className="h-5 w-5" />
              <span>Xác nhận xóa dữ liệu</span>
            </DialogTitle>
            <DialogDescription className="pt-2 text-muted-foreground leading-relaxed">
              Bạn có chắc chắn muốn xóa dữ liệu backtest này không? Hành động này sẽ xóa vĩnh viễn toàn bộ lịch sử giao dịch liên quan và không thể khôi phục.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex gap-2 pt-4 sm:justify-end">
            <Button variant="outline" onClick={() => setDeleteDialogOpen(false)} disabled={deleteLoading}>
              Hủy
            </Button>
            <Button variant="destructive" onClick={handleDeleteBacktest} disabled={deleteLoading} className="gap-2">
              {deleteLoading && <Loader2Icon className="h-4 w-4 animate-spin" />}
              Xác nhận xóa
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function KPICard({ title, value, sub, positive }: { title: string; value: string; sub: string; positive: boolean }) {
  return (
    <Card className="relative overflow-hidden">
      <CardContent className="pt-6">
        <p className="text-sm text-muted-foreground">{title}</p>
        <p className={`mt-1 text-2xl font-bold font-mono ${positive ? "text-profit" : "text-loss"}`}>{value}</p>
        <p className="mt-1 text-xs text-muted-foreground">{sub}</p>
      </CardContent>
      <div className={`absolute inset-x-0 bottom-0 h-1 ${positive ? "bg-profit" : "bg-loss"}`} style={{ opacity: 0.5 }} />
    </Card>
  );
}

function StatRow({ label, value, negative }: { label: string; value: string; negative?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className={`font-mono text-sm font-bold ${negative ? "text-loss" : ""}`}>{value}</span>
    </div>
  );
}
