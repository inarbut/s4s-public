"use client";
import { Component, ErrorInfo, ReactNode } from "react";
import Link from "next/link";
interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}
interface State {
  hasError: boolean;
  error?: Error;
  errorInfo?: ErrorInfo;
  errorId?: string;
}
class EnhancedErrorBoundary extends Component<Props, State> {
  private retryCount = 0;
  private maxRetries = 3;
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError(error: Error): State {
    const errorId = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    return {
      hasError: true,
      error,
      errorId,
    };
  }
  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    this.setState({ errorInfo });
    const errorData = {
      message: error.message,
      stack: error.stack,
      componentStack: errorInfo.componentStack,
      errorId: this.state.errorId,
      url: window.location.href,
      userAgent: navigator.userAgent,
      timestamp: new Date().toISOString(),
      retryCount: this.retryCount,
    };
    this.logError(errorData);
    if (process.env.NODE_ENV === "development") {
      console.group("🚨 Error Boundary Caught Error");
      console.error("Error:", error);
      console.error("Error Info:", errorInfo);
      console.error("Error Data:", errorData);
      console.groupEnd();
    }
  }
  private async logError(errorData: any) {
    try {
      const response = await fetch("/api/log-error", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Error-Source": "client-boundary",
        },
        body: JSON.stringify(errorData),
      });
      if (!response.ok) {
        console.warn("Failed to log error to server");
      }
    } catch (logError) {
      console.warn("Error logging failed:", logError);
    }
  }
  private handleRetry = () => {
    if (this.retryCount < this.maxRetries) {
      this.retryCount++;
      this.setState({
        hasError: false,
        error: undefined,
        errorInfo: undefined,
      });
    }
  };
  private handleReload = () => {
    window.location.reload();
  };
  private handleGoHome = () => {
    window.location.href = "/";
  };
  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }
      const canRetry = this.retryCount < this.maxRetries;
      const isNetworkError =
        this.state.error?.message?.includes("fetch") ||
        this.state.error?.message?.includes("network");
      const isChunkError =
        this.state.error?.message?.includes("Loading chunk") ||
        this.state.error?.message?.includes("ChunkLoadError");
      return (
        <div className="min-h-screen bg-white flex flex-col items-center justify-center py-12 px-4">
          <div className="text-center max-w-2xl">
            <div className="w-24 h-24 bg-red-100 rounded-full mx-auto mb-6 flex items-center justify-center">
              <svg
                className="w-12 h-12 text-red-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                />
              </svg>
            </div>
            <h1 className="text-3xl font-bold text-gray-900 mb-4">
              {isChunkError
                ? "App Update Available"
                : isNetworkError
                ? "Connection Problem"
                : "Something went wrong"}
            </h1>
            <p className="text-gray-600 mb-6 leading-relaxed">
              {isChunkError
                ? "A new version of the app is available. Please refresh the page to get the latest updates."
                : isNetworkError
                ? "There seems to be a network connection issue. Please check your internet connection and try again."
                : "We encountered an unexpected error. Our team has been notified and is working on a fix."}
            </p>
            {process.env.NODE_ENV === "development" && this.state.error && (
              <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-left">
                <h3 className="font-semibold text-red-800 mb-2">
                  Debug Information:
                </h3>
                <pre className="text-xs text-red-700 overflow-auto max-h-32">
                  {this.state.error.message}
                </pre>
                {this.state.errorInfo && (
                  <details className="mt-2">
                    <summary className="text-red-800 cursor-pointer">
                      Component Stack
                    </summary>
                    <pre className="text-xs text-red-700 mt-2 overflow-auto max-h-32">
                      {this.state.errorInfo.componentStack}
                    </pre>
                  </details>
                )}
              </div>
            )}
            <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
              {(isChunkError || isNetworkError) && (
                <button
                  onClick={this.handleReload}
                  className="px-6 py-3 bg-blue-600 text-white rounded-full hover:bg-blue-700 transition-colors font-semibold cursor-pointer inline-flex items-center"
                >
                  <svg
                    className="w-4 h-4 mr-2"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                    />
                  </svg>
                  Refresh Page
                </button>
              )}
              {canRetry && !isChunkError && (
                <button
                  onClick={this.handleRetry}
                  className="px-6 py-3 bg-gray-900 text-white rounded-full hover:bg-gray-700 transition-colors font-semibold cursor-pointer inline-flex items-center"
                >
                  <svg
                    className="w-4 h-4 mr-2"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                    />
                  </svg>
                  Try Again ({this.maxRetries - this.retryCount} left)
                </button>
              )}
              <Link
                href="/"
                className="inline-flex items-center px-6 py-3 bg-gray-100 text-gray-700 rounded-full hover:bg-gray-200 transition-colors font-semibold cursor-pointer"
              >
                <svg
                  className="w-4 h-4 mr-2"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M10 19l-7-7m0 0l7-7m-7 7h18"
                  />
                </svg>
                Back to Shop
              </Link>
            </div>
            {this.state.errorId && (
              <div className="mt-6 text-sm text-gray-500">
                Error ID: {this.state.errorId}
                <br />
                Please include this ID when contacting support.
              </div>
            )}
            <div className="mt-8 text-sm text-gray-500">
              <p>Need help?</p>
              <div className="flex justify-center gap-4 mt-2">
                <a
                  href="https://t.me/S4Smerch"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 hover:text-blue-800 transition-colors"
                >
                  Contact us on Telegram
                </a>
                <span>•</span>
                <a
                  href="https://instagram.com/s4s.merch"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 hover:text-blue-800 transition-colors"
                >
                  Instagram
                </a>
              </div>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
export default EnhancedErrorBoundary;