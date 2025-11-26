"use client";
import { useEffect, useState, useRef } from "react";
import { usePathname } from "next/navigation";
import { auth } from "../../firebaseClient";
import {
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  User,
} from "firebase/auth";
export default function LoginButton() {
  const [user, setUser] = useState<User | null>(null);
  const [open, setOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, setUser);
    return () => unsub();
  }, []);
  useEffect(() => {
    const handleScroll = () => {
      const scrollY = window.scrollY;
      setIsScrolled(scrollY > 50);
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);
  const handleLogin = async () => {
    const provider = new GoogleAuthProvider();
    await signInWithPopup(auth, provider);
    setOpen(false);
  };
  const handleLogout = async () => {
    await signOut(auth);
    setOpen(false);
  };
  const mainPages = ["/", "/catalog", "/about", "/faq"];
  const isMainPage = mainPages.includes(pathname);
  const shouldUsePrimaryColors = !isMainPage || isScrolled;
  const iconColor = shouldUsePrimaryColors ? "#0a174e" : "white";
  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="p-2 rounded-full hover:bg-white/10 cursor-pointer transition-colors duration-300"
        aria-label="Account menu"
      >
        <svg
          width="32"
          height="32"
          fill="none"
          viewBox="-2 -2 32 32"
          className="transition-colors duration-300 ease-out"
        >
          <circle
            cx="14"
            cy="14"
            r="14"
            fill="none"
            stroke={iconColor}
            strokeWidth="1.5"
            className="transition-colors duration-300 ease-out"
          />
          <circle
            cx="14"
            cy="11"
            r="4"
            fill={iconColor}
            className="transition-colors duration-300 ease-out"
          />
          <path
            d="M7 21.5c0-3.5 3.1-6.5 7-6.5s7 3 7 6.5"
            stroke={iconColor}
            strokeWidth="1.5"
            fill="none"
            className="transition-colors duration-300 ease-out"
          />
        </svg>
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-lg border border-gray-100 z-50 animate-fade-in-down">
          {!user ? (
            <div className="flex flex-col py-2">
              <button
                onClick={handleLogin}
                className="px-4 py-2 text-left text-gray-800 hover:bg-gray-50 transition-colors cursor-pointer"
              >
                Log in
              </button>
              <button
                onClick={handleLogin}
                className="px-4 py-2 text-left text-gray-800 hover:bg-gray-50 transition-colors cursor-pointer"
              >
                Sign up
              </button>
            </div>
          ) : (
            <div className="flex flex-col py-2">
              <div className="px-4 py-2 text-gray-700 text-sm truncate">
                {user.displayName || user.email}
              </div>
              <button
                onClick={handleLogout}
                className="px-4 py-2 text-left hover:bg-gray-50 transition-colors text-red-600 cursor-pointer"
              >
                Log out
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}