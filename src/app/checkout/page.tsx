"use client";
import { useCart } from "../context/CartContext";
import { useState, useEffect } from "react";
import countryData from "./countryData";
import { auth } from "@/firebaseClient";
import { onAuthStateChanged, User } from "firebase/auth";
import { useRouter } from "next/navigation";
import Image from "next/image";
import {
  trackBeginCheckout,
  trackPurchase,
} from "../components/GoogleAnalytics";
type CitySuggestion = {
  name: string;
  ref: string;
};
type Country = {
  code: string;
  name: string;
  dialCode: string;
  flag: string;
  phoneLength: number;
  phonePattern: RegExp;
  example: string;
};
type ContactMethod = "telegram" | "Whatsapp";
class SecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SecurityError";
  }
}
export default function CheckoutPage() {
  const { items, clearCart } = useCart();
  const [delivery, setDelivery] = useState("pickup");
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const ukraineCountry = countryData.find((c) => c.code === "UA") || {
    code: "UA",
    name: "Україна",
    dialCode: "+380",
    flag: "🇺🇦",
    phoneLength: 9,
    phonePattern: /^\d{9}$/,
    example: "501234567",
  };
  const [country, setCountry] = useState<Country>(ukraineCountry);
  const [customerName, setCustomerName] = useState("");
  const [customerSurname, setCustomerSurname] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [contactMethod, setContactMethod] = useState<ContactMethod>("telegram");
  const [city, setCity] = useState("");
  const [department, setDepartment] = useState("");
  const [citySuggestions, setCitySuggestions] = useState<CitySuggestion[]>([]);
  const [selectedCityRef, setSelectedCityRef] = useState<string | null>(null);
  const [departments, setDepartments] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState(false);
  const [orderTotal, setOrderTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [csrfToken, setCsrfToken] = useState<string>("");
  const router = useRouter();
  const NOVA_API_KEY = process.env.NOVA_POSHTA_API_KEY;
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      if (user && user.email && !customerEmail) {
        setCustomerEmail(user.email);
      }
    });
    return () => unsubscribe();
  }, [customerEmail]);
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
  useEffect(() => {
    if (items.length > 0) {
      const totalValue = items.reduce((sum, item) => {
        return sum + parseFloat(item.price.replace(/[^\d]/g, ""));
      }, 0);
      const trackingItems = items.map((item) => ({
        item_id: `${item.id}-${item.size}`,
        item_name: item.name,
        item_category: "T-Shirt",
        quantity: item.quantity,
        price: parseFloat(item.price.replace(/[^\d]/g, "")),
      }));
      trackBeginCheckout(totalValue, "UAH", trackingItems);
    }
  }, [items]);
  const isPhoneValid = country.phonePattern.test(phone);
  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail);
  const isFormValid = () => {
    const basicFieldsValid =
      customerName.trim() &&
      customerSurname.trim() &&
      customerEmail.trim() &&
      phone.trim() &&
      isEmailValid &&
      isPhoneValid &&
      csrfToken;
    if (delivery === "nova") {
      return basicFieldsValid && selectedCityRef && department.trim();
    }
    return basicFieldsValid;
  };
  const showError = (message: string) => {
    setError(message);
    setTimeout(() => setError(null), 8000);
  };
  const showSuccess = (message: string) => {
    setSuccess(message);
    setTimeout(() => setSuccess(null), 3000);
  };
  async function generateAPISignature(
    payload: string,
    timestamp: number
  ): Promise<string> {
    const encoder = new TextEncoder();
    const data = `${timestamp}:${payload}`;
    try {
      const key = await crypto.subtle.importKey(
        "raw",
        encoder.encode(
          process.env.NEXT_PUBLIC_API_SECRET ||
            "default-dev-secret-do-not-use-in-prod"
        ),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign"]
      );
      const signature = await crypto.subtle.sign(
        "HMAC",
        key,
        encoder.encode(data)
      );
      return Array.from(new Uint8Array(signature))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    } catch {
      throw new SecurityError("Не вдалося згенерувати підпис");
    }
  }
  async function secureAPICall(endpoint: string, data: any) {
    if (!csrfToken) {
      throw new SecurityError("Відсутній CSRF токен");
    }
    const payload = JSON.stringify(data);
    const timestamp = Date.now();
    let signature;
    try {
      signature = await generateAPISignature(payload, timestamp);
    } catch (error) {
      throw new SecurityError("Не вдалося підписати запит");
    }
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": csrfToken,
        "X-API-Signature": signature,
        "X-Timestamp": timestamp.toString(),
        "X-Requested-With": "XMLHttpRequest",
      },
      credentials: "include",
      body: payload,
    });
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      if (response.status === 403) {
        if (
          errorData.error?.includes("CSRF") ||
          errorData.error?.includes("signature")
        ) {
          throw new SecurityError(
            "Помилка перевірки безпеки. Будь ласка, оновіть сторінку та спробуйте знову."
          );
        }
        throw new SecurityError(
          "Доступ заборонено. Будь ласка, спробуйте знову."
        );
      }
      if (response.status === 429) {
        throw new Error(
          "Занадто багато запитів. Будь ласка, зачекайте та спробуйте знову."
        );
      }
      throw new Error(
        errorData.error || `Запит завершився з помилкою ${response.status}`
      );
    }
    return response.json();
  }
  async function fetchCities(query: string) {
    if (!query) return;
    try {
      const res = await fetch("https://api.novaposhta.ua/v2.0/json/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          apiKey: NOVA_API_KEY,
          modelName: "Address",
          calledMethod: "searchSettlements",
          methodProperties: {
            CityName: query,
            Limit: 5,
          },
        }),
      });
      const data = await res.json();
      const suggestions: CitySuggestion[] =
        data.data[0]?.Addresses?.map(
          (c: { Present: string; DeliveryCity: string }) => ({
            name: c.Present,
            ref: c.DeliveryCity,
          })
        ) || [];
      setCitySuggestions(suggestions);
    } catch (error) {
      console.error("Failed to fetch cities:", error);
      setCitySuggestions([]);
    }
  }
  async function fetchDepartments(cityRef: string) {
    try {
      const res = await fetch("https://api.novaposhta.ua/v2.0/json/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          apiKey: NOVA_API_KEY,
          modelName: "AddressGeneral",
          calledMethod: "getWarehouses",
          methodProperties: {
            CityRef: cityRef,
          },
        }),
      });
      const data = await res.json();
      setDepartments(
        data.data?.map((d: { Description: string }) => d.Description) || []
      );
    } catch (error) {
      console.error("Failed to fetch departments:", error);
      setDepartments([]);
    }
  }
  function handlePhoneChange(e: React.ChangeEvent<HTMLInputElement>) {
    let value = e.target.value.replace(/[^\d]/g, "");
    if (value.length > country.phoneLength)
      value = value.slice(0, country.phoneLength);
    setPhone(value);
  }
  const calculateTotal = () => {
    return items.reduce((total, item) => {
      const price = parseInt(item.price.replace(/[^\d]/g, ""));
      return total + price * item.quantity;
    }, 0);
  };
  const handlePlaceOrder = async () => {
    if (!customerName.trim()) {
      showError("Будь ласка, введіть ваше ім'я");
      return;
    }
    if (!customerSurname.trim()) {
      showError("Будь ласка, введіть ваше прізвище");
      return;
    }
    if (!customerEmail.trim()) {
      showError("Будь ласка, введіть електронну адресу");
      return;
    }
    if (!isEmailValid) {
      showError("Будь ласка, введіть дійсну електронну адресу");
      return;
    }
    if (!phone.trim()) {
      showError("Будь ласка, введіть номер телефону");
      return;
    }
    if (!isPhoneValid) {
      showError("Будь ласка, введіть дійсний номер телефону");
      return;
    }
    if (delivery === "nova" && !selectedCityRef) {
      showError("Будь ласка, оберіть місто для доставки Новою Поштою");
      return;
    }
    if (delivery === "nova" && !department.trim()) {
      showError("Будь ласка, введіть відділення Нової Пошти");
      return;
    }
    if (!csrfToken) {
      showError("Помилка безпеки. Будь ласка, оновіть сторінку");
      return;
    }
    if (isSubmitting) return;
    setIsSubmitting(true);
    setError(null);
    const total = calculateTotal();
    setOrderTotal(total);
    const formattedPhone = `${country.dialCode}${phone}`;
    try {
      const orderData = {
        items: items,
        customerName: customerName.trim(),
        customerSurname: customerSurname.trim(),
        customerEmail: customerEmail.trim(),
        phone: formattedPhone,
        contactMethod: contactMethod,
        deliveryMethod: delivery === "pickup" ? "Самовивіз" : "Нова Пошта",
        ...(delivery === "nova" && { city, department }),
        totalAmount: `${total} ₴`,
      };
      const result = await secureAPICall("/api/process-order", orderData);
      if (!result.success) {
        throw new Error(result.error || "Не вдалося обробити замовлення");
      }
      const notificationData = {
        customerName: customerName.trim(),
        customerSurname: customerSurname.trim(),
        customerEmail: customerEmail.trim(),
        phone: formattedPhone,
        contactMethod: contactMethod,
        delivery: delivery === "pickup" ? "Самовивіз" : "Нова Пошта",
        city: delivery === "nova" ? city : "",
        department: delivery === "nova" ? department : "",
        items: items,
        total: total,
      };
      const emailData = {
        ...notificationData,
        orderId: result.orderId || "N/A",
      };
      await Promise.allSettled([
        secureAPICall("/api/send-notification", notificationData).catch(
          (error) => {
            console.warn("Notification failed:", error);
          }
        ),
        secureAPICall("/api/send-customer-email", emailData).catch((error) => {
          console.warn("Customer email failed:", error);
        }),
      ]);
      setOrderSuccess(true);
      if (result.orderId) {
        const totalValue = items.reduce((sum, item) => {
          return sum + parseFloat(item.price.replace(/[^\d]/g, ""));
        }, 0);
        const trackingItems = items.map((item) => ({
          item_id: `${item.id}-${item.size}`,
          item_name: item.name,
          item_category: "T-Shirt",
          quantity: item.quantity,
          price: parseFloat(item.price.replace(/[^\d]/g, "")),
        }));
        trackPurchase(result.orderId, totalValue, "UAH", trackingItems);
      }
      clearCart();
    } catch (error: any) {
      console.error("Error placing order:", error);
      if (error instanceof SecurityError) {
        showError(error.message);
        setTimeout(() => {
          window.location.reload();
        }, 3000);
      } else if (
        error.message?.includes("out of stock") ||
        error.message?.includes("OUT_OF_STOCK")
      ) {
        showError(
          `Вибачте! Деякі товари з вашого кошика більше недоступні. Будь ласка, перевірте кошик та спробуйте знову.`
        );
      } else if (
        error.message?.includes("Rate limit") ||
        error.message?.includes("Too many")
      ) {
        showError(
          "Занадто багато запитів. Будь ласка, зачекайте хвилинку та спробуйте знову."
        );
      } else {
        showError(
          error.message ||
            "Не вдалося оформити замовлення. Будь ласка, спробуйте знову."
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };
  if (orderSuccess) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center py-12 px-2">
        <div className="w-full max-w-md bg-white rounded-3xl shadow-xl p-10 border border-gray-100 text-center animate-fade-in-down">
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <svg
              className="w-10 h-10 text-green-600"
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
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-4">
            Замовлення успішно оформлено!
          </h1>
          <p className="text-gray-600 mb-6">
            Дякуємо за замовлення! Ми зв&apos;яжемося з вами найближчим часом
            для підтвердження деталей та організації доставки. Також ви повинні
            незабаром отримати підтвердження на електронну пошту.
          </p>
          <div className="bg-gray-50 rounded-xl p-4 mb-6">
            <p className="text-sm text-gray-700">
              <strong>Клієнт:</strong> {customerName} {customerSurname}
              <br />
              <strong>Email:</strong> {customerEmail}
              <br />
              <strong>Загальна сума:</strong> {orderTotal} ₴<br />
              <strong>Телефон:</strong> {country.dialCode}
              {phone}
              <br />
              <strong>Зв&apos;язок через:</strong>{" "}
              {contactMethod.charAt(0).toUpperCase() + contactMethod.slice(1)}
              <br />
              <strong>Доставка:</strong>{" "}
              {delivery === "pickup" ? "Самовивіз" : "Нова Пошта"}
            </p>
          </div>
          <button
            onClick={() => router.push("/")}
            className="w-full bg-gray-900 text-white py-3 px-6 rounded-full font-semibold hover:bg-gray-800 transition-colors duration-200 cursor-pointer"
          >
            Повернутися до магазину
          </button>
        </div>
      </div>
    );
  }
  return (
    <div className="min-h-screen bg-white flex flex-col items-center py-12 px-2">
      <div className="w-full max-w-2xl bg-white rounded-3xl shadow-xl p-10 border border-gray-100 animate-fade-in-down">
        <h1 className="text-4xl font-extrabold text-gray-900 mb-8 text-center tracking-tight font-sans">
          Оформлення замовлення
        </h1>
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <svg
                  className="w-5 h-5 text-red-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
              </div>
              <div className="ml-3">
                <p className="text-sm text-red-800 whitespace-pre-line">
                  {error}
                </p>
              </div>
            </div>
          </div>
        )}
        {success && (
          <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-xl">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <svg
                  className="w-5 h-5 text-green-400"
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
              </div>
              <div className="ml-3">
                <p className="text-sm text-green-800">{success}</p>
              </div>
            </div>
          </div>
        )}
        <div className="mb-8 bg-gray-50 rounded-xl p-6 border border-gray-100">
          <h2 className="text-xl font-semibold mb-4 text-gray-800">
            Підсумок замовлення
          </h2>
          <ul className="mb-2 divide-y divide-gray-200">
            {items.map((item, idx) => (
              <li key={idx} className="py-3 flex justify-between items-center">
                <div className="flex items-center gap-3">
                  <Image
                    src={item.image}
                    alt={item.name}
                    width={48}
                    height={48}
                    className="w-12 h-12 rounded-lg object-cover"
                    quality={60}
                    sizes="48px"
                    onError={(e) => {
                      const target = e.target as HTMLImageElement;
                      target.src = "/logo.jpg";
                    }}
                  />
                  <div>
                    <span className="font-medium text-gray-700">
                      {item.name}
                    </span>
                    <div className="text-xs text-gray-400">
                      Розмір: {item.size}
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-gray-500 text-sm">
                    x{item.quantity}
                  </span>
                  <div className="font-semibold text-gray-900">
                    {item.price}
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <div className="border-t pt-3 mt-4">
            <div className="flex justify-between items-center text-lg font-bold text-gray-900">
              <span>Загалом:</span>
              <span>{calculateTotal()} ₴</span>
            </div>
          </div>
        </div>
        <div className="mb-6">
          <h2 className="text-xl font-semibold mb-4 text-gray-800">
            Інформація про клієнта
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block mb-2 font-medium text-gray-700">
                Ім&apos;я <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full border border-gray-300 px-3 py-3 rounded-lg text-gray-800 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-gray-200"
                placeholder="Введіть ваше ім'я"
                maxLength={100}
                required
              />
            </div>
            <div>
              <label className="block mb-2 font-medium text-gray-700">
                Прізвище <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={customerSurname}
                onChange={(e) => setCustomerSurname(e.target.value)}
                className="w-full border border-gray-300 px-3 py-3 rounded-lg text-gray-800 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-gray-200"
                placeholder="Введіть ваше прізвище"
                maxLength={100}
                required
              />
            </div>
          </div>
          <div className="mb-4">
            <label className="block mb-2 font-medium text-gray-700">
              Адреса електронної пошти <span className="text-red-500">*</span>
            </label>
            <input
              type="email"
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
              className="w-full border border-gray-300 px-3 py-3 rounded-lg text-gray-800 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-gray-200"
              placeholder="Введіть вашу електронну адресу"
              maxLength={254}
              required
            />
            {!isEmailValid && customerEmail.length > 0 && (
              <div className="text-red-500 text-sm mt-1 ml-1">
                Будь ласка, введіть дійсну адресу електронної пошти
              </div>
            )}
          </div>
        </div>
        <div className="mb-6">
          <label className="font-semibold mr-4 text-gray-800 block mb-3">
            Доставка:
          </label>
          <div className="flex gap-4">
            <label className="flex items-center bg-gray-50 px-4 py-3 rounded-lg border border-gray-200 cursor-pointer hover:bg-gray-100 transition-colors">
              <input
                type="radio"
                name="delivery"
                value="pickup"
                checked={delivery === "pickup"}
                onChange={() => setDelivery("pickup")}
                className="accent-gray-900 mr-3"
              />
              <span className="text-gray-800 font-medium">Самовивіз</span>
            </label>
            <label className="flex items-center bg-gray-50 px-4 py-3 rounded-lg border border-gray-200 cursor-pointer hover:bg-gray-100 transition-colors">
              <input
                type="radio"
                name="delivery"
                value="nova"
                checked={delivery === "nova"}
                onChange={() => setDelivery("nova")}
                className="accent-gray-900 mr-3"
              />
              <span className="text-gray-800 font-medium">Нова Пошта</span>
            </label>
          </div>
        </div>
        <div className="mb-6">
          <label className="block mb-3 font-semibold text-gray-800">
            Номер телефону <span className="text-red-500">*</span>
          </label>
          <div className="flex items-center gap-2">
            <select
              className="border border-gray-300 px-3 py-3 rounded-l bg-gray-100 font-mono text-gray-800 w-16 focus:outline-none focus:ring-2 focus:ring-gray-200"
              value={country.code}
              onChange={(e) => {
                const selected = countryData.find(
                  (c) => c.code === e.target.value
                );
                if (selected) setCountry(selected);
                setPhone("");
              }}
            >
              {countryData.map((c: Country) => (
                <option key={c.code} value={c.code}>
                  {c.flag} {c.name} ({c.dialCode})
                </option>
              ))}
            </select>
            <span className="px-3 py-3 bg-gray-100 border border-gray-300 border-l-0 select-none font-mono text-gray-800 rounded-none">
              {country.dialCode}
            </span>
            <input
              type="tel"
              value={phone}
              onChange={handlePhoneChange}
              className="border border-gray-300 border-l-0 px-3 py-3 rounded-r w-full font-mono text-gray-800 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-gray-200"
              placeholder={country.example}
              maxLength={country.phoneLength}
              inputMode="numeric"
              pattern={country.phonePattern.source}
              required
            />
          </div>
          {!isPhoneValid && phone.length > 0 && (
            <div className="text-red-500 text-sm mt-1 ml-1">
              Введіть дійсний номер телефону для {country.name}
            </div>
          )}
        </div>
        <div className="mb-6">
          <label className="block mb-3 font-semibold text-gray-800">
            Бажаний спосіб зв&apos;язку
          </label>
          <div className="grid grid-cols-2 gap-3">
            {(["telegram", "Whatsapp"] as ContactMethod[]).map((method) => (
              <label
                key={method}
                className={`flex items-center justify-center p-4 rounded-lg border-2 cursor-pointer transition-all duration-200 ${
                  contactMethod === method
                    ? "border-gray-900 bg-gray-50"
                    : "border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50"
                }`}
              >
                <input
                  type="radio"
                  name="contactMethod"
                  value={method}
                  checked={contactMethod === method}
                  onChange={() => setContactMethod(method)}
                  className="sr-only"
                />
                <span className="text-sm font-medium text-gray-700 capitalize">
                  {method === "telegram" ? "Telegram" : "WhatsApp"}
                </span>
              </label>
            ))}
          </div>
        </div>
        {delivery === "nova" && (
          <div className="mb-6 bg-gray-50 rounded-xl p-6 border border-gray-100">
            <h3 className="font-semibold text-gray-800 mb-4">
              Доставка Новою Поштою
            </h3>
            <div className="mb-4">
              <label className="block mb-2 font-medium text-gray-700">
                Місто <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={city}
                onChange={(e) => {
                  setCity(e.target.value);
                  setSelectedCityRef(null);
                  fetchCities(e.target.value);
                }}
                className="border border-gray-300 px-3 py-3 rounded w-full mb-2 text-gray-800 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-gray-200"
                placeholder="Введіть місто"
                maxLength={100}
                autoComplete="off"
                required
              />
              {citySuggestions.length > 0 && (
                <ul className="bg-white border border-gray-300 rounded shadow mb-2 max-h-40 overflow-y-auto z-10">
                  {citySuggestions.map((c, idx) => (
                    <li
                      key={idx}
                      className="px-3 py-2 cursor-pointer hover:bg-gray-100 text-gray-800 border-b border-gray-100 last:border-b-0"
                      onClick={() => {
                        setCity(c.name);
                        setSelectedCityRef(c.ref);
                        setCitySuggestions([]);
                        fetchDepartments(c.ref);
                      }}
                    >
                      {c.name}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {selectedCityRef && (
              <div>
                <label className="block mb-2 font-medium text-gray-700">
                  Відділення <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="border border-gray-300 px-3 py-3 rounded w-full text-gray-800 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-gray-200"
                  placeholder="Введіть/оберіть відділення"
                  maxLength={200}
                  list="departments"
                  required
                />
                <datalist id="departments">
                  {departments.map((d, idx) => (
                    <option key={idx} value={d} />
                  ))}
                </datalist>
              </div>
            )}
          </div>
        )}
        <button
          className={`mt-8 w-full px-6 py-4 rounded-full font-bold shadow-lg transition-all duration-200 text-lg ${
            isFormValid() && !isSubmitting
              ? "bg-gray-900 text-white hover:bg-gray-800 cursor-pointer"
              : "bg-gray-400 text-gray-600 cursor-not-allowed"
          }`}
          onClick={handlePlaceOrder}
          disabled={!isFormValid() || isSubmitting}
        >
          {isSubmitting ? (
            <div className="flex items-center justify-center gap-2">
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
              Оформлення замовлення...
            </div>
          ) : (
            "Оформити замовлення"
          )}
        </button>
        <p className="text-sm text-gray-500 text-center mt-4">
          * - обов'язкові поля для заповнення
        </p>
      </div>
    </div>
  );
}