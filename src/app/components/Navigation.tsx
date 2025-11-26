"use client";
import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import CartButton from "./CartButton";
import LoginButton from "./LoginButton";
export default function Navigation() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const pathname = usePathname();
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
    setIsMobileMenuOpen(false);
  }, [pathname]);
  const navItems: Array<{ href: string; label: string }> = [
    { href: "/", label: "Головна" },
    { href: "/catalog", label: "Каталог" },
    { href: "/about", label: "Про нас" },
    { href: "/faq", label: "FAQ" },
  ];
  const mainPages = ["/", "/catalog", "/about", "/faq"];
  const isMainPage = mainPages.includes(pathname);
  const shouldUsePrimaryColors = !isMainPage || isScrolled;
  return (
    <header
      className={`w-full fixed top-0 z-50 transition-all duration-300 ${
        shouldUsePrimaryColors
          ? "bg-white/95 backdrop-blur-lg shadow-lg border-b border-primary/20"
          : "bg-transparent"
      }`}
    >
      <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 lg:h-20">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-3 group">
              <div className="relative">
                <Image
                  src="/logo.jpg"
                  alt="S4S Logo"
                  width={48}
                  height={48}
                  className="h-10 w-10 lg:h-12 lg:w-12 rounded-full shadow-lg object-cover transition-transform duration-300 group-hover:scale-110"
                  priority
                  quality={90}
                  sizes="(max-width: 1024px) 40px, 48px"
                />
              </div>
              <div className="hidden sm:block">
                <h1
                  className={`text-lg lg:text-xl font-bold transition-colors duration-300 ${
                    shouldUsePrimaryColors ? "text-primary" : "text-white"
                  }`}
                >
                  S4S Merch
                </h1>
                <p
                  className={`text-xs transition-colors duration-300 ${
                    shouldUsePrimaryColors ? "text-primary/70" : "text-white/80"
                  }`}
                >
                  Students for Students
                </p>
              </div>
            </Link>
          </div>
          <div className="hidden lg:flex items-center space-x-8">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href as any}
                className={`relative px-3 py-2 text-sm font-medium transition-colors duration-300 group ${
                  pathname === item.href
                    ? shouldUsePrimaryColors
                      ? "text-primary"
                      : "text-white"
                    : shouldUsePrimaryColors
                    ? "text-primary/80 hover:text-primary"
                    : "text-white/80 hover:text-white"
                }`}
              >
                {item.label}
                <span
                  className={`absolute bottom-0 left-0 w-full h-0.5 transform origin-left transition-all duration-300 ${
                    pathname === item.href
                      ? shouldUsePrimaryColors
                        ? "bg-primary scale-x-100"
                        : "bg-white scale-x-100"
                      : "bg-primary scale-x-0 group-hover:scale-x-100"
                  }`}
                />
              </Link>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <CartButton />
            <LoginButton />
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className={`lg:hidden p-2 rounded-lg transition-colors duration-300 ${
                shouldUsePrimaryColors
                  ? "text-primary hover:bg-primary/10"
                  : "text-white hover:bg-white/10"
              }`}
              aria-label="Toggle mobile menu"
            >
              <div className="w-6 h-6 flex flex-col justify-center">
                <span
                  className={`block h-0.5 w-6 transform transition-all duration-300 ${
                    shouldUsePrimaryColors ? "bg-primary" : "bg-white"
                  } ${
                    isMobileMenuOpen
                      ? "rotate-45 translate-y-1"
                      : "-translate-y-1"
                  }`}
                />
                <span
                  className={`block h-0.5 w-6 transform transition-all duration-300 ${
                    shouldUsePrimaryColors ? "bg-primary" : "bg-white"
                  } ${isMobileMenuOpen ? "opacity-0" : "opacity-100"}`}
                />
                <span
                  className={`block h-0.5 w-6 transform transition-all duration-300 ${
                    shouldUsePrimaryColors ? "bg-primary" : "bg-white"
                  } ${
                    isMobileMenuOpen
                      ? "-rotate-45 -translate-y-1"
                      : "translate-y-1"
                  }`}
                />
              </div>
            </button>
          </div>
        </div>
        <AnimatePresence>
          {isMobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.3 }}
              className="lg:hidden border-t border-primary/20 bg-white/95 backdrop-blur-lg"
            >
              <div className="py-4 space-y-2">
                {navItems.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href as any}
                    className={`block px-4 py-3 text-base font-medium transition-colors duration-200 ${
                      pathname === item.href
                        ? "text-primary bg-primary/10"
                        : "text-primary/80 hover:text-primary hover:bg-primary/5"
                    }`}
                  >
                    {item.label}
                  </Link>
                ))}
                <div className="px-4 py-3 border-t border-primary/20 mt-4">
                  <div className="flex items-center gap-4">
                    <a
                      href="https://t.me/S4Smerch"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 text-blue-600 hover:text-blue-800 transition-colors"
                    >
                      <svg
                        className="w-5 h-5"
                        fill="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path d="m20.665 3.717-17.73 6.837c-1.21.486-1.203 1.161-.222 1.462l4.552 1.42 10.532-6.645c.498-.303.953-.14.579.192l-8.533 7.701h-.002l.002.001-.314 4.692c.46 0 .663-.211.921-.46l2.211-2.15 4.599 3.397c.848.467 1.457.227 1.668-.785l3.117-14.701c.309-1.239-.473-1.8-1.282-1.434z" />
                      </svg>
                      <span className="text-sm">Telegram</span>
                    </a>
                    <a
                      href="https://instagram.com/s4s_merch"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 text-pink-600 hover:text-pink-800 transition-colors"
                    >
                      <svg
                        className="w-5 h-5"
                        fill="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                      </svg>
                      <span className="text-sm">Instagram</span>
                    </a>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>
    </header>
  );
}