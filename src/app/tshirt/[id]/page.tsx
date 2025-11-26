"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import { useParams } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/firebaseClient";
import { useCart } from "../../context/CartContext";
import ContactFooter from "../../components/ContactFooter";
import {
  trackAddToCart,
  trackViewItem,
} from "../../components/GoogleAnalytics";
console.log("🟡 Imported functions:", {
  trackAddToCart: typeof trackAddToCart,
  trackViewItem: typeof trackViewItem,
});
type Tshirt = {
  id: string;
  name: string;
  description: string;
  price: string;
  category: string;
  images: string[];
  inventory: {
    XS: number;
    S: number;
    M: number;
    L: number;
    XL: number;
  };
};
const sizes = ["XS", "S", "M", "L", "XL"];
export default function TshirtPage() {
  const params = useParams();
  const [resolvedParams, setResolvedParams] = useState<{ id: string } | null>(
    null
  );
  const [tshirt, setTshirt] = useState<Tshirt | null>(null);
  const [selectedImage, setSelectedImage] = useState(0);
  const [selectedSize, setSelectedSize] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [buttonState, setButtonState] = useState<"normal" | "adding" | "added">(
    "normal"
  );
  const [showSizeChart, setShowSizeChart] = useState(false);
  const { addItem } = useCart();
  const addingRef = useRef(false);
  useEffect(() => {
    if (params?.id) {
      setResolvedParams({
        id: Array.isArray(params.id) ? params.id[0] : params.id,
      });
    }
  }, [params]);
  useEffect(() => {
    if (!resolvedParams?.id) return;
    const fetchTshirt = async () => {
      try {
        const docRef = doc(db, "tshirts", resolvedParams.id);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          const data = docSnap.data();
          setTshirt({
            id: docSnap.id,
            name: data.name || "",
            description: data.description || "",
            price: data.price || "",
            category: data.category || "",
            images: data.images || [],
            inventory: data.inventory || {
              XS: 0,
              S: 0,
              M: 0,
              L: 0,
              XL: 0,
            },
          });
        } else {
          setError("Товар не знайдено в нашій ексклюзивній колекції");
        }
      } catch (err) {
        setError("Помилка завантаження преміум товару");
      } finally {
        setLoading(false);
      }
    };
    fetchTshirt();
  }, [resolvedParams]);
  const nextImage = useCallback(() => {
    if (tshirt && tshirt.images.length > 1) {
      setSelectedImage((prev) => (prev + 1) % tshirt.images.length);
    }
  }, [tshirt]);
  const prevImage = useCallback(() => {
    if (tshirt && tshirt.images.length > 1) {
      setSelectedImage(
        (prev) => (prev - 1 + tshirt.images.length) % tshirt.images.length
      );
    }
  }, [tshirt]);
  useEffect(() => {
    const handleKeyPress = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") {
        prevImage();
      } else if (e.key === "ArrowRight") {
        nextImage();
      }
    };
    window.addEventListener("keydown", handleKeyPress);
    return () => window.removeEventListener("keydown", handleKeyPress);
  }, [prevImage, nextImage]);
  useEffect(() => {
    console.log("🟡 useEffect triggered, tshirt:", tshirt);
    console.log("🟡 tshirt exists:", !!tshirt);
    if (tshirt) {
      console.log("🟢 Tracking view item for:", tshirt.name);
      trackViewItem(
        `${tshirt.id}`,
        tshirt.name,
        tshirt.category || "T-Shirt",
        parseFloat(tshirt.price.replace(/[^\d]/g, ""))
      );
    } else {
      console.log("🔴 tshirt is null/undefined, not tracking");
    }
  }, [tshirt]);
  const handleAddToCart = useCallback(async () => {
    if (addingRef.current || !tshirt || !selectedSize || !resolvedParams)
      return;
    try {
      addingRef.current = true;
      setButtonState("adding");
      setError(null);
      const inventory = tshirt.inventory || {};
      const availableQuantity =
        inventory[selectedSize as keyof typeof inventory] || 0;
      if (availableQuantity === 0) {
        setError(`Розмір ${selectedSize} закінчився!`);
        setButtonState("normal");
        addingRef.current = false;
        return;
      }
      setError(null);
      addItem({
        id: parseInt(resolvedParams.id.slice(-6), 36),
        name: tshirt.name,
        size: selectedSize,
        price: tshirt.price.replace(/[^\d]/g, "") + " ₴",
        quantity: 1,
        image: tshirt.images[0],
      });
      setButtonState("added");
      trackAddToCart(
        `${tshirt.id}-${selectedSize}`,
        tshirt.name,
        tshirt.category || "T-Shirt",
        parseFloat(tshirt.price.replace(/[^\d]/g, "")),
        1
      );
      setTimeout(() => {
        setButtonState("normal");
        addingRef.current = false;
      }, 1500);
    } catch (err) {
      setError("Не вдалося додати до кошика");
      setButtonState("normal");
      addingRef.current = false;
    }
  }, [tshirt, selectedSize, resolvedParams, addItem]);
  const formatPrice = (price: string) => {
    if (!price) return "";
    const numericPrice = price.replace(/[^\d\s]/g, "");
    return price.includes("₴") ? price : `${numericPrice.trim()} ₴`;
  };
  if (loading || !resolvedParams) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900 flex flex-col items-center justify-center py-12 px-4">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-white/20 border-t-white rounded-full animate-spin mx-auto mb-6"></div>
          <div className="bg-white/10 backdrop-blur-sm border border-white/20 rounded-2xl p-8">
            <p className="text-white text-xl font-medium">
              Завантажуємо преміум колекцію...
            </p>
            <p className="text-white/70 text-sm mt-2">
              Зачекайте, поки ми завантажимо обраний товар
            </p>
          </div>
        </div>
      </div>
    );
  }
  if (error || !tshirt) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900 flex flex-col items-center justify-center py-12 px-4">
        <div className="text-center max-w-md">
          <div className="w-32 h-32 bg-white/10 backdrop-blur-sm border border-white/20 rounded-full mx-auto mb-8 flex items-center justify-center">
            <svg
              className="w-16 h-16 text-white/60"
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
          <div className="bg-white/10 backdrop-blur-sm border border-white/20 rounded-3xl p-8">
            <h1 className="text-3xl font-bold text-white mb-4">
              Товар не знайдено
            </h1>
            <p className="text-white/80 mb-8 leading-relaxed">
              {error ||
                "Преміум товар, який ви шукаєте, не існує або був видалений з нашої ексклюзивної колекції."}
            </p>
            <Link
              href="/"
              className="inline-flex items-center px-8 py-4 bg-white text-blue-900 rounded-full hover:bg-white/90 transition-all duration-300 font-bold text-lg shadow-2xl hover:shadow-white/20 cursor-pointer"
            >
              <svg
                className="w-5 h-5 mr-3"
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
              Повернутися до колекції
            </Link>
          </div>
        </div>
      </div>
    );
  }
  const hasImages = tshirt.images && tshirt.images.length > 0;
  const currentImage = hasImages ? tshirt.images[selectedImage] : null;
  const inventory = tshirt.inventory || {};
  const availableQuantity = selectedSize
    ? inventory[selectedSize as keyof typeof inventory] || 0
    : 0;
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          className="bg-white/10 backdrop-blur-xl border border-white/20 rounded-3xl overflow-hidden shadow-2xl"
        >
          <div className="grid grid-cols-1 lg:grid-cols-2">
            <div className="p-8 lg:p-12">
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.6 }}
                className="relative aspect-square bg-white/5 backdrop-blur-sm border border-white/10 rounded-2xl overflow-hidden mb-6"
              >
                {currentImage ? (
                  <>
                    <Image
                      src={currentImage}
                      alt={tshirt.name}
                      width={600}
                      height={600}
                      className="w-full h-full object-cover"
                      priority={selectedImage === 0}
                      quality={95}
                      sizes="(max-width: 1024px) 100vw, 50vw"
                      onError={(e) => {
                        const target = e.target as HTMLImageElement;
                        target.src = "/logo.jpg";
                      }}
                    />
                    {}
                    {hasImages && tshirt.images.length > 1 && (
                      <>
                        {}
                        <button
                          onClick={prevImage}
                          className="absolute left-4 top-1/2 transform -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white p-3 rounded-full transition-all duration-300 hover:scale-110 focus:outline-none"
                          aria-label="Previous image"
                        >
                          <svg
                            className="w-4 h-4"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M15 19l-7-7 7-7"
                            />
                          </svg>
                        </button>
                        {}
                        <button
                          onClick={nextImage}
                          className="absolute right-4 top-1/2 transform -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white p-3 rounded-full transition-all duration-300 hover:scale-110 focus:outline-none"
                          aria-label="Next image"
                        >
                          <svg
                            className="w-4 h-4"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M9 5l7 7-7 7"
                            />
                          </svg>
                        </button>
                        {}
                        <div className="absolute bottom-4 right-4 bg-black/50 text-white px-3 py-1 rounded-full text-sm font-medium">
                          {selectedImage + 1} / {tshirt.images.length}
                        </div>
                      </>
                    )}
                  </>
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <div className="text-center">
                      <div className="w-24 h-24 bg-white/10 rounded-full mx-auto mb-4 flex items-center justify-center">
                        <svg
                          className="w-12 h-12 text-white/60"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={1.5}
                            d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 002 2v12a2 2 0 002 2z"
                          />
                        </svg>
                      </div>
                      <p className="text-white/60">
                        Завантаження преміум зображення...
                      </p>
                    </div>
                  </div>
                )}
              </motion.div>
              {}
              {hasImages && tshirt.images.length > 1 && (
                <div className="flex gap-4 overflow-x-auto pb-2">
                  {tshirt.images.map((image, index) => (
                    <motion.button
                      key={index}
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: index * 0.1 }}
                      onClick={() => setSelectedImage(index)}
                      className={`flex-shrink-0 w-20 h-20 rounded-xl overflow-hidden border-2 transition-all duration-300 ${
                        selectedImage === index
                          ? "border-white shadow-lg shadow-white/30"
                          : "border-white/30 hover:border-white/60"
                      }`}
                    >
                      <Image
                        src={image}
                        alt={`${tshirt.name} ${index + 1}`}
                        width={80}
                        height={80}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          const target = e.target as HTMLImageElement;
                          target.src = "/logo.jpg";
                        }}
                      />
                    </motion.button>
                  ))}
                </div>
              )}
            </div>
            <div className="p-8 lg:p-12 flex flex-col justify-center">
              <motion.div
                initial={{ opacity: 0, x: 50 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.8, delay: 0.2 }}
              >
                <div className="mb-6">
                  <span className="inline-block px-4 py-2 bg-white/20 backdrop-blur-sm border border-white/30 rounded-full text-white/90 text-sm font-medium mb-4">
                    {tshirt.category}
                  </span>
                  <h1 className="text-4xl lg:text-5xl font-bold text-white mb-4 leading-tight">
                    {tshirt.name}
                  </h1>
                  <p className="text-white/80 text-lg leading-relaxed mb-6">
                    {tshirt.description}
                  </p>
                  <div className="text-3xl font-bold text-white">
                    {formatPrice(tshirt.price)}
                  </div>
                </div>
                <div className="mb-8">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-xl font-semibold text-white">
                      Оберіть розмір
                    </h3>
                    <button
                      onClick={() => setShowSizeChart(true)}
                      className="flex items-center space-x-2 px-4 py-2 bg-white/20 hover:bg-white/30 backdrop-blur-sm border border-white/30 rounded-lg text-white text-sm font-medium transition-all duration-300"
                    >
                      <svg
                        className="w-4 h-4"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z"
                        />
                      </svg>
                      <span>Розмірна сітка</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-5 gap-3">
                    {sizes.map((size) => {
                      const sizeStock =
                        inventory[size as keyof typeof inventory] || 0;
                      const isOutOfStock = sizeStock === 0;
                      const isSelected = selectedSize === size;
                      return (
                        <motion.button
                          key={size}
                          whileHover={!isOutOfStock ? { scale: 1.05 } : {}}
                          whileTap={!isOutOfStock ? { scale: 0.95 } : {}}
                          onClick={() => !isOutOfStock && setSelectedSize(size)}
                          disabled={isOutOfStock}
                          className={`h-14 rounded-xl font-semibold transition-all duration-300 ${
                            isSelected
                              ? "bg-white text-blue-900 shadow-lg shadow-white/30"
                              : isOutOfStock
                              ? "bg-white/10 text-white/40 border border-white/20 cursor-not-allowed line-through"
                              : "bg-white/20 text-white border border-white/30 hover:bg-white/30"
                          }`}
                          title={
                            isOutOfStock
                              ? "Немає в наявності"
                              : `${sizeStock} доступно`
                          }
                        >
                          {size}
                        </motion.button>
                      );
                    })}
                  </div>
                </div>
                {}
                {showSizeChart && (
                  <div
                    className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4"
                    onClick={() => setShowSizeChart(false)}
                  >
                    <motion.div
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      className="relative bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between z-10">
                        <h3 className="text-2xl font-bold text-primary">
                          Розмірна сітка
                        </h3>
                        <button
                          onClick={() => setShowSizeChart(false)}
                          className="p-2 hover:bg-gray-100 rounded-full transition-colors"
                        >
                          <svg
                            className="w-6 h-6 text-gray-600"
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
                      <div className="overflow-y-auto max-h-[calc(90vh-80px)] p-6">
                        <Image
                          src="/size-chart.jpg"
                          alt="Розмірна сітка"
                          width={1242}
                          height={1684}
                          className="w-full h-auto"
                          quality={95}
                        />
                      </div>
                    </motion.div>
                  </div>
                )}
                {error && (
                  <div className="mb-6 p-4 bg-red-500/20 border border-red-500/50 rounded-xl text-red-200 text-sm backdrop-blur-sm">
                    {error}
                  </div>
                )}
                <div className="space-y-4">
                  <motion.button
                    whileHover={{ scale: selectedSize ? 1.02 : 1 }}
                    whileTap={{ scale: selectedSize ? 0.98 : 1 }}
                    onClick={handleAddToCart}
                    disabled={
                      !selectedSize ||
                      availableQuantity === 0 ||
                      buttonState === "adding"
                    }
                    className={`w-full py-4 px-8 rounded-xl font-bold text-lg transition-all duration-300 ${
                      buttonState === "added"
                        ? "bg-green-500 text-white"
                        : !selectedSize ||
                          availableQuantity === 0 ||
                          buttonState === "adding"
                        ? "bg-white/20 text-white/50 cursor-not-allowed"
                        : "bg-white text-blue-900 hover:bg-white/90 shadow-lg hover:shadow-white/20"
                    }`}
                  >
                    {buttonState === "adding" ? (
                      <div className="flex items-center justify-center">
                        <div className="w-5 h-5 border-2 border-blue-900/30 border-t-blue-900 rounded-full animate-spin mr-3"></div>
                        Додаємо до кошика...
                      </div>
                    ) : buttonState === "added" ? (
                      <div className="flex items-center justify-center">
                        <svg
                          className="w-5 h-5 mr-2"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M5 13l4 4L19 7"
                          />
                        </svg>
                        Додано до кошика!
                      </div>
                    ) : !selectedSize ? (
                      "Оберіть розмір"
                    ) : availableQuantity === 0 ? (
                      "Товар закінчився"
                    ) : (
                      "Додати до кошика"
                    )}
                  </motion.button>
                  <Link href="/catalog" className="block">
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      className="w-full py-4 px-8 bg-white/10 text-white border border-white/30 rounded-xl font-semibold hover:bg-white/20 transition-all duration-300"
                    >
                      Переглянути інші товари
                    </motion.button>
                  </Link>
                </div>
                <div className="mt-8 pt-8 border-t border-white/20">
                  <h4 className="text-lg font-semibold text-white mb-4">
                    Деталі товару
                  </h4>
                  <ul className="space-y-2 text-white/70">
                    <li className="flex items-center">
                      <svg
                        className="w-4 h-4 mr-3 text-green-400"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M5 13l4 4L19 7"
                        />
                      </svg>
                      100% бавовна преміум якості
                    </li>
                    <li className="flex items-center">
                      <svg
                        className="w-4 h-4 mr-3 text-green-400"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M5 13l4 4L19 7"
                        />
                      </svg>
                      Стійкий до прання друк
                    </li>
                    <li className="flex items-center">
                      <svg
                        className="w-4 h-4 mr-3 text-green-400"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M5 13l4 4L19 7"
                        />
                      </svg>
                      Ексклюзивний дизайн S4S
                    </li>
                    <li className="flex items-center">
                      <svg
                        className="w-4 h-4 mr-3 text-green-400"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M5 13l4 4L19 7"
                        />
                      </svg>
                      Підтримка студентської спільноти
                    </li>
                  </ul>
                </div>
              </motion.div>
            </div>
          </div>
        </motion.div>
      </div>
      <ContactFooter />
    </div>
  );
}