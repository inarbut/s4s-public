import React, { useState, useEffect } from "react";
import { auth } from "@/firebaseClient";
import { onAuthStateChanged, User } from "firebase/auth";
import {
  createStockNotification,
  getTotalStock,
} from "../../utils/stockNotifications";
interface StockNotificationButtonProps {
  tshirtId: string;
  tshirtName: string;
  inventory: Record<string, number>;
  csrfToken: string;
  className?: string;
}
export default function StockNotificationButton({
  tshirtId,
  tshirtName,
  inventory,
  csrfToken,
  className = "",
}: StockNotificationButtonProps) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string>("");
  const [messageType, setMessageType] = useState<"success" | "error" | "">("");
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });
    return () => unsubscribe();
  }, []);
  useEffect(() => {
    if (message) {
      const timer = setTimeout(() => {
        setMessage("");
        setMessageType("");
      }, 6000);
      return () => clearTimeout(timer);
    }
  }, [message]);
  const shouldShowButton = (): boolean => {
    return getTotalStock(inventory) === 0;
  };
  const handleNotifyClick = async () => {
    if (!user) {
      setMessage("Вам потрібно мати акаунт для цієї дії");
      setMessageType("error");
      return;
    }
    if (!user.email) {
      setMessage("Помилка: не вдалося отримати email користувача");
      setMessageType("error");
      return;
    }
    setLoading(true);
    setMessage("");
    try {
      const result = await createStockNotification(
        {
          tshirtId,
          size: "ANY",
          userEmail: user.email,
          userId: user.uid,
        },
        csrfToken
      );
      if (result.success) {
        setMessage(result.message);
        setMessageType("success");
      } else {
        setMessage(result.error || "Помилка при створенні сповіщення");
        setMessageType("error");
      }
    } catch (error) {
      setMessage("Помилка при створенні сповіщення");
      setMessageType("error");
    } finally {
      setLoading(false);
    }
  };
  if (!shouldShowButton()) {
    return null;
  }
  return (
    <div className={`space-y-3 ${className}`}>
      <button
        onClick={handleNotifyClick}
        disabled={loading}
        className={`
          w-full px-6 py-3 rounded-lg font-bold text-sm text-white 
          transition-all duration-300
          ${
            loading
              ? "bg-gray-400 cursor-not-allowed"
              : "bg-primary hover:bg-primary-dark shadow-md hover:shadow-lg active:scale-95"
          }
          focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 cursor-pointer
        `}
      >
        <div className="flex items-center justify-center space-x-2">
          {loading ? (
            <>
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              <span>Створюємо сповіщення...</span>
            </>
          ) : (
            <>
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
                />
              </svg>
              <span>Сповістити про наявність</span>
            </>
          )}
        </div>
      </button>
      {message && (
        <div
          className={`
            p-4 rounded-lg text-sm font-medium text-center 
            transition-all duration-300
            ${
              messageType === "success"
                ? "bg-green-50 text-green-800 border border-green-200"
                : "bg-red-50 text-red-800 border border-red-200"
            }
          `}
        >
          <div className="flex items-center justify-center space-x-2">
            {messageType === "success" ? (
              <svg
                className="w-5 h-5 text-green-600"
                fill="currentColor"
                viewBox="0 0 20 20"
              >
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                  clipRule="evenodd"
                />
              </svg>
            ) : (
              <svg
                className="w-5 h-5 text-red-600"
                fill="currentColor"
                viewBox="0 0 20 20"
              >
                <path
                  fillRule="evenodd"
                  d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z"
                  clipRule="evenodd"
                />
              </svg>
            )}
            <span>{message}</span>
          </div>
        </div>
      )}
    </div>
  );
}