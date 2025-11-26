"use client";
import { useCart } from "../context/CartContext";
import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { usePathname } from "next/navigation";
export default function CartButton() {
  const { items, removeItem } = useCart();
  const [open, setOpen] = useState(false);
  const [scrollPosition, setScrollPosition] = useState(0);
  const cartRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const pathname = usePathname();
  const [isScrolled, setIsScrolled] = useState(false);
  useEffect(() => {
    const handleScroll = () => {
      if (!open) {
        const scrollY = window.scrollY;
        setIsScrolled(scrollY > 50);
      }
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [open]);
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (cartRef.current && !cartRef.current.contains(event.target as Node)) {
        handleClose();
      }
    }
    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [open]);
  useEffect(() => {
    return () => {
      const backdrop = document.getElementById("cart-backdrop-element");
      if (backdrop) {
        backdrop.remove();
      }
      document.body.style.overflow = "";
      document.body.style.position = "";
      document.body.style.top = "";
      document.body.style.width = "";
    };
  }, []);
  const handleOpen = () => {
    const currentScrollY = window.scrollY;
    setScrollPosition(currentScrollY);
    const backdrop = document.createElement("div");
    backdrop.id = "cart-backdrop-element";
    backdrop.style.cssText = `
      position: fixed !important;
      top: 0 !important;
      left: 0 !important;
      right: 400px !important;
      bottom: 0 !important;
      backdrop-filter: blur(8px) !important;
      -webkit-backdrop-filter: blur(8px) !important;
      background-color: rgba(0, 0, 0, 0.05) !important;
      z-index: 999999 !important;
      pointer-events: auto !important;
    `;
    backdrop.addEventListener("click", handleClose);
    document.body.appendChild(backdrop);
    document.body.style.overflow = "hidden";
    document.body.style.position = "fixed";
    document.body.style.top = `-${currentScrollY}px`;
    document.body.style.width = "100%";
    setOpen(true);
  };
  const handleClose = () => {
    const backdrop = document.getElementById("cart-backdrop-element");
    if (backdrop) {
      backdrop.remove();
    }
    setOpen(false);
    document.body.style.overflow = "";
    document.body.style.position = "";
    document.body.style.top = "";
    document.body.style.width = "";
    window.scrollTo(0, scrollPosition);
  };
  const handleCheckoutClick = () => {
    handleClose();
    setTimeout(() => {
      router.push("/checkout");
    }, 200);
  };
  const mainPages = ["/", "/catalog", "/about", "/faq"];
  const isMainPage = mainPages.includes(pathname);
  const shouldUsePrimaryColors = !isMainPage || isScrolled;
  const extractPrice = (priceStr: string): number => {
    if (!priceStr) return 0;
    const numericStr = String(priceStr).replace(/[^\d]/g, "");
    return parseInt(numericStr) || 0;
  };
  const formatPrice = (priceStr: string): string => {
    const numericPrice = extractPrice(priceStr);
    return `${numericPrice} ₴`;
  };
  return (
    <div className="relative" ref={cartRef}>
      <button
        onClick={() => (open ? handleClose() : handleOpen())}
        className="p-2 rounded-full hover:bg-white/10 cursor-pointer transition-colors duration-300"
      >
        <svg
          width="28"
          height="28"
          viewBox="0 0 24 24"
          fill="none"
          className="w-7 h-7 transition-colors duration-300 ease-out"
        >
          <path
            d="M6 2L3 6V20C3 21.1 3.9 22 5 22H19C20.1 22 21 21.1 21 20V6L18 2H6Z"
            stroke={shouldUsePrimaryColors ? "#0a174e" : "white"}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
            className="transition-colors duration-300 ease-out"
          />
          <path
            d="M3 6H21"
            stroke={shouldUsePrimaryColors ? "#0a174e" : "white"}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="transition-colors duration-300 ease-out"
          />
          <path
            d="M16 10C16 12.21 14.21 14 12 14C9.79 14 8 12.21 8 10"
            stroke={shouldUsePrimaryColors ? "#0a174e" : "white"}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="transition-colors duration-300 ease-out"
          />
          <path
            d="M16 10C16 12.21 14.21 14 12 14C9.79 14 8 12.21 8 10"
            stroke={shouldUsePrimaryColors ? "#0a174e" : "white"}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
            className="transition-colors duration-300 ease-out"
          />
        </svg>
      </button>
      {items.length > 0 && (
        <div className="absolute -top-2 -right-2 w-5 h-5 bg-red-500 text-white text-xs flex items-center justify-center rounded-full font-bold z-10 animate-pulse">
          {items.length}
        </div>
      )}
      {open && (
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            position: "fixed",
            top: 0,
            right: 0,
            width: "400px",
            maxWidth: "100vw",
            height: "100vh",
            backgroundColor: "white",
            boxShadow: "-4px 0 20px rgba(0, 0, 0, 0.15)",
            zIndex: 1000000,
            display: "flex",
            flexDirection: "column",
            isolation: "isolate",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "24px",
              borderBottom: "1px solid #e5e7eb",
            }}
          >
            <h3
              style={{
                fontSize: "20px",
                fontWeight: "bold",
                color: "#111827",
                margin: 0,
              }}
            >
              Shopping Cart ({items.length})
            </h3>
            <button
              onClick={handleClose}
              style={{
                padding: "8px",
                borderRadius: "50%",
                border: "none",
                backgroundColor: "transparent",
                cursor: "pointer",
                transition: "background-color 0.2s",
              }}
              onMouseEnter={(e) =>
                (e.currentTarget.style.backgroundColor = "#f3f4f6")
              }
              onMouseLeave={(e) =>
                (e.currentTarget.style.backgroundColor = "transparent")
              }
            >
              <svg
                width="24"
                height="24"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>
          <div
            style={{
              flex: 1,
              overflowY: "auto",
              padding: "24px",
            }}
          >
            {items.length === 0 ? (
              <p
                style={{
                  textAlign: "center",
                  color: "#6b7280",
                  marginTop: "40px",
                }}
              >
                Your cart is empty
              </p>
            ) : (
              <div>
                {items.map((item, index) => (
                  <div
                    key={`${item.id}-${item.size}-${index}`}
                    style={{
                      display: "flex",
                      gap: "16px",
                      paddingBottom: "16px",
                      marginBottom: "16px",
                      borderBottom: "1px solid #f3f4f6",
                    }}
                  >
                    <img
                      src={item.image}
                      alt={item.name}
                      style={{
                        width: "60px",
                        height: "60px",
                        objectFit: "cover",
                        borderRadius: "8px",
                      }}
                    />
                    <div style={{ flex: 1 }}>
                      <h4
                        style={{
                          fontSize: "16px",
                          fontWeight: "600",
                          color: "#111827",
                          margin: "0 0 4px 0",
                        }}
                      >
                        {item.name}
                      </h4>
                      <p
                        style={{
                          fontSize: "14px",
                          color: "#6b7280",
                          margin: "0 0 4px 0",
                        }}
                      >
                        Size: {item.size}
                      </p>
                      <p
                        style={{
                          fontSize: "16px",
                          fontWeight: "bold",
                          color: "#0a174e",
                          margin: 0,
                        }}
                      >
                        {formatPrice(item.price)}
                      </p>
                    </div>
                    <button
                      onClick={() => removeItem(item.id, item.size)}
                      style={{
                        padding: "4px",
                        border: "none",
                        backgroundColor: "transparent",
                        cursor: "pointer",
                        color: "#dc2626",
                        borderRadius: "4px",
                      }}
                      onMouseEnter={(e) =>
                        (e.currentTarget.style.backgroundColor = "#fee2e2")
                      }
                      onMouseLeave={(e) =>
                        (e.currentTarget.style.backgroundColor = "transparent")
                      }
                    >
                      <svg
                        width="16"
                        height="16"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                        />
                      </svg>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
          {items.length > 0 && (
            <div
              style={{
                padding: "24px",
                borderTop: "1px solid #e5e7eb",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: "16px",
                }}
              >
                <span
                  style={{
                    fontSize: "18px",
                    fontWeight: "bold",
                    color: "#111827",
                  }}
                >
                  Total:
                </span>
                <span
                  style={{
                    fontSize: "18px",
                    fontWeight: "bold",
                    color: "#0a174e",
                  }}
                >
                  {formatPrice(
                    String(
                      items.reduce(
                        (total, item) => total + extractPrice(item.price),
                        0
                      )
                    )
                  )}
                </span>
              </div>
              <button
                onClick={handleCheckoutClick}
                style={{
                  width: "100%",
                  padding: "12px 24px",
                  backgroundColor: "#0a174e",
                  color: "white",
                  border: "none",
                  borderRadius: "8px",
                  fontSize: "16px",
                  fontWeight: "600",
                  cursor: "pointer",
                  transition: "all 0.2s",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = "#1e40af";
                  e.currentTarget.style.transform = "translateY(-1px)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = "#0a174e";
                  e.currentTarget.style.transform = "translateY(0)";
                }}
              >
                Proceed to Checkout
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}