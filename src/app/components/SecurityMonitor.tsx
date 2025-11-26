"use client";
import { useState, useEffect, useCallback } from "react";
interface SecurityEvent {
  id: string;
  type:
    | "suspicious_request"
    | "rate_limit_exceeded"
    | "invalid_signature"
    | "csrf_violation"
    | "blocked_ip"
    | "order_fraud"
    | "bot_detected";
  severity: "low" | "medium" | "high" | "critical";
  ip: string;
  userAgent: string;
  endpoint: string;
  details: string;
  timestamp: string;
  geolocation?: {
    country?: string;
    region?: string;
    city?: string;
  };
}
interface ErrorLog {
  id: string;
  message: string;
  severity: "low" | "medium" | "high" | "critical";
  source: string;
  url: string;
  timestamp: string;
  resolved: boolean;
  retryCount: number;
}
interface SecurityStats {
  total24h: number;
  critical24h: number;
  high24h: number;
  topIPs: Array<[string, number]>;
}
interface ErrorStats {
  total24h: number;
  critical24h: number;
  high24h: number;
  resolved24h: number;
}
export default function SecurityMonitor() {
  const [securityEvents, setSecurityEvents] = useState<SecurityEvent[]>([]);
  const [errorLogs, setErrorLogs] = useState<ErrorLog[]>([]);
  const [securityStats, setSecurityStats] = useState<SecurityStats | null>(
    null
  );
  const [errorStats, setErrorStats] = useState<ErrorStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [adminSecret, setAdminSecret] = useState("");
  const [authenticated, setAuthenticated] = useState(false);
  const [activeTab, setActiveTab] = useState<"security" | "errors" | "stats">(
    "security"
  );
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [selectedSeverity, setSelectedSeverity] = useState<string>("all");
  const authenticate = useCallback(() => {
    if (adminSecret && adminSecret.length > 10) {
      setAuthenticated(true);
      setError(null);
    } else {
      setError("Invalid admin secret");
    }
  }, [adminSecret]);
  const fetchSecurityEvents = useCallback(async () => {
    if (!authenticated || !adminSecret) return;
    try {
      const params = new URLSearchParams({
        limit: "50",
      });
      if (selectedSeverity !== "all") {
        params.append("severity", selectedSeverity);
      }
      const response = await fetch(`/api/security-audit?${params}`, {
        headers: {
          Authorization: `Bearer ${adminSecret}`,
          "X-Admin-Secret": adminSecret,
          "Content-Type": "application/json",
        },
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      const data = await response.json();
      setSecurityEvents(data.events || []);
      setSecurityStats(data.stats);
    } catch (err: any) {
      setError(`Failed to fetch security events: ${err.message}`);
    }
  }, [authenticated, adminSecret, selectedSeverity]);
  const fetchErrorLogs = useCallback(async () => {
    if (!authenticated || !adminSecret) return;
    try {
      const params = new URLSearchParams({
        limit: "50",
      });
      if (selectedSeverity !== "all") {
        params.append("severity", selectedSeverity);
      }
      const response = await fetch(`/api/log-error?${params}`, {
        headers: {
          Authorization: `Bearer ${adminSecret}`,
          "X-Admin-Secret": adminSecret,
          "Content-Type": "application/json",
        },
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      const data = await response.json();
      setErrorLogs(data.errors || []);
      setErrorStats(data.stats);
    } catch (err: any) {
      setError(`Failed to fetch error logs: ${err.message}`);
    }
  }, [authenticated, adminSecret, selectedSeverity]);
  const markErrorResolved = async (errorId: string, resolved: boolean) => {
    if (!authenticated || !adminSecret) return;
    try {
      const response = await fetch("/api/log-error", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminSecret}`,
          "X-Admin-Secret": adminSecret,
        },
        body: JSON.stringify({ errorId, resolved }),
      });
      if (response.ok) {
        setErrorLogs((prev) =>
          prev.map((error) =>
            error.id === errorId ? { ...error, resolved } : error
          )
        );
      }
    } catch (err) {
      setError("Failed to update error status");
    }
  };
  useEffect(() => {
    if (authenticated && adminSecret) {
      setLoading(true);
      Promise.all([fetchSecurityEvents(), fetchErrorLogs()]).finally(() =>
        setLoading(false)
      );
    }
  }, [authenticated, adminSecret, fetchSecurityEvents, fetchErrorLogs]);
  useEffect(() => {
    if (!authenticated || !autoRefresh || !adminSecret) return;
    const interval = setInterval(() => {
      fetchSecurityEvents();
      fetchErrorLogs();
    }, 30000);
    return () => clearInterval(interval);
  }, [
    authenticated,
    autoRefresh,
    adminSecret,
    fetchSecurityEvents,
    fetchErrorLogs,
  ]);
  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case "critical":
        return "bg-red-100 text-red-800 border-red-200";
      case "high":
        return "bg-orange-100 text-orange-800 border-orange-200";
      case "medium":
        return "bg-yellow-100 text-yellow-800 border-yellow-200";
      case "low":
        return "bg-blue-100 text-blue-800 border-blue-200";
      default:
        return "bg-gray-100 text-gray-800 border-gray-200";
    }
  };
  const formatTimestamp = (timestamp: string) => {
    return new Date(timestamp).toLocaleString("uk-UA", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  };
  if (!authenticated) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center py-12 px-4">
        <div className="max-w-md w-full bg-white rounded-xl shadow-lg p-8">
          <div className="text-center mb-6">
            <div className="w-16 h-16 bg-gray-900 rounded-full mx-auto mb-4 flex items-center justify-center">
              <svg
                className="w-8 h-8 text-white"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                />
              </svg>
            </div>
            <h1 className="text-2xl font-bold text-gray-900">
              Security Monitor
            </h1>
            <p className="text-gray-600">Enter admin credentials to access</p>
          </div>
          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-800 text-sm">
              {error}
            </div>
          )}
          <div className="space-y-4">
            <input
              type="password"
              placeholder="Admin Secret"
              value={adminSecret}
              onChange={(e) => setAdminSecret(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-900"
              onKeyPress={(e) => e.key === "Enter" && authenticate()}
            />
            <p className="text-xs text-gray-500">
              Enter the admin secret from your environment variables.
              <br />
              If ADMIN_SECRET is not set in Vercel, try:{" "}
              <code className="bg-gray-100 px-1 rounded">
                fallback-admin-secret
              </code>
            </p>
            <button
              onClick={authenticate}
              className="w-full bg-gray-900 text-white py-2 px-4 rounded-lg hover:bg-gray-800 transition-colors cursor-pointer"
            >
              Access Monitor
            </button>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-3xl font-bold text-gray-900">
              Security Monitor
            </h1>
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-2 text-sm text-gray-600">
                <input
                  type="checkbox"
                  checked={autoRefresh}
                  onChange={(e) => setAutoRefresh(e.target.checked)}
                  className="rounded"
                />
                Auto-refresh (30s)
              </label>
              <button
                onClick={() => {
                  fetchSecurityEvents();
                  fetchErrorLogs();
                }}
                className="px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors cursor-pointer"
              >
                Refresh Now
              </button>
            </div>
          </div>
          <div className="flex gap-2 mb-4">
            <button
              onClick={() => setActiveTab("security")}
              className={`px-4 py-2 rounded-lg font-medium transition-colors cursor-pointer ${
                activeTab === "security"
                  ? "bg-gray-900 text-white"
                  : "bg-white text-gray-700 hover:bg-gray-100"
              }`}
            >
              Security Events
            </button>
            <button
              onClick={() => setActiveTab("errors")}
              className={`px-4 py-2 rounded-lg font-medium transition-colors cursor-pointer ${
                activeTab === "errors"
                  ? "bg-gray-900 text-white"
                  : "bg-white text-gray-700 hover:bg-gray-100"
              }`}
            >
              Error Logs
            </button>
            <button
              onClick={() => setActiveTab("stats")}
              className={`px-4 py-2 rounded-lg font-medium transition-colors cursor-pointer ${
                activeTab === "stats"
                  ? "bg-gray-900 text-white"
                  : "bg-white text-gray-700 hover:bg-gray-100"
              }`}
            >
              Statistics
            </button>
          </div>
          <div className="flex gap-4 mb-6">
            <select
              value={selectedSeverity}
              onChange={(e) => setSelectedSeverity(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-900"
            >
              <option value="all">All Severities</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>
        </div>
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-800">
            {error}
          </div>
        )}
        {loading && (
          <div className="text-center py-12">
            <div className="w-8 h-8 border-4 border-gray-200 border-t-gray-900 rounded-full animate-spin mx-auto mb-4"></div>
            <p className="text-gray-600">Loading security data...</p>
          </div>
        )}
        {!loading && activeTab === "security" && (
          <div className="bg-white rounded-xl shadow-lg overflow-hidden">
            <div className="px-6 py-4 bg-gray-50 border-b border-gray-200">
              <h2 className="text-xl font-semibold text-gray-900">
                Security Events
              </h2>
              {securityStats && (
                <p className="text-sm text-gray-600 mt-1">
                  {securityStats.total24h} events in last 24h (
                  {securityStats.critical24h} critical, {securityStats.high24h}{" "}
                  high)
                </p>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Time
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Severity
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Type
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      IP
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Endpoint
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Details
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {securityEvents.map((event) => (
                    <tr key={event.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {formatTimestamp(event.timestamp)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full border ${getSeverityColor(
                            event.severity
                          )}`}
                        >
                          {event.severity}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {event.type.replace(/_/g, " ")}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-mono text-gray-900">
                        {event.ip}
                        {event.geolocation && (
                          <div className="text-xs text-gray-500">
                            {event.geolocation.country}
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {event.endpoint}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900 max-w-xs truncate">
                        {event.details}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
        {!loading && activeTab === "errors" && (
          <div className="bg-white rounded-xl shadow-lg overflow-hidden">
            <div className="px-6 py-4 bg-gray-50 border-b border-gray-200">
              <h2 className="text-xl font-semibold text-gray-900">
                Error Logs
              </h2>
              {errorStats && (
                <p className="text-sm text-gray-600 mt-1">
                  {errorStats.total24h} errors in last 24h (
                  {errorStats.critical24h} critical, {errorStats.resolved24h}{" "}
                  resolved)
                </p>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Time
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Severity
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Source
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Message
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      URL
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Status
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {errorLogs.map((error) => (
                    <tr
                      key={error.id}
                      className={`hover:bg-gray-50 ${
                        error.resolved ? "opacity-60" : ""
                      }`}
                    >
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {formatTimestamp(error.timestamp)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full border ${getSeverityColor(
                            error.severity
                          )}`}
                        >
                          {error.severity}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {error.source}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900 max-w-xs truncate">
                        {error.message}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900 max-w-xs truncate">
                        {error.url}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                            error.resolved
                              ? "bg-green-100 text-green-800"
                              : "bg-red-100 text-red-800"
                          }`}
                        >
                          {error.resolved ? "Resolved" : "Open"}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <button
                          onClick={() =>
                            markErrorResolved(error.id, !error.resolved)
                          }
                          className="text-blue-600 hover:text-blue-800 text-sm cursor-pointer"
                        >
                          {error.resolved ? "Reopen" : "Resolve"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
        {!loading && activeTab === "stats" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl shadow-lg p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">
                Security Statistics (24h)
              </h3>
              {securityStats && (
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Total Events:</span>
                    <span className="font-semibold">
                      {securityStats.total24h}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Critical Events:</span>
                    <span className="font-semibold text-red-600">
                      {securityStats.critical24h}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">High Priority:</span>
                    <span className="font-semibold text-orange-600">
                      {securityStats.high24h}
                    </span>
                  </div>
                </div>
              )}
              {securityStats?.topIPs && securityStats.topIPs.length > 0 && (
                <div className="mt-6">
                  <h4 className="font-medium text-gray-900 mb-3">Top IPs</h4>
                  <div className="space-y-2">
                    {securityStats.topIPs.slice(0, 5).map(([ip, count]) => (
                      <div key={ip} className="flex justify-between text-sm">
                        <span className="font-mono text-gray-700">{ip}</span>
                        <span className="text-gray-600">{count} events</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="bg-white rounded-xl shadow-lg p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">
                Error Statistics (24h)
              </h3>
              {errorStats && (
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Total Errors:</span>
                    <span className="font-semibold">{errorStats.total24h}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Critical Errors:</span>
                    <span className="font-semibold text-red-600">
                      {errorStats.critical24h}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">High Priority:</span>
                    <span className="font-semibold text-orange-600">
                      {errorStats.high24h}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Resolved:</span>
                    <span className="font-semibold text-green-600">
                      {errorStats.resolved24h}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}