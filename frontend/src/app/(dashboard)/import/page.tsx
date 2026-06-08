"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { importAPI } from "@/lib/api";
import { CSVParseResult } from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const DB_FIELDS = [
  { key: "timeIn", label: "Time In (Open)", required: true },
  { key: "timeOut", label: "Time Out (Close)", required: false },
  { key: "type", label: "Type (BUY/SELL)", required: true },
  { key: "profit", label: "Profit", required: true },
  { key: "sl", label: "Stop Loss", required: false },
  { key: "tp", label: "Take Profit", required: false },
  { key: "symbol", label: "Symbol", required: false },
  { key: "timeframe", label: "Timeframe", required: false },
  { key: "durationSeconds", label: "Duration (seconds)", required: false },
  { key: "comment", label: "EMA / Comment", required: false },
  { key: "magic", label: "Magic Number", required: false },
  { key: "volume", label: "Volume (Lots)", required: false },
];

export default function ImportPage() {
  const [step, setStep] = useState(1);
  const [file, setFile] = useState<File | null>(null);
  const [parseResult, setParseResult] = useState<CSVParseResult | null>(null);
  const [fieldMapping, setFieldMapping] = useState<Record<string, string>>({});
  const [backtestName, setBacktestName] = useState("");
  const [sourceFormat, setSourceFormat] = useState("mt5");
  const [initialBalance, setInitialBalance] = useState("10000");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [importProgress, setImportProgress] = useState(0);
  const router = useRouter();

  const handleFileUpload = useCallback(async (selectedFile: File) => {
    setFile(selectedFile);
    setError("");
    setLoading(true);
    try {
      const { data } = await importAPI.upload(selectedFile);
      setParseResult(data);
      setBacktestName(selectedFile.name.replace(/\.csv$/i, ""));
      // Auto-map fields
      const autoMap: Record<string, string> = {};
      DB_FIELDS.forEach((f) => {
        const match = data.headers.find((h: string) => {
          const headerClean = h.toLowerCase().replace(/[^a-z0-9]/g, "");
          const keyClean = f.key.toLowerCase().replace(/[^a-z0-9]/g, "");
          
          // Special case for comment / EMA
          if (f.key === "comment") {
            return headerClean === "ema" || headerClean === "comment" || headerClean === "commentmagic" || headerClean === "strategy";
          }
          // Special case for magic number
          if (f.key === "magic") {
            return headerClean === "magic" || headerClean === "magicnumber" || headerClean === "commentmagic";
          }
          // Special case for duration
          if (f.key === "durationSeconds") {
            return headerClean.includes("duration") || headerClean === "durations";
          }
          
          return headerClean.includes(keyClean) || keyClean.includes(headerClean);
        });
        if (match) autoMap[f.key] = match;
      });
      setFieldMapping(autoMap);
      setStep(2);
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to parse CSV");
    } finally {
      setLoading(false);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile?.name.endsWith(".csv")) handleFileUpload(droppedFile);
  }, [handleFileUpload]);

  const handleImport = async () => {
    if (!file || !backtestName) return;
    setLoading(true);
    setError("");
    setImportProgress(30);
    try {
      setImportProgress(60);
      await importAPI.execute(file, fieldMapping, backtestName, sourceFormat, parseFloat(initialBalance));
      setImportProgress(100);
      setTimeout(() => router.push("/dashboard"), 500);
    } catch (err: any) {
      setError(err.response?.data?.message || "Import failed");
      setImportProgress(0);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Import CSV</h1>
        <p className="text-muted-foreground mt-1">Upload và mapping dữ liệu backtest</p>
      </div>

      {/* Stepper */}
      <div className="flex items-center gap-4">
        {[1, 2, 3].map((s) => (
          <div key={s} className="flex items-center gap-2">
            <div className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold transition-colors ${
              step >= s ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
            }`}>{s}</div>
            <span className={`text-sm ${step >= s ? "font-medium" : "text-muted-foreground"}`}>
              {s === 1 ? "Upload" : s === 2 ? "Mapping" : "Import"}
            </span>
            {s < 3 && <div className={`h-px w-12 ${step > s ? "bg-primary" : "bg-border"}`} />}
          </div>
        ))}
      </div>

      {error && (
        <div className="rounded-lg bg-destructive/10 border border-destructive/20 p-4 text-sm text-destructive">{error}</div>
      )}

      {/* Step 1: Upload */}
      {step === 1 && (
        <Card>
          <CardHeader>
            <CardTitle>Upload File CSV</CardTitle>
            <CardDescription>Kéo thả hoặc chọn file CSV kết quả backtest</CardDescription>
          </CardHeader>
          <CardContent>
            <div
              onDrop={handleDrop}
              onDragOver={(e) => e.preventDefault()}
              className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-border/50 bg-muted/30 p-12 transition-colors hover:border-primary/50 hover:bg-muted/50 cursor-pointer"
              onClick={() => document.getElementById("csv-input")?.click()}
            >
              <div className="mb-4 rounded-xl bg-primary/10 p-4">
                <svg viewBox="0 0 24 24" className="h-8 w-8 text-primary" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M17 8l-5-5-5 5M12 3v12" />
                </svg>
              </div>
              <p className="text-lg font-medium">Kéo thả file CSV vào đây</p>
              <p className="mt-1 text-sm text-muted-foreground">hoặc click để chọn file</p>
              <input id="csv-input" type="file" accept=".csv" className="hidden"
                onChange={(e) => e.target.files?.[0] && handleFileUpload(e.target.files[0])} />
            </div>
            {loading && <Progress value={50} className="mt-4" />}
          </CardContent>
        </Card>
      )}

      {/* Step 2: Field Mapping */}
      {step === 2 && parseResult && (
        <Card>
          <CardHeader>
            <CardTitle>Field Mapping</CardTitle>
            <CardDescription>
              Map các cột CSV sang trường dữ liệu hệ thống · {parseResult.totalRows} rows detected
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid gap-4">
              {DB_FIELDS.map((field) => (
                <div key={field.key} className="grid grid-cols-[200px_1fr] items-center gap-4">
                  <Label className="flex items-center gap-2">
                    {field.label}
                    {field.required && <Badge variant="destructive" className="text-[10px] px-1.5 py-0">Required</Badge>}
                  </Label>
                  <Select value={fieldMapping[field.key] || ""} onValueChange={(v) =>
                    v && setFieldMapping((prev) => ({ ...prev, [field.key]: v }))
                  }>
                    <SelectTrigger><SelectValue placeholder="— Chọn cột CSV —" /></SelectTrigger>
                    <SelectContent>
                      {parseResult.headers.map((h) => (
                        <SelectItem key={h} value={h}>{h}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ))}
            </div>

            {/* Preview */}
            <div>
              <h3 className="mb-2 text-sm font-medium text-muted-foreground">Preview (5 rows)</h3>
              <div className="overflow-x-auto rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      {parseResult.headers.map((h) => (
                        <TableHead key={h} className="whitespace-nowrap font-mono text-xs">{h}</TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {parseResult.preview.map((row, i) => (
                      <TableRow key={i}>
                        {parseResult.headers.map((h) => (
                          <TableCell key={h} className="whitespace-nowrap font-mono text-xs">{row[h]}</TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>

            <div className="flex justify-between">
              <Button variant="outline" onClick={() => setStep(1)}>← Quay lại</Button>
              <Button onClick={() => setStep(3)}
                disabled={!fieldMapping.timeIn || !fieldMapping.type || !fieldMapping.profit}>
                Tiếp tục →
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 3: Confirm & Import */}
      {step === 3 && (
        <Card>
          <CardHeader>
            <CardTitle>Xác nhận Import</CardTitle>
            <CardDescription>Kiểm tra thông tin và bắt đầu import</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Tên Backtest</Label>
                <Input value={backtestName} onChange={(e) => setBacktestName(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Source Format</Label>
                <Select value={sourceFormat} onValueChange={(v) => v && setSourceFormat(v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="mt5">MetaTrader 5</SelectItem>
                    <SelectItem value="mt4">MetaTrader 4</SelectItem>
                    <SelectItem value="ctrader">cTrader</SelectItem>
                    <SelectItem value="tradingview">TradingView</SelectItem>
                    <SelectItem value="custom">Custom</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Vốn ban đầu ($)</Label>
                <Input type="number" value={initialBalance} onChange={(e) => setInitialBalance(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Tổng rows</Label>
                <Input value={parseResult?.totalRows || 0} disabled />
              </div>
            </div>

            <div className="rounded-lg bg-muted/50 p-4">
              <h4 className="text-sm font-medium mb-2">Field Mapping Summary</h4>
              <div className="grid grid-cols-2 gap-2">
                {Object.entries(fieldMapping).filter(([,v]) => v).map(([k, v]) => (
                  <div key={k} className="flex items-center gap-2 text-xs">
                    <Badge variant="outline">{v}</Badge>
                    <span className="text-muted-foreground">→</span>
                    <Badge>{k}</Badge>
                  </div>
                ))}
              </div>
            </div>

            {importProgress > 0 && <Progress value={importProgress} />}

            <div className="flex justify-between">
              <Button variant="outline" onClick={() => setStep(2)}>← Quay lại</Button>
              <Button onClick={handleImport} disabled={loading || !backtestName}>
                {loading ? "Đang import..." : "🚀 Bắt đầu Import"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
