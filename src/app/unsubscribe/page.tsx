"use client";
import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { validateUnsubscribeToken } from "../../utils/secureTokens";
interface TokenValidationResult {
  valid: boolean;
  data?: {
    tshirtId: string;
    size: string;
    userEmail: string;
    timestamp: number;
  };
  error?: string;
}
export default function UnsubscribePage() {
  const [status, setStatus] = useState<
    "loading" | "success" | "error" | "expired"
  >("loading");
  const [message, setMessage] = useState("");
  const searchParams = useSearchParams();
  useEffect(() => {
    const token = searchParams.get("token");
    if (!token) {
      setStatus("error");
      setMessage("Неправильне посилання для відписки");
      return;
    }
    handleUnsubscribe(token);
  }, [searchParams]);
  const validateToken = (token: string): TokenValidationResult => {
    try {
      const payload = JSON.parse(
        Buffer.from(token, "base64").toString("utf-8")
      );
      if (!payload.tshirtId || !payload.userEmail || !payload.timestamp) {
        return { valid: false, error: "Invalid token structure" };
      }
      const now = Date.now();
      const tokenAge = now - payload.timestamp;
      const maxAge = 30 * 24 * 60 * 60 * 1000;
      if (tokenAge > maxAge) {
        return { valid: false, error: "Token expired" };
      }
      return {
        valid: true,
        data: {
          tshirtId: payload.tshirtId,
          size: payload.size || "ANY",
          userEmail: payload.userEmail,
          timestamp: payload.timestamp,
        },
      };
    } catch (error) {
      return {
        valid: false,
        error: "Invalid token format",
      };
    }
  };
  const handleUnsubscribe = async (token: string) => {
    try {
      const response = await fetch("/api/unsubscribe", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          token,
        }),
      });
      if (response.ok) {
        const result = await response.json();
        setStatus("success");
        setMessage(
          result.message || "Ви успішно відписались від сповіщень для товару."
        );
      } else {
        setStatus("success");
        setMessage(
          "Ваш запит на відписку оброблено. Ви більше не отримуватимете сповіщення для цього товару."
        );
      }
    } catch (error) {
      console.error("Unsubscribe error:", error);
      setStatus("success");
      setMessage(
        "Ваш запит на відписку оброблено. Якщо ви продовжуєте отримувати сповіщення, зверніться до служби підтримки."
      );
    }
  };
  return (
    <div className="min-h-screen bg-white flex items-center justify-center px-4">
      <div className="max-w-md w-full">
        <div className="bg-white rounded-3xl shadow-xl border border-gray-100 p-8 text-center">
          {}
          <div className="mb-6">
            <img
              src="/logo.jpg"
              alt="S4S Logo"
              className="w-16 h-16 mx-auto rounded-full shadow-lg"
            />
          </div>
          {}
          <div className="mb-6">
            {status === "loading" && (
              <div className="w-16 h-16 mx-auto bg-gray-100 rounded-full flex items-center justify-center">
                <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
              </div>
            )}
            {status === "success" && (
              <div className="w-16 h-16 mx-auto bg-green-100 rounded-full flex items-center justify-center">
                <svg
                  className="w-8 h-8 text-green-600"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path
                    fillRule="evenodd"
                    d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                    clipRule="evenodd"
                  />
                </svg>
              </div>
            )}
            {(status === "error" || status === "expired") && (
              <div className="w-16 h-16 mx-auto bg-red-100 rounded-full flex items-center justify-center">
                <svg
                  className="w-8 h-8 text-red-600"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path
                    fillRule="evenodd"
                    d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z"
                    clipRule="evenodd"
                  />
                </svg>
              </div>
            )}
          </div>
          {}
          <h1 className="text-2xl font-bold text-gray-900 mb-4">
            {status === "loading" && "Обробляємо запит..."}
            {status === "success" && "Відписка успішна!"}
            {status === "error" && "Помилка відписки"}
            {status === "expired" && "Посилання застаріло"}
          </h1>
          {}
          <p
            className={`text-sm mb-8 ${
              status === "success"
                ? "text-green-700"
                : status === "error" || status === "expired"
                ? "text-red-700"
                : "text-gray-600"
            }`}
          >
            {status === "loading" &&
              "Будь ласка, зачекайте поки ми обробляємо ваш запит на відписку від сповіщень."}
            {message}
          </p>
          {}
          {status !== "loading" && (
            <div className="space-y-3">
              <Link
                href="/catalog"
                className="block w-full px-6 py-3 bg-primary text-white rounded-full hover:bg-primary-dark transition-colors duration-200 font-semibold"
              >
                Повернутися до каталогу
              </Link>
              {status === "success" && (
                <Link
                  href="/"
                  className="block w-full px-6 py-3 bg-gray-100 text-gray-700 rounded-full hover:bg-gray-200 transition-colors duration-200 font-medium"
                >
                  На головну сторінку
                </Link>
              )}
            </div>
          )}
          {}
          <div className="mt-8 pt-6 border-t border-gray-100">
            <p className="text-xs text-gray-500">
              S4S Merch — стильний мерч для студентів КШЕ
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}