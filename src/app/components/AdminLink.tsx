"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
export default function AdminLink() {
  const [showAdminLink, setShowAdminLink] = useState(false);
  const [clickCount, setClickCount] = useState(0);
  useEffect(() => {
    const handleKeyPress = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key === "A") {
        setShowAdminLink(true);
        setTimeout(() => setShowAdminLink(false), 10000);
      }
    };
    window.addEventListener("keydown", handleKeyPress);
    return () => window.removeEventListener("keydown", handleKeyPress);
  }, []);
  const handleLogoClick = () => {
    setClickCount((prev) => prev + 1);
    if (clickCount >= 4) {
      setShowAdminLink(true);
      setClickCount(0);
      setTimeout(() => setShowAdminLink(false), 10000);
    }
    setTimeout(() => setClickCount(0), 2000);
  };
  if (!showAdminLink) {
    return (
      <div
        onClick={handleLogoClick}
        className="fixed bottom-4 right-4 w-8 h-8 opacity-0 cursor-default"
        aria-hidden="true"
      />
    );
  }
  return (
    <Link
      href="/admin-panel"
      className="fixed bottom-4 right-4 px-4 py-2 bg-gray-900 text-white rounded-lg shadow-lg hover:bg-gray-800 transition-colors z-50 text-sm font-medium"
    >
      Admin Panel
    </Link>
  );
}