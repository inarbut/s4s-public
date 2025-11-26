"use client";
import CachedImage from "../components/CachedImage";
import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { motion } from "framer-motion";
import Link from "next/link";
import { auth, db } from "@/firebaseClient";
import { onAuthStateChanged } from "firebase/auth";
import {
  collection,
  getDocs,
  query,
  orderBy,
  limit,
  startAfter,
  DocumentSnapshot,
} from "firebase/firestore";
import { useHasMounted } from "@/hooks/useHasMounted";
import { useCart } from "../context/CartContext";
import ContactFooter from "../components/ContactFooter";
import { preloadCriticalImages } from "../../utils/imageCache";
import { trackAddToCart, trackViewItem } from "../components/GoogleAnalytics";
import StockNotificationButton from "../components/StockNotificationButton";
import { getSizeStockStatus } from "../../utils/stockNotifications";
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
const CATEGORIES = ["EBD", "BE", "SEBA", "PS", "AI", "LAW", "AM", "CS"];
const sizes = ["XS", "S", "M", "L", "XL"];
const ITEMS_PER_PAGE = 16;
export default function CatalogPage() {
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [tshirts, setTshirts] = useState<Tshirt[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [lastDoc, setLastDoc] = useState<DocumentSnapshot | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const hasMounted = useHasMounted();
  const { addItem } = useCart();
  const [selectedSizes, setSelectedSizes] = useState<{ [id: string]: string }>(
    {}
  );
  const [buttonStates, setButtonStates] = useState<{
    [id: string]: "normal" | "adding" | "added";
  }>({});
  const [csrfToken, setCsrfToken] = useState<string>("");
  const addingRef = useRef(false);
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, () => {});
    return () => unsub();
  }, []);
  const loadTshirts = useCallback(
    async (reset = false) => {
      try {
        if (reset) {
          setLoading(true);
          const cached = localStorage.getItem("catalogCache");
          const cacheTime = localStorage.getItem("catalogCacheTime");
          if (cached && cacheTime) {
            const age = Date.now() - parseInt(cacheTime);
            if (age < 600000) {
              const parsedCache = JSON.parse(cached);
              const filtered =
                selectedCategory === "ALL"
                  ? parsedCache
                  : parsedCache.filter(
                      (t: Tshirt) => t.category === selectedCategory
                    );
              setTshirts(filtered);
              setLoading(false);
              return;
            }
          }
        }
        const q = query(
          collection(db, "tshirts"),
          orderBy("createdAt", "desc"),
          limit(50)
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
            inventory: data.inventory || { XS: 0, S: 0, M: 0, L: 0, XL: 0 },
            createdAt: data.createdAt,
          });
        });
        localStorage.setItem("catalogCache", JSON.stringify(tshirtList));
        localStorage.setItem("catalogCacheTime", Date.now().toString());
        const filtered =
          selectedCategory === "ALL"
            ? tshirtList
            : tshirtList.filter((t) => t.category === selectedCategory);
        setTshirts(filtered);
        setLoading(false);
      } catch (error) {
        console.error("Error loading t-shirts:", error);
        setLoading(false);
      }
    },
    [selectedCategory]
  );
  useEffect(() => {
    loadTshirts(true);
  }, [selectedCategory, loadTshirts]);
  const filteredTshirts = useMemo(() => {
    return selectedCategory === "ALL"
      ? tshirts
      : tshirts.filter((tshirt) => tshirt.category === selectedCategory);
  }, [tshirts, selectedCategory]);
  const categoriesWithCounts = useMemo(() => {
    return CATEGORIES.map((category) => ({
      id: category,
      name: category,
      count: tshirts.filter((t) => t.category === category).length,
    })).filter((cat) => cat.count > 0);
  }, [tshirts]);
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
        if (!shirt.images || shirt.images.length === 0) {
          setError("Цей товар поки недоступний.");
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
        trackAddToCart(
          `${shirt.id}-${selectedSize}`,
          shirt.name,
          shirt.category || "T-Shirt",
          parseFloat(shirt.price.replace(/[^\d]/g, "")),
          1
        );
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
  useEffect(() => {
    async function fetchCSRFToken() {
      try {
        const response = await fetch("/api/csrf-token", {
          method: "GET",
          credentials: "include",
        });
        if (response.ok) {
          const data = await response.json();
          setCsrfToken(data.token);
        }
      } catch (error) {
        console.error("Failed to fetch CSRF token:", error);
      }
    }
    fetchCSRFToken();
  }, []);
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
    <div className="min-h-screen bg-white">
      <div className="w-full bg-gradient-to-br from-primary via-primary-dark to-secondary py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <motion.h1
            initial={{ opacity: 0, y: -30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="text-5xl sm:text-6xl font-extrabold text-white mb-6"
          >
            Каталог S4S
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.2 }}
            className="text-xl text-white/80 max-w-3xl mx-auto"
          >
            Весь асортимент стильного мерчу для студентів КШЕ. Знайдіть дизайн,
            який відображає вашу особистість та факультет.
          </motion.p>
        </div>
      </div>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8 p-4 bg-red-50 border border-red-200 rounded-xl text-red-800"
          >
            {error}
          </motion.div>
        )}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="mb-12"
        >
          <div className="flex flex-wrap justify-center gap-4">
            <button
              onClick={() => setSelectedCategory("ALL")}
              className={`px-6 py-3 rounded-full font-semibold transition-all duration-300 ${
                selectedCategory === "ALL"
                  ? "bg-primary text-white shadow-lg"
                  : "bg-white text-primary border-2 border-primary hover:bg-primary hover:text-white"
              }`}
            >
              Всі категорії
            </button>
            {CATEGORIES.map((category) => (
              <button
                key={category}
                onClick={() => setSelectedCategory(category)}
                className={`px-6 py-3 rounded-full font-semibold transition-all duration-300 ${
                  selectedCategory === category
                    ? "bg-primary text-white shadow-lg"
                    : "bg-white text-primary border-2 border-primary hover:bg-primary hover:text-white"
                }`}
              >
                {category}
              </button>
            ))}
          </div>
        </motion.div>
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-8">
            {Array.from({ length: 12 }).map((_, idx) => (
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
        ) : (
          <>
            {filteredTshirts.length === 0 ? (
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
                  {selectedCategory === "ALL"
                    ? "Товари відсутні"
                    : `Немає товарів ${selectedCategory}`}
                </h3>
                <p className="text-gray-500 mb-6">
                  {selectedCategory === "ALL"
                    ? "Незабаром з'являться нові товари!"
                    : `Спробуйте переглянути інші категорії або перевірте пізніше дизайни ${selectedCategory}.`}
                </p>
                {selectedCategory !== "ALL" && (
                  <button
                    onClick={() => setSelectedCategory("ALL")}
                    className="px-6 py-3 bg-primary text-white rounded-full hover:bg-primary-dark transition-colors duration-200 font-semibold cursor-pointer"
                  >
                    Переглянути всі категорії
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-8">
                  {filteredTshirts.map((shirt, idx) => {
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
                      sizeStock === 0 ||
                      buttonState === "adding";
                    return (
                      <motion.div
                        key={shirt.id}
                        className="bg-white rounded-3xl shadow-lg p-6 flex flex-col items-center gap-3 border border-gray-100 hover:scale-[1.02] hover:shadow-xl transition-all duration-300 cursor-pointer"
                        initial={{ opacity: 0, y: 40 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.5, delay: (idx % 16) * 0.05 }}
                      >
                        <Link
                          href={`/tshirt/${shirt.id}`}
                          className="w-full flex flex-col items-center gap-3 group"
                        >
                          <div className="relative w-full">
                            {shirt.images && shirt.images.length > 0 ? (
                              <CachedImage
                                src={shirt.images[shirt.previewImageIndex || 0]}
                                alt={shirt.name}
                                width={300}
                                height={192}
                                className="w-full h-48 object-cover rounded-xl shadow-md border border-gray-200 bg-gray-50 group-hover:opacity-90 transition-opacity"
                                quality={75}
                                sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 25vw"
                                priority={idx < 8}
                              />
                            ) : (
                              <div className="w-full h-48 bg-gray-100 rounded-xl flex items-center justify-center border border-gray-200">
                                <svg
                                  className="w-12 h-12 text-gray-400"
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
                            <div className="absolute top-2 left-2 bg-primary text-white px-2 py-1 rounded-full text-xs font-semibold shadow-sm">
                              {shirt.category}
                            </div>
                            {totalStock === 0 && (
                              <div className="absolute inset-0 bg-black/50 rounded-xl flex items-center justify-center">
                                <span className="bg-red-500 text-white px-3 py-1 rounded-full text-sm font-bold shadow-lg">
                                  Немає в наявності
                                </span>
                              </div>
                            )}
                          </div>
                          <div className="text-center w-full">
                            <h3 className="font-bold text-gray-900 text-lg mb-1 group-hover:text-primary transition-colors">
                              {shirt.name}
                            </h3>
                            <p className="text-gray-600 text-sm mb-2 line-clamp-2">
                              {shirt.description}
                            </p>
                            <div className="text-xl font-bold text-primary">
                              {shirt.price}
                            </div>
                          </div>
                        </Link>
                        {}
                        {}
                        <div className="w-full">
                          {}
                          {totalStock > 0 && (
                            <div className="mb-3">
                              <div className="grid grid-cols-5 gap-1">
                                {sizes.map((size) => {
                                  const quantity =
                                    shirt.inventory[
                                      size as keyof typeof shirt.inventory
                                    ] || 0;
                                  const isAvailable = quantity > 0;
                                  const isSelected = selectedSize === size;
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
                                      className={`p-2 text-sm font-medium rounded border transition-all ${
                                        isSelected
                                          ? "bg-primary text-white border-primary"
                                          : isAvailable
                                          ? "bg-gray-50 text-gray-700 border-gray-300 hover:bg-primary hover:text-white"
                                          : "bg-gray-200 text-gray-400 border-gray-200 cursor-not-allowed opacity-50"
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
                          )}
                          {}
                          {totalStock === 0 ? (
                            <div className="mt-3">
                              <StockNotificationButton
                                tshirtId={shirt.id}
                                tshirtName={shirt.name}
                                inventory={shirt.inventory}
                                csrfToken={csrfToken}
                              />
                            </div>
                          ) : (
                            <button
                              data-shirt-id={shirt.id}
                              className={`mt-3 px-4 py-2 rounded-full font-bold text-sm shadow transition-colors duration-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed w-full ${
                                isAddToCartDisabled
                                  ? "bg-gray-300 text-gray-500"
                                  : buttonState === "added"
                                  ? "bg-green-600 text-white"
                                  : "bg-primary text-white hover:bg-primary-dark"
                              }`}
                              onClick={() => handleAddToCart(shirt)}
                              disabled={isAddToCartDisabled}
                            >
                              {buttonState === "adding" ? (
                                <div className="flex items-center justify-center gap-2">
                                  <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                                  Додаємо...
                                </div>
                              ) : buttonState === "added" ? (
                                "Додано!"
                              ) : !selectedSize ? (
                                "Оберіть розмір"
                              ) : sizeStock === 0 ? (
                                "Немає в наявності"
                              ) : (
                                "Додати в кошик"
                              )}
                            </button>
                          )}
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
                {hasMore && (
                  <div className="flex justify-center mt-12">
                    <button
                      onClick={() => loadTshirts(false)}
                      disabled={loadingMore}
                      className="px-8 py-3 bg-primary text-white rounded-full hover:bg-primary-dark transition-colors duration-200 font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {loadingMore ? (
                        <div className="flex items-center gap-2">
                          <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                          Завантажуємо...
                        </div>
                      ) : (
                        "Завантажити ще"
                      )}
                    </button>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </div>
      <ContactFooter />
    </div>
  );
}