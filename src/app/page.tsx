"use client";
import CachedImage from "./components/CachedImage";
import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { motion } from "framer-motion";
import Link from "next/link";
import { auth, db } from "@/firebaseClient";
import { onAuthStateChanged } from "firebase/auth";
import { collection, getDocs, query, orderBy, limit } from "firebase/firestore";
import { useHasMounted } from "@/hooks/useHasMounted";
import { useCart } from "./context/CartContext";
import ContactFooter from "./components/ContactFooter";
import { preloadCriticalImages } from "../utils/imageCache";
type Tshirt = {
  id: string;
  name: string;
  description: string;
  price: string;
  category: string;
  images: string[];
  previewImageIndex?: number;
  inventory: {
    XS: number;
    S: number;
    M: number;
    L: number;
    XL: number;
  };
  createdAt?: unknown;
};
const sizes = ["XS", "S", "M", "L", "XL"];
export default function Home() {
  const [topTshirts, setTopTshirts] = useState<Tshirt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const hasMounted = useHasMounted();
  const { addItem } = useCart();
  const [selectedSizes, setSelectedSizes] = useState<{ [id: string]: string }>(
    {}
  );
  const [buttonStates, setButtonStates] = useState<{
    [id: string]: "normal" | "adding" | "added";
  }>({});
  const addingRef = useRef(false);
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, () => {});
    return () => unsub();
  }, []);
  const loadTopTshirts = useCallback(async () => {
    try {
      setLoading(true);
      const cached = localStorage.getItem("homeCache");
      const cacheTime = localStorage.getItem("homeCacheTime");
      if (cached && cacheTime) {
        const age = Date.now() - parseInt(cacheTime);
        if (age < 600000) {
          const parsedCache = JSON.parse(cached);
          setTopTshirts(parsedCache.slice(0, 6));
          preloadCriticalImages(
            parsedCache
              .slice(0, 6)
              .map((item: Tshirt) => item.images[item.previewImageIndex || 0])
              .filter(Boolean)
          );
          setLoading(false);
          return;
        }
      }
      const q = query(
        collection(db, "tshirts"),
        orderBy("createdAt", "desc"),
        limit(12)
      );
      const querySnapshot = await getDocs(q);
      const tshirtList: Tshirt[] = [];
      querySnapshot.forEach((doc) => {
        const data = doc.data();
        tshirtList.push({
          id: doc.id,
          name: data.name || "Unnamed T-shirt",
          description: data.description || "No description available",
          price: data.price || "$0.00",
          category: data.category || "OTHER",
          images: Array.isArray(data.images) ? data.images.slice(0, 1) : [],
          previewImageIndex: data.previewImageIndex || 0,
          inventory: data.inventory || {
            XS: 0,
            S: 0,
            M: 0,
            L: 0,
            XL: 0,
          },
          createdAt: data.createdAt,
        } as Tshirt);
      });
      localStorage.setItem("homeCache", JSON.stringify(tshirtList));
      localStorage.setItem("homeCacheTime", Date.now().toString());
      setTopTshirts(tshirtList.slice(0, 6));
      preloadCriticalImages(
        tshirtList
          .slice(0, 6)
          .map((item) => item.images[item.previewImageIndex || 0])
          .filter(Boolean)
      );
    } catch (error) {
      console.error("Error loading t-shirts:", error);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    loadTopTshirts();
  }, [loadTopTshirts]);
  const handleAddToCart = useCallback(
    async (shirt: Tshirt) => {
      if (addingRef.current) return;
      const selectedSize = selectedSizes[shirt.id];
      try {
        addingRef.current = true;
        setButtonStates((prev) => ({ ...prev, [shirt.id]: "adding" }));
        setError(null);
        if (!selectedSize) {
          setError("Будь ласка, оберіть розмір");
          setButtonStates((prev) => ({ ...prev, [shirt.id]: "normal" }));
          addingRef.current = false;
          return;
        }
        const inventory = shirt.inventory || {};
        const availableQuantity =
          inventory[selectedSize as keyof typeof inventory] || 0;
        if (availableQuantity === 0) {
          setError(`Розмір ${selectedSize} відсутній на складі!`);
          setButtonStates((prev) => ({ ...prev, [shirt.id]: "normal" }));
          addingRef.current = false;
          return;
        }
        setError(null);
        addItem({
          id: parseInt(shirt.id.slice(-6), 36),
          name: shirt.name,
          size: selectedSize,
          price: shirt.price,
          quantity: 1,
          image:
            shirt.images[shirt.previewImageIndex || 0] ||
            shirt.images[0] ||
            "/logo.jpg",
        });
        setButtonStates((prev) => ({ ...prev, [shirt.id]: "added" }));
        setTimeout(() => {
          setButtonStates((prev) => ({ ...prev, [shirt.id]: "normal" }));
          addingRef.current = false;
        }, 1500);
      } catch (err) {
        setError("Помилка при додаванні до кошика");
        setButtonStates((prev) => ({ ...prev, [shirt.id]: "normal" }));
        addingRef.current = false;
      }
    },
    [selectedSizes, addItem]
  );
  const getTotalStock = useCallback((inventory: Record<string, number>) => {
    return Object.values(inventory).reduce(
      (total: number, stock: number) => total + (stock || 0),
      0
    );
  }, []);
  if (!hasMounted) {
    return null;
  }
  return (
    <div className="min-h-screen w-full bg-white flex flex-col">
      <section className="relative w-full min-h-screen flex items-center justify-center bg-gradient-to-br from-primary via-primary/95 to-secondary overflow-hidden">
        <div className="absolute inset-0 bg-black/20"></div>
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-20 left-10 w-32 h-32 bg-white rounded-full blur-3xl animate-pulse"></div>
          <div className="absolute bottom-20 right-10 w-48 h-48 bg-white rounded-full blur-3xl animate-pulse delay-1000"></div>
          <div className="absolute top-1/2 left-1/3 w-24 h-24 bg-white rounded-full blur-2xl animate-pulse delay-500"></div>
        </div>
        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <motion.div
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1 }}
            className="mb-12"
          >
            <h1 className="text-5xl sm:text-6xl lg:text-7xl font-extrabold text-white mb-8 leading-tight">
              <span className="block">S4S</span>
              <span className="block bg-gradient-to-r from-white to-white/80 bg-clip-text text-transparent">
                Merch Shop
              </span>
            </h1>
            <p className="text-xl sm:text-2xl lg:text-3xl text-white/90 mb-8 max-w-4xl mx-auto leading-relaxed">
              Неофіційний мерч для студентів КШЕ
            </p>
            <p className="text-lg text-white/80 mb-12 max-w-2xl mx-auto">
              Футболки, худі та аксесуари з символікою факультетів. Якісна
              продукція від студентів для студентів.
            </p>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1, delay: 0.3 }}
            className="flex flex-col sm:flex-row gap-6 justify-center items-center mb-12"
          >
            <Link
              href="/catalog"
              className="inline-flex items-center px-8 py-4 bg-white text-primary text-lg font-semibold rounded-full hover:bg-white/90 transition-all duration-300 transform hover:scale-105 shadow-2xl"
            >
              <span>Переглянути каталог</span>
              <svg
                className="ml-2 w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M17 8l4 4m0 0l-4 4m4-4H3"
                />
              </svg>
            </Link>
            <Link
              href="/about"
              className="inline-flex items-center px-8 py-4 border-2 border-white text-white text-lg font-semibold rounded-full hover:bg-white hover:text-primary transition-all duration-300 transform hover:scale-105"
            >
              Про нас
            </Link>
          </motion.div>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 1, delay: 0.6 }}
          >
            <div className="flex justify-center items-center gap-8">
              <a
                href="https://t.me/S4Smerch"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-white/80 hover:text-white transition-colors"
              >
                <svg
                  className="w-6 h-6"
                  fill="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path d="m20.665 3.717-17.73 6.837c-1.21.486-1.203 1.161-.222 1.462l4.552 1.42 10.532-6.645c.498-.303.953-.14.579.192l-8.533 7.701h-.002l.002.001-.314 4.692c.46 0 .663-.211.921-.46l2.211-2.15 4.599 3.397c.848.467 1.457.227 1.668-.789l3.019-14.228c.309-1.239-.473-1.8-1.282-1.434z" />
                </svg>
                <span>Telegram</span>
              </a>
              <a
                href="https://www.instagram.com/s4s.merch"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-white/80 hover:text-white transition-colors"
              >
                <svg
                  className="w-6 h-6"
                  fill="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                </svg>
                <span>Instagram</span>
              </a>
            </div>
          </motion.div>
        </div>
      </section>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8 p-4 bg-red-50 border border-red-200 rounded-xl text-red-800"
          >
            {error}
          </motion.div>
        )}
        <motion.section
          initial={{ opacity: 0, y: 50 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8 }}
          className="mb-20"
        >
          <h2 className="text-4xl font-bold text-primary text-center mb-16">
            Топ товари
          </h2>
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="bg-gray-100 rounded-3xl p-6 animate-pulse"
                >
                  <div className="aspect-square bg-gray-200 rounded-2xl mb-4"></div>
                  <div className="h-6 bg-gray-200 rounded mb-2"></div>
                  <div className="h-4 bg-gray-200 rounded mb-4"></div>
                  <div className="h-8 bg-gray-200 rounded"></div>
                </div>
              ))}
            </div>
          ) : topTshirts.length === 0 ? (
            <div className="text-center py-12">
              <div className="w-24 h-24 bg-gray-200 rounded-full mx-auto mb-4 flex items-center justify-center">
                <svg
                  className="w-12 h-12 text-gray-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.5}
                    d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"
                  />
                </svg>
              </div>
              <h3 className="text-2xl font-bold text-gray-900 mb-2">
                Поки що товари відсутні
              </h3>
              <p className="text-gray-500 mb-6">
                Незабаром з'являться нові товари!
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {topTshirts.map((shirt, idx) => {
                const totalStock = getTotalStock(shirt.inventory);
                const selectedSize = selectedSizes[shirt.id];
                const sizeStock = selectedSize
                  ? shirt.inventory[
                      selectedSize as keyof typeof shirt.inventory
                    ] || 0
                  : 0;
                const buttonState = buttonStates[shirt.id] || "normal";
                const isAddToCartDisabled =
                  !selectedSize ||
                  totalStock === 0 ||
                  sizeStock === 0 ||
                  buttonState === "adding";
                return (
                  <motion.div
                    key={shirt.id}
                    initial={{ opacity: 0, y: 50 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.6, delay: idx * 0.1 }}
                    className="bg-white rounded-3xl shadow-lg hover:shadow-xl transition-all duration-300 border border-primary/10 hover:border-primary/30 overflow-hidden group"
                  >
                    <div className="relative h-64 bg-primary/5 overflow-hidden">
                      {shirt.images && shirt.images.length > 0 ? (
                        <CachedImage
                          src={shirt.images[shirt.previewImageIndex || 0]}
                          alt={shirt.name}
                          width={300}
                          height={192}
                          className="w-full h-full object-cover rounded-xl shadow-md border border-gray-200 bg-gray-50 group-hover:opacity-90 transition-opacity"
                          quality={75}
                          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 25vw"
                          priority={idx < 3}
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-primary/10">
                          <svg
                            className="w-16 h-16 text-primary/50"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={1}
                              d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                            />
                          </svg>
                        </div>
                      )}
                      <div className="absolute top-3 left-3">
                        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-primary text-white shadow-lg">
                          {shirt.category}
                        </span>
                      </div>
                      {totalStock === 0 && (
                        <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                          <span className="bg-red-500 text-white px-4 py-2 rounded-full font-bold shadow-lg">
                            Немає в наявності
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="p-6">
                      <h3 className="text-xl font-bold text-primary mb-3">
                        {shirt.name}
                      </h3>
                      <p className="text-primary/60 text-sm mb-4 line-clamp-2">
                        {shirt.description}
                      </p>
                      <div className="flex items-center justify-between mb-4">
                        <span className="text-2xl font-bold text-primary">
                          {shirt.price}
                        </span>
                        <Link
                          href={`/tshirt/${shirt.id}` as any}
                          className="text-primary hover:text-primary/80 text-sm font-medium transition-colors"
                        >
                          Детальніше →
                        </Link>
                      </div>
                      {totalStock > 0 && (
                        <div className="space-y-4">
                          <div>
                            <p className="text-sm font-medium text-primary mb-2">
                              Розмір:
                            </p>
                            <div className="grid grid-cols-5 gap-2">
                              {sizes.map((size) => {
                                const quantity =
                                  shirt.inventory[
                                    size as keyof typeof shirt.inventory
                                  ] || 0;
                                const isAvailable = quantity > 0;
                                const isSelected =
                                  selectedSizes[shirt.id] === size;
                                return (
                                  <button
                                    key={size}
                                    onClick={() => {
                                      if (isAvailable) {
                                        setSelectedSizes((prev) => ({
                                          ...prev,
                                          [shirt.id]: size,
                                        }));
                                      }
                                    }}
                                    disabled={!isAvailable}
                                    className={`px-3 py-2 text-sm font-medium rounded-lg transition-all border ${
                                      isSelected
                                        ? "border-primary bg-primary text-white"
                                        : isAvailable
                                        ? "border-primary/30 text-primary bg-white hover:bg-primary hover:text-white hover:border-primary"
                                        : "border-primary/20 bg-primary/10 text-primary/40 cursor-not-allowed opacity-50"
                                    }`}
                                    title={
                                      isAvailable
                                        ? `${quantity} доступно`
                                        : "Немає в наявності"
                                    }
                                  >
                                    {size}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                          <button
                            onClick={() => handleAddToCart(shirt)}
                            disabled={isAddToCartDisabled}
                            className={`mt-4 px-6 py-3 rounded-full font-bold text-sm shadow-lg transition-all duration-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed w-full ${
                              totalStock === 0
                                ? "bg-primary/40 text-primary/60 cursor-not-allowed"
                                : isAddToCartDisabled
                                ? "bg-primary/30 text-primary/60"
                                : buttonState === "added"
                                ? "bg-green-600 text-white"
                                : "bg-primary text-white hover:bg-primary/90 hover:shadow-xl hover:scale-105"
                            }`}
                          >
                            {buttonState === "adding" ? (
                              <div className="flex items-center justify-center gap-2">
                                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                                Додаємо...
                              </div>
                            ) : buttonState === "added" ? (
                              "Додано!"
                            ) : totalStock === 0 ? (
                              "Немає в наявності"
                            ) : !selectedSize ? (
                              "Оберіть розмір"
                            ) : sizeStock === 0 ? (
                              "Немає в наявності"
                            ) : (
                              "Додати в кошик"
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </motion.section>
      </div>
      <ContactFooter />
    </div>
  );
}