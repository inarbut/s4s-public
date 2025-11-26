"use client";
import { useState, useEffect } from "react";
export default function AdaptiveNavText() {
  const [isScrolled, setIsScrolled] = useState(false);
  useEffect(() => {
    const handleScroll = () => {
      const scrollY = window.scrollY;
      setIsScrolled(scrollY > 45);
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);
  return (
    <span
      className="text-lg sm:text-2xl font-bold tracking-wide transition-colors duration-300 ease-out truncate"
      style={{
        color: isScrolled ? "#0a174e" : "white",
      }}
    >
      <span className="hidden sm:inline">S4S </span>
      <span className="font-light hidden sm:inline">
        | Students for Students
      </span>
      <span className="sm:hidden">S4S</span>
    </span>
  );
}