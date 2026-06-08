"use client";

import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { backtestAPI } from "@/lib/api";
import { Backtest, PaginatedTradesResponse } from "@/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { CalendarIcon, RefreshCwIcon, ChevronLeftIcon, ChevronRightIcon, SearchIcon, SlidersHorizontalIcon, DownloadIcon } from "lucide-react";

// Formatting Helpers
function formatDate(dateStr: string) {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  const pad = (num: number) => String(num).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

function formatDuration(seconds: number) {
  if (!seconds) return "N/A";
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  const remainingMins = mins % 60;
  if (hours < 24) return `${hours}h ${remainingMins}m`;
  const days = Math.floor(hours / 24);
  const remainingHours = hours % 24;
  return `${days}d ${remainingHours}h`;
}

function formatCurrency(val: number) {
  const isNeg = val < 0;
  const absVal = Math.abs(val);
  const formatted = new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(absVal);
  return `${isNeg ? "-" : "+"}${formatted}`;
}

export default function TradeHistoryPage() {
  const [selectedId, setSelectedId] = useState<string>("");
  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<number>(20);
  
  const [inputStartDate, setInputStartDate] = useState<string>("");
  const [inputEndDate, setInputEndDate] = useState<string>("");
  const [inputStrategy, setInputStrategy] = useState<string>("ALL");
  const [inputType, setInputType] = useState<string>("ALL");
  const [inputDaysOfWeek, setInputDaysOfWeek] = useState<string[]>([]);

  // Actually applied states (used in query)
  const [appliedStartDate, setAppliedStartDate] = useState<string>("");
  const [appliedEndDate, setAppliedEndDate] = useState<string>("");
  const [appliedStrategy, setAppliedStrategy] = useState<string>("ALL");
  const [appliedType, setAppliedType] = useState<string>("ALL");
  const [appliedDaysOfWeek, setAppliedDaysOfWeek] = useState<string[]>([]);

  const DAYS_OF_WEEK = [
    { value: '1', label: 'T2' },
    { value: '2', label: 'T3' },
    { value: '3', label: 'T4' },
    { value: '4', label: 'T5' },
    { value: '5', label: 'T6' },
    { value: '6', label: 'T7' },
    { value: '0', label: 'CN' },
  ];

  // Load all backtests for dropdown
  const { data: backtests } = useQuery({
    queryKey: ["backtests"],
    queryFn: () => backtestAPI.list().then(r => r.data as Backtest[]),
  });

  // Select first backtest by default
  useEffect(() => {
    if (backtests?.length && !selectedId) {
      setSelectedId(backtests[0]._id);
    }
  }, [backtests, selectedId]);

  // Reset all filters (input & applied) when switching backtest
  useEffect(() => {
    if (selectedId) {
      setInputStartDate("");
      setInputEndDate("");
      setInputStrategy("ALL");
      setInputType("ALL");
      setInputDaysOfWeek([]);
      
      setAppliedStartDate("");
      setAppliedEndDate("");
      setAppliedStrategy("ALL");
      setAppliedType("ALL");
      setAppliedDaysOfWeek([]);
      
      setPage(1);
    }
  }, [selectedId]);

  // Derived string for reliable React Query key comparison
  const appliedDaysOfWeekStr = appliedDaysOfWeek.join(',');

  // Reset page when limit or applied filters change
  useEffect(() => {
    setPage(1);
  }, [appliedStartDate, appliedEndDate, appliedStrategy, appliedType, appliedDaysOfWeekStr, limit]);

  // Load paginated & filtered trades based on applied states
  const { data: paginatedData, isLoading, isRefetching } = useQuery({
    queryKey: ["trades-paginated", selectedId, page, limit, appliedStartDate, appliedEndDate, appliedStrategy, appliedType, appliedDaysOfWeekStr],
    queryFn: () =>
      backtestAPI.tradesPaginated(selectedId, {
        page,
        limit,
        startDate: appliedStartDate || undefined,
        endDate: appliedEndDate || undefined,
        strategy: appliedStrategy && appliedStrategy !== "ALL" ? appliedStrategy : undefined,
        type: appliedType && appliedType !== "ALL" ? appliedType : undefined,
        daysOfWeek: appliedDaysOfWeekStr || undefined,
      }).then(r => r.data as PaginatedTradesResponse),
    enabled: !!selectedId,
  });

  const handleApplyFilters = () => {
    setAppliedStartDate(inputStartDate);
    setAppliedEndDate(inputEndDate);
    setAppliedStrategy(inputStrategy);
    setAppliedType(inputType);
    setAppliedDaysOfWeek(inputDaysOfWeek);
    setPage(1);
  };

  const clearFilters = () => {
    setInputStartDate("");
    setInputEndDate("");
    setInputStrategy("ALL");
    setInputType("ALL");
    setInputDaysOfWeek([]);
    
    setAppliedStartDate("");
    setAppliedEndDate("");
    setAppliedStrategy("ALL");
    setAppliedType("ALL");
    setAppliedDaysOfWeek([]);
    
    setPage(1);
  };

  const activeBacktest = backtests?.find((b) => b._id === selectedId);

  // Dynamic colors matching dashboard palette
  const profitColor = "oklch(0.75 0.18 155)";
  const lossColor = "oklch(0.65 0.2 25)";

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">📜 Lịch sử lệnh</h1>
          <p className="text-muted-foreground">Xem, phân trang và lọc lịch sử giao dịch chi tiết theo từng tệp CSV</p>
        </div>
        <div className="flex items-center gap-3">
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider hidden md:block">Chọn Backtest:</label>
          <Select value={selectedId} onValueChange={(v) => v && setSelectedId(v)}>
            <SelectTrigger className="w-72 bg-card border-border shadow-sm">
              <span className="truncate font-medium">
                {activeBacktest?.name || "Đang tải danh sách..."}
              </span>
            </SelectTrigger>
            <SelectContent className="max-w-xs md:max-w-md">
              {backtests?.map((b) => (
                <SelectItem key={b._id} value={b._id} className="cursor-pointer">
                  {b.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Dynamic Summary Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="bg-card/50 backdrop-blur-md border-border/50 relative overflow-hidden transition-all duration-300 hover:shadow-md hover:border-primary/20">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <span className="text-sm font-medium text-muted-foreground">Tổng số lệnh (Đã lọc)</span>
            <span className="text-lg">📊</span>
          </CardHeader>
          <CardContent>
            {(isLoading || isRefetching) ? (
              <div className="h-8 w-24 animate-pulse rounded bg-muted" />
            ) : (
              <div>
                <div className="text-2xl font-bold">{paginatedData?.summary.totalTrades ?? 0}</div>
                <p className="text-xs text-muted-foreground mt-1">
                  Trận thắng: {paginatedData?.summary.winningTrades ?? 0} | Trận thua: {paginatedData?.summary.losingTrades ?? 0}
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="bg-card/50 backdrop-blur-md border-border/50 relative overflow-hidden transition-all duration-300 hover:shadow-md hover:border-primary/20">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <span className="text-sm font-medium text-muted-foreground">Tỷ lệ thắng</span>
            <span className="text-lg">🎯</span>
          </CardHeader>
          <CardContent>
            {(isLoading || isRefetching) ? (
              <div className="h-8 w-24 animate-pulse rounded bg-muted" />
            ) : (
              <div>
                <div className="text-2xl font-bold">
                  {paginatedData?.summary.winRate !== undefined ? `${paginatedData.summary.winRate.toFixed(2)}%` : "0.00%"}
                </div>
                <div className="w-full bg-muted rounded-full h-1.5 mt-2 overflow-hidden">
                  <div 
                    className="h-full transition-all duration-500 rounded-full" 
                    style={{ 
                      width: `${paginatedData?.summary.winRate ?? 0}%`,
                      backgroundColor: (paginatedData?.summary.winRate ?? 0) >= 50 ? profitColor : lossColor
                    }} 
                  />
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="bg-card/50 backdrop-blur-md border-border/50 relative overflow-hidden transition-all duration-300 hover:shadow-md hover:border-primary/20">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <span className="text-sm font-medium text-muted-foreground">Lợi nhuận ròng</span>
            <span className="text-lg">💰</span>
          </CardHeader>
          <CardContent>
            {(isLoading || isRefetching) ? (
              <div className="h-8 w-24 animate-pulse rounded bg-muted" />
            ) : (
              <div>
                <div 
                  className="text-2xl font-bold transition-colors"
                  style={{ color: (paginatedData?.summary.totalProfit ?? 0) >= 0 ? profitColor : lossColor }}
                >
                  {formatCurrency(paginatedData?.summary.totalProfit ?? 0)}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {(paginatedData?.summary.totalProfit ?? 0) >= 0 ? "🟢 Lợi nhuận Dương" : "🔴 Lợi nhuận Âm"}
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="bg-card/50 backdrop-blur-md border-border/50 relative overflow-hidden transition-all duration-300 hover:shadow-md hover:border-primary/20">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <span className="text-sm font-medium text-muted-foreground">Hệ số lợi nhuận (PF)</span>
            <span className="text-lg">⚡</span>
          </CardHeader>
          <CardContent>
            {(isLoading || isRefetching) ? (
              <div className="h-8 w-24 animate-pulse rounded bg-muted" />
            ) : (
              <div>
                <div className="text-2xl font-bold">
                  {paginatedData?.summary.profitFactor === 999.99 ? "∞" : paginatedData?.summary.profitFactor?.toFixed(2) ?? "0.00"}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {(paginatedData?.summary.profitFactor ?? 0) >= 1 ? "✅ Hệ số an toàn (>= 1.0)" : "⚠️ Cần tối ưu chiến thuật (< 1.0)"}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Advanced Filters Panel */}
      <Card className="bg-card border-border/60 shadow-sm relative overflow-visible">
        <CardContent className="pt-6">
          <div className="flex items-center gap-2 mb-4 pb-2 border-b border-border/40">
            <SlidersHorizontalIcon className="h-4 w-4 text-primary" />
            <h2 className="font-semibold text-sm">Bộ lọc nâng cao</h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-4 items-end">
            
            {/* Start Date */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground">Từ ngày</label>
              <div className="relative">
                <input
                  type="date"
                  value={inputStartDate}
                  onChange={(e) => setInputStartDate(e.target.value)}
                  className="w-full bg-background border border-border rounded-md px-3 h-9 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 transition-all text-foreground"
                />
              </div>
            </div>

            {/* End Date */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground">Đến ngày</label>
              <div className="relative">
                <input
                  type="date"
                  value={inputEndDate}
                  onChange={(e) => setInputEndDate(e.target.value)}
                  className="w-full bg-background border border-border rounded-md px-3 h-9 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 transition-all text-foreground"
                />
              </div>
            </div>

            {/* EMA / Strategy Selector */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground">Loại EMA / Chiến lược</label>
              <Select value={inputStrategy} onValueChange={(v) => v && setInputStrategy(v)}>
                <SelectTrigger className="bg-background border-border w-full h-9 data-[size=default]:!h-9 !mb-0">
                  <SelectValue placeholder="Tất cả chiến lược" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL" className="cursor-pointer">Tất cả chiến lược</SelectItem>
                  {paginatedData?.strategies.map((s) => (
                    <SelectItem key={s} value={s} className="cursor-pointer">{s}</SelectItem>
                  ))}
                  <SelectItem value="N/A" className="cursor-pointer">Không xác định (N/A)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Order Type Selector */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground">Loại lệnh</label>
              <div className="flex bg-background border border-border rounded-md p-0.5 space-x-0.5 h-9">
                <button
                  type="button"
                  onClick={() => setInputType("ALL")}
                  className={`flex-1 text-xs font-medium rounded-sm transition-all ${
                    inputType === "ALL" 
                      ? "bg-primary text-primary-foreground shadow-sm" 
                      : "text-muted-foreground hover:bg-card/85"
                  }`}
                >
                  Tất cả
                </button>
                <button
                  type="button"
                  onClick={() => setInputType("BUY")}
                  className={`flex-1 text-xs font-medium rounded-sm transition-all ${
                    inputType === "BUY" 
                      ? "bg-primary text-primary-foreground shadow-sm" 
                      : "text-muted-foreground hover:bg-card/85"
                  }`}
                >
                  BUY
                </button>
                <button
                  type="button"
                  onClick={() => setInputType("SELL")}
                  className={`flex-1 text-xs font-medium rounded-sm transition-all ${
                    inputType === "SELL" 
                      ? "bg-primary text-primary-foreground shadow-sm" 
                      : "text-muted-foreground hover:bg-card/85"
                  }`}
                >
                  SELL
                </button>
              </div>
            </div>

            {/* Days of Week Selector */}
            <div className="space-y-1.5 md:col-span-2">
              <label className="text-xs font-semibold text-muted-foreground">Thứ trong tuần</label>
              <div className="flex bg-background border border-border rounded-md p-0.5 space-x-0.5 h-9 overflow-x-auto">
                <button
                  type="button"
                  onClick={() => setInputDaysOfWeek([])}
                  className={`px-3 flex-shrink-0 text-xs font-medium rounded-sm transition-all ${
                    inputDaysOfWeek.length === 0
                      ? "bg-primary text-primary-foreground shadow-sm" 
                      : "text-muted-foreground hover:bg-card/85"
                  }`}
                >
                  Tất cả
                </button>
                {DAYS_OF_WEEK.map((day) => {
                  const isActive = inputDaysOfWeek.includes(day.value);
                  return (
                    <button
                      key={day.value}
                      type="button"
                      onClick={() => {
                        if (isActive) {
                          setInputDaysOfWeek(inputDaysOfWeek.filter((v) => v !== day.value));
                        } else {
                          setInputDaysOfWeek([...inputDaysOfWeek, day.value]);
                        }
                      }}
                      className={`flex-1 text-xs font-medium rounded-sm transition-all ${
                        isActive 
                          ? "bg-primary/20 text-primary border border-primary/30" 
                          : "text-muted-foreground hover:bg-card/85 border border-transparent"
                      }`}
                    >
                      {day.label}
                    </button>
                  );
                })}
              </div>
            </div>

          </div>

          {/* Action Row */}
          <div className="flex items-center justify-end gap-2 mt-4 pt-4 border-t border-border/30">
            {(inputStartDate || inputEndDate || inputStrategy !== "ALL" || inputType !== "ALL" || inputDaysOfWeek.length > 0 ||
              appliedStartDate || appliedEndDate || appliedStrategy !== "ALL" || appliedType !== "ALL" || appliedDaysOfWeek.length > 0) && (
              <Button variant="outline" onClick={clearFilters} className="text-muted-foreground hover:text-destructive hover:border-destructive/40 hover:bg-destructive/5 px-4 h-9 transition-all duration-200">
                🔄 Xóa bộ lọc
              </Button>
            )}
            <Button
              onClick={handleApplyFilters}
              className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold px-4 h-9 shadow-sm transition-all duration-200"
            >
              🔍 Áp dụng bộ lọc
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Main Trades Table */}
      <Card className="bg-card border-border/60 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-border/40 flex items-center justify-between bg-card/60">
          <div className="flex items-center gap-2">
            <h3 className="font-semibold text-sm">Danh sách lệnh giao dịch</h3>
            {(isLoading || isRefetching) && <RefreshCwIcon className="h-3 w-3 animate-spin text-primary" />}
          </div>
          <span className="text-xs text-muted-foreground">
            {paginatedData?.total ? `Tổng cộng ${paginatedData.total} lệnh` : "0 lệnh"}
          </span>
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-card/40">
              <TableRow className="border-b border-border/40">
                <TableHead className="font-semibold text-xs py-3 w-40">Thời gian vào</TableHead>
                <TableHead className="font-semibold text-xs py-3 w-24">Loại lệnh</TableHead>
                <TableHead className="font-semibold text-xs py-3 w-28">Cặp tiền</TableHead>
                <TableHead className="font-semibold text-xs py-3 w-20 text-center">Khung</TableHead>
                <TableHead className="font-semibold text-xs py-3 w-24 text-right">Khối lượng</TableHead>
                <TableHead className="font-semibold text-xs py-3 w-24 text-right">SL</TableHead>
                <TableHead className="font-semibold text-xs py-3 w-24 text-right">TP</TableHead>
                <TableHead className="font-semibold text-xs py-3 w-32 text-right">Lợi nhuận</TableHead>
                <TableHead className="font-semibold text-xs py-3 w-32 text-center">Thời gian giữ</TableHead>
                <TableHead className="font-semibold text-xs py-3 max-w-[200px] truncate">Chiến lược / Comment</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <TableRow key={idx} className="border-b border-border/30">
                    {Array.from({ length: 10 }).map((_, tdIdx) => (
                      <TableCell key={tdIdx} className="py-4">
                        <div className="h-4 w-full bg-muted animate-pulse rounded" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : paginatedData?.trades && paginatedData.trades.length > 0 ? (
                paginatedData.trades.map((trade) => {
                  const isWin = trade.profit > 0;
                  const tradeType = trade.type.toUpperCase();

                  return (
                    <TableRow key={trade._id} className="hover:bg-muted/30 border-b border-border/30 transition-colors">
                      {/* Time In */}
                      <TableCell className="text-xs font-medium text-muted-foreground whitespace-nowrap">
                        {formatDate(trade.timeIn)}
                      </TableCell>

                      {/* Type Badge */}
                      <TableCell>
                        <Badge 
                          variant="secondary" 
                          className={`font-semibold text-[10px] tracking-wide px-2 py-0.5 rounded-full ${
                            tradeType === "BUY"
                              ? "bg-blue-500/10 text-blue-500 border border-blue-500/20"
                              : "bg-red-500/10 text-red-500 border border-red-500/20"
                          }`}
                        >
                          {tradeType}
                        </Badge>
                      </TableCell>

                      {/* Symbol */}
                      <TableCell className="text-xs font-semibold text-foreground tracking-wide uppercase">
                        {trade.symbol}
                      </TableCell>

                      {/* Timeframe */}
                      <TableCell className="text-xs text-muted-foreground text-center font-medium">
                        {trade.timeframe || "-"}
                      </TableCell>

                      {/* Volume */}
                      <TableCell className="text-xs font-medium text-foreground text-right tracking-wide">
                        {trade.volume?.toFixed(2) ?? "0.00"}
                      </TableCell>

                      {/* SL */}
                      <TableCell className="text-xs text-muted-foreground text-right tracking-wide font-mono">
                        {trade.sl ? trade.sl.toFixed(5) : "-"}
                      </TableCell>

                      {/* TP */}
                      <TableCell className="text-xs text-muted-foreground text-right tracking-wide font-mono">
                        {trade.tp ? trade.tp.toFixed(5) : "-"}
                      </TableCell>

                      {/* Profit */}
                      <TableCell 
                        className="text-xs font-bold text-right tracking-wide"
                        style={{ color: isWin ? profitColor : lossColor }}
                      >
                        {formatCurrency(trade.profit)}
                      </TableCell>

                      {/* Duration */}
                      <TableCell className="text-xs text-muted-foreground text-center font-medium whitespace-nowrap">
                        {formatDuration(trade.durationSeconds)}
                      </TableCell>

                      {/* Comment */}
                      <TableCell className="text-xs text-muted-foreground font-medium max-w-[200px] truncate" title={trade.comment}>
                        {trade.comment || "-"}
                      </TableCell>
                    </TableRow>
                  );
                })
              ) : (
                <TableRow>
                  <TableCell colSpan={10} className="text-center py-16 text-muted-foreground">
                    <div className="flex flex-col items-center justify-center space-y-2">
                      <SearchIcon className="h-8 w-8 text-muted-foreground/60" />
                      <p className="font-semibold text-sm">Không tìm thấy lệnh nào</p>
                      <p className="text-xs">Hãy điều chỉnh bộ lọc của bạn hoặc chọn tệp backtest khác.</p>
                    </div>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>

        {/* Beautiful Pagination Bar */}
        {paginatedData && paginatedData.totalPages > 0 && (
          <div className="p-4 border-t border-border/40 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between bg-card/40">
            
            {/* Left side: Range stats */}
            <div className="text-xs text-muted-foreground font-medium">
              Đang hiển thị <span className="text-foreground font-semibold">{Math.min((page - 1) * limit + 1, paginatedData.total)}</span> đến{" "}
              <span className="text-foreground font-semibold">{Math.min(page * limit, paginatedData.total)}</span> trong tổng số{" "}
              <span className="text-foreground font-semibold">{paginatedData.total}</span> lệnh
            </div>

            {/* Middle & Right: Limit selector and buttons */}
            <div className="flex flex-wrap items-center gap-4 justify-between sm:justify-end">
              
              {/* Limit Selector */}
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground font-medium whitespace-nowrap">Hiển thị:</span>
                <Select value={String(limit)} onValueChange={(v) => { if (v) { setLimit(Number(v)); setPage(1); } }}>
                  <SelectTrigger className="w-16 h-8 text-xs bg-background border-border">
                    <span>{limit}</span>
                  </SelectTrigger>
                  <SelectContent className="min-w-[4rem]">
                    <SelectItem value="10">10</SelectItem>
                    <SelectItem value="20">20</SelectItem>
                    <SelectItem value="50">50</SelectItem>
                    <SelectItem value="100">100</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Navigation buttons */}
              <div className="flex items-center space-x-1">
                <Button
                  variant="outline"
                  size="icon"
                  className="h-8 w-8 bg-background border-border hover:bg-muted"
                  onClick={() => setPage(1)}
                  disabled={page === 1}
                  title="Trang đầu"
                >
                  <span className="text-xs font-bold">≪</span>
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  className="h-8 w-8 bg-background border-border hover:bg-muted"
                  onClick={() => setPage((p) => Math.max(p - 1, 1))}
                  disabled={page === 1}
                  title="Trang trước"
                >
                  <ChevronLeftIcon className="h-4 w-4" />
                </Button>

                {/* Render nearby pages */}
                {Array.from({ length: Math.min(5, paginatedData.totalPages) }).map((_, idx) => {
                  // Center the active page in the list of buttons
                  let pageNum = page - 2 + idx;
                  if (page <= 2) pageNum = idx + 1;
                  else if (page >= paginatedData.totalPages - 1) pageNum = paginatedData.totalPages - 4 + idx;

                  // Bound checking
                  if (pageNum < 1 || pageNum > paginatedData.totalPages) return null;

                  return (
                    <Button
                      key={pageNum}
                      variant={page === pageNum ? "default" : "outline"}
                      size="sm"
                      className={`h-8 w-8 text-xs font-semibold ${
                        page === pageNum 
                          ? "bg-primary text-primary-foreground" 
                          : "bg-background border-border hover:bg-muted"
                      }`}
                      onClick={() => setPage(pageNum)}
                    >
                      {pageNum}
                    </Button>
                  );
                })}

                <Button
                  variant="outline"
                  size="icon"
                  className="h-8 w-8 bg-background border-border hover:bg-muted"
                  onClick={() => setPage((p) => Math.min(p + 1, paginatedData.totalPages))}
                  disabled={page === paginatedData.totalPages}
                  title="Trang sau"
                >
                  <ChevronRightIcon className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  className="h-8 w-8 bg-background border-border hover:bg-muted"
                  onClick={() => setPage(paginatedData.totalPages)}
                  disabled={page === paginatedData.totalPages}
                  title="Trang cuối"
                >
                  <span className="text-xs font-bold">≫</span>
                </Button>
              </div>

            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
