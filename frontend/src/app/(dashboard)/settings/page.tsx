"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/lib/auth";
import { authAPI } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";

const PROVIDERS = [
  { value: "gemini", label: "Google Gemini (Chặn IP VN)", models: ["gemini-2.0-flash", "gemini-2.5-flash", "gemini-2.5-pro"], free: true },
  { value: "groq", label: "Groq (Free & Siêu tốc)", models: ["llama-3.3-70b-versatile", "llama-3.1-8b-instant", "gemma2-9b-it"], free: true },
  { value: "openrouter", label: "OpenRouter (Models Free)", models: ["meta-llama/llama-3-8b-instruct:free", "google/gemma-2-9b-it:free", "mistralai/mistral-7b-instruct:free"], free: true },
  { value: "openai", label: "OpenAI", models: ["gpt-4o-mini", "gpt-4o", "gpt-4.5-preview"], free: false },
  { value: "claude", label: "Anthropic Claude", models: ["claude-sonnet-4-20250514", "claude-3-5-haiku-20241022"], free: false },
];

export default function SettingsPage() {
  const { user } = useAuth();
  const [provider, setProvider] = useState("gemini");
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState("gemini-2.0-flash");
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    authAPI.getProfile().then(({ data }) => {
      if (data?.aiSettings) {
        setProvider(data.aiSettings.provider || "gemini");
        setApiKey(data.aiSettings.apiKey || "");
        setModel(data.aiSettings.model || "gemini-2.0-flash");
      }
    }).catch(() => {});
  }, []);

  const selectedProvider = PROVIDERS.find(p => p.value === provider);

  const handleSave = async () => {
    setSaving(true);
    setError("");
    setSuccess(false);
    try {
      await authAPI.updateSettings({ provider, apiKey, model });
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Cài đặt</h1>
        <p className="text-muted-foreground mt-1">Cấu hình AI provider và tài khoản</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>🤖 AI Provider</CardTitle>
          <CardDescription>Chọn AI provider để phân tích kết quả backtest</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Provider</Label>
            <Select value={provider} onValueChange={(v) => {
              if (!v) return;
              setProvider(v);
              const p = PROVIDERS.find(x => x.value === v);
              if (p) setModel(p.models[0]);
            }}>
              <SelectTrigger>
                {selectedProvider ? (
                  <span className="flex items-center gap-2">
                    {selectedProvider.label}
                    {selectedProvider.free && <Badge variant="outline" className="text-[10px]">Free tier</Badge>}
                  </span>
                ) : (
                  "Chọn Provider"
                )}
              </SelectTrigger>
              <SelectContent>
                {PROVIDERS.map(p => (
                  <SelectItem key={p.value} value={p.value}>
                    <span className="flex items-center gap-2">
                      {p.label}
                      {p.free && <Badge variant="outline" className="text-[10px]">Free tier</Badge>}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Model</Label>
            <Select value={model} onValueChange={(v) => v && setModel(v)}>
              <SelectTrigger>{model || "Chọn Model"}</SelectTrigger>
              <SelectContent>
                {selectedProvider?.models.map(m => (
                  <SelectItem key={m} value={m}>{m}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>API Key</Label>
            <Input type="password" placeholder="Nhập API key..." value={apiKey}
              onChange={(e) => setApiKey(e.target.value)} />
            <p className="text-xs text-muted-foreground">
              {provider === "gemini" && "Lấy API key tại: https://aistudio.google.com/apikey"}
              {provider === "openai" && "Lấy API key tại: https://platform.openai.com/api-keys"}
              {provider === "claude" && "Lấy API key tại: https://console.anthropic.com/settings/keys"}
            </p>
          </div>

          {error && <div className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</div>}
          {success && <div className="rounded-lg bg-primary/10 p-3 text-sm text-primary">✅ Đã lưu thành công!</div>}

          <Button onClick={handleSave} disabled={saving}>
            {saving ? "Đang lưu..." : "💾 Lưu cài đặt"}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>👤 Thông tin tài khoản</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex justify-between"><span className="text-muted-foreground">Email</span><span>{user?.email}</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">Tên</span><span>{user?.name}</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">Role</span><Badge variant="outline">{user?.role}</Badge></div>
        </CardContent>
      </Card>
    </div>
  );
}
