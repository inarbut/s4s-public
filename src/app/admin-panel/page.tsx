"use client";
import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
interface TshirtData {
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
  createdAt?: any;
}
interface OrderData {
  id: string;
  customerName: string;
  customerSurname: string;
  customerEmail: string;
  phone: string;
  contactMethod: string;
  deliveryMethod: string;
  city?: string;
  department?: string;
  items: any[];
  totalAmount: string;
  status: string;
  createdAt?: any;
  clientIP?: string;
}
interface FeedbackData {
  id: string;
  name: string;
  email: string;
  message: string;
  status: string;
  createdAt: any;
  clientIP?: string;
  userAgent?: string;
}
class SecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SecurityError";
  }
}
const CATEGORIES = ["EBD", "BE", "SEBA", "PS", "AI", "LAW", "AM", "CS"];
const SIZES = ["XS", "S", "M", "L", "XL"];
export default function AdminPanel() {
  const router = useRouter();
  const [authStep, setAuthStep] = useState<"secret" | "email" | "dashboard">(
    "secret"
  );
  const [adminUsername, setAdminUsername] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [currentUser, setCurrentUser] = useState("");
  const [emailCode, setEmailCode] = useState("");
  const [sessionToken, setSessionToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [resendTimer, setResendTimer] = useState(0);
  const [csrfToken, setCsrfToken] = useState<string>("");
  const [activeTab, setActiveTab] = useState<
    "dashboard" | "tshirts" | "orders" | "feedback" | "settings"
  >("dashboard");
  const [tshirts, setTshirts] = useState<TshirtData[]>([]);
  const [orders, setOrders] = useState<OrderData[]>([]);
  const [feedback, setFeedback] = useState<FeedbackData[]>([]);
  const [stats, setStats] = useState({
    totalTshirts: 0,
    totalOrders: 0,
    pendingOrders: 0,
    totalRevenue: 0,
  });
  const [showAddForm, setShowAddForm] = useState(false);
  const [showEditForm, setShowEditForm] = useState(false);
  const [editingTshirt, setEditingTshirt] = useState<TshirtData | null>(null);
  const [formData, setFormData] = useState<{
    name: string;
    description: string;
    price: string;
    category: string;
    inventory: {
      XS: number;
      S: number;
      M: number;
      L: number;
      XL: number;
    };
    images: File[] | string[];
    previewImageIndex: number;
  }>({
    name: "",
    description: "",
    price: "",
    category: "EBD",
    inventory: {
      XS: 0,
      S: 0,
      M: 0,
      L: 0,
      XL: 0,
    },
    images: [],
    previewImageIndex: 0,
  });
  const [expandedOrders, setExpandedOrders] = useState<Set<string>>(new Set());
  const [orderFilters, setOrderFilters] = useState({
    status: "all",
    delivery: "all",
    contact: "all",
  });
  useEffect(() => {
    const token = sessionStorage.getItem("adminToken");
    const user = sessionStorage.getItem("adminUser");
    if (token && user) {
      setSessionToken(token);
      setCurrentUser(user);
      setAuthStep("dashboard");
      loadData();
    }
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
    if (resendTimer > 0) {
      const timer = setTimeout(() => setResendTimer(resendTimer - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendTimer]);
  useEffect(() => {
    if (success) {
      const timer = setTimeout(() => {
        setSuccess("");
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [success]);
  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => {
        setError("");
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [error]);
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
      throw new SecurityError("Failed to generate API signature");
    }
  }
  async function secureAPICall(endpoint: string, data: any) {
    if (!csrfToken) {
      throw new SecurityError("Missing CSRF token");
    }
    const payload = JSON.stringify(data);
    const timestamp = Date.now();
    let signature;
    try {
      signature = await generateAPISignature(payload, timestamp);
    } catch (error) {
      throw new SecurityError("Failed to sign request");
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
            "Security verification failed. Please refresh the page and try again."
          );
        }
        throw new SecurityError("Access denied. Please try again.");
      }
      throw new Error(
        errorData.error || `HTTP error! status: ${response.status}`
      );
    }
    return response.json();
  }
  const getFilteredOrders = () => {
    return orders.filter((order) => {
      if (
        orderFilters.status !== "all" &&
        order.status !== orderFilters.status
      ) {
        return false;
      }
      if (orderFilters.delivery !== "all") {
        const deliveryMatch =
          orderFilters.delivery === "pickup"
            ? order.deliveryMethod?.includes("Самовивіз")
            : order.deliveryMethod?.includes("Нова Пошта");
        if (!deliveryMatch) return false;
      }
      if (
        orderFilters.contact !== "all" &&
        order.contactMethod !== orderFilters.contact
      ) {
        return false;
      }
      return true;
    });
  };
  const parseDate = (dateValue: any): string => {
    if (!dateValue) return "Unknown";
    console.log("Parsing date:", dateValue, "Type:", typeof dateValue);
    try {
      if (dateValue && typeof dateValue === "object" && dateValue.seconds) {
        return new Date(dateValue.seconds * 1000).toLocaleDateString();
      }
      if (dateValue && typeof dateValue === "object" && dateValue._seconds) {
        return new Date(dateValue._seconds * 1000).toLocaleDateString();
      }
      if (dateValue && typeof dateValue.toDate === "function") {
        return dateValue.toDate().toLocaleDateString();
      }
      if (
        dateValue &&
        typeof dateValue === "object" &&
        dateValue.timestampValue
      ) {
        return new Date(dateValue.timestampValue).toLocaleDateString();
      }
      if (typeof dateValue === "string") {
        const parsed = new Date(dateValue);
        if (!isNaN(parsed.getTime())) {
          return parsed.toLocaleDateString();
        }
      }
      if (typeof dateValue === "number") {
        return new Date(dateValue).toLocaleDateString();
      }
      const parsed = new Date(dateValue);
      if (!isNaN(parsed.getTime())) {
        return parsed.toLocaleDateString();
      }
      return "Invalid Date";
    } catch (e) {
      console.error("Date parsing error:", e, "for value:", dateValue);
      return "Parse Error";
    }
  };
  const parseTime = (dateValue: any): string => {
    if (!dateValue) return "";
    try {
      if (dateValue && typeof dateValue === "object" && dateValue.seconds) {
        return new Date(dateValue.seconds * 1000).toLocaleTimeString();
      }
      if (dateValue && typeof dateValue === "object" && dateValue._seconds) {
        return new Date(dateValue._seconds * 1000).toLocaleTimeString();
      }
      if (dateValue && typeof dateValue.toDate === "function") {
        return dateValue.toDate().toLocaleTimeString();
      }
      if (
        dateValue &&
        typeof dateValue === "object" &&
        dateValue.timestampValue
      ) {
        return new Date(dateValue.timestampValue).toLocaleTimeString();
      }
      if (typeof dateValue === "string") {
        const parsed = new Date(dateValue);
        if (!isNaN(parsed.getTime())) {
          return parsed.toLocaleTimeString();
        }
      }
      if (typeof dateValue === "number") {
        return new Date(dateValue).toLocaleTimeString();
      }
      const parsed = new Date(dateValue);
      if (!isNaN(parsed.getTime())) {
        return parsed.toLocaleTimeString();
      }
      return "";
    } catch (e) {
      console.error("Time parsing error:", e, "for value:", dateValue);
      return "";
    }
  };
  const loadData = useCallback(async () => {
    console.log("loadData called, sessionToken:", sessionToken);
    try {
      let tshirtData: TshirtData[] = [];
      console.log("Fetching tshirts...");
      const tshirtRes = await fetch("/api/admin/tshirts", {
        method: "GET",
        credentials: "include",
      });
      console.log("Tshirt response status:", tshirtRes.status);
      if (tshirtRes.ok) {
        const tshirtResponse = await tshirtRes.json();
        console.log("Tshirt response:", tshirtResponse);
        tshirtData = tshirtResponse.success ? tshirtResponse.tshirts : [];
        setTshirts(Array.isArray(tshirtData) ? tshirtData : []);
        console.log("Loaded tshirts:", tshirtData.length);
      } else {
        const errorText = await tshirtRes.text();
        console.error("Failed to load t-shirts:", tshirtRes.status, errorText);
        setTshirts([]);
        if (tshirtRes.status === 401) {
          console.log("Unauthorized - clearing session");
          sessionStorage.removeItem("adminToken");
          sessionStorage.removeItem("adminUser");
          setSessionToken("");
          setAuthStep("secret");
          return;
        }
      }
      console.log("Fetching orders...");
      const orderRes = await fetch("/api/admin/orders", {
        method: "GET",
        credentials: "include",
      });
      console.log("Order response status:", orderRes.status);
      if (orderRes.ok) {
        const orderResponse = await orderRes.json();
        console.log("Order response:", orderResponse);
        const ordersArray =
          orderResponse.success && orderResponse.orders
            ? orderResponse.orders
            : [];
        setOrders(ordersArray);
        console.log("Loaded orders:", ordersArray.length);
        const totalRevenue = ordersArray.reduce(
          (sum: number, order: OrderData) => {
            const amount =
              parseInt(order.totalAmount.replace(/[^\d]/g, "")) || 0;
            return sum + amount;
          },
          0
        );
        setStats({
          totalTshirts: tshirtData.length,
          totalOrders: ordersArray.length,
          pendingOrders: ordersArray.filter(
            (o: OrderData) => o.status === "pending"
          ).length,
          totalRevenue,
        });
      } else {
        const errorText = await orderRes.text();
        console.error("Failed to load orders:", orderRes.status, errorText);
        setOrders([]);
        if (orderRes.status === 401) {
          console.log("Unauthorized - clearing session");
          sessionStorage.removeItem("adminToken");
          sessionStorage.removeItem("adminUser");
          setSessionToken("");
          setAuthStep("secret");
          return;
        }
        setStats((prev) => ({
          ...prev,
          totalTshirts: tshirtData.length,
          totalOrders: 0,
          pendingOrders: 0,
          totalRevenue: 0,
        }));
      }
      console.log("Fetching feedback...");
      try {
        const feedbackRes = await fetch("/api/admin/feedback", {
          method: "GET",
          credentials: "include",
        });
        console.log("Feedback response status:", feedbackRes.status);
        if (feedbackRes.ok) {
          const feedbackResponse = await feedbackRes.json();
          console.log("Feedback response:", feedbackResponse);
          const feedbackArray =
            feedbackResponse.success && feedbackResponse.feedback
              ? feedbackResponse.feedback
              : [];
          setFeedback(feedbackArray);
          console.log("Loaded feedback:", feedbackArray.length);
        } else {
          const errorText = await feedbackRes.text();
          console.error(
            "Failed to load feedback:",
            feedbackRes.status,
            errorText
          );
          setFeedback([]);
          if (feedbackRes.status === 401) {
            console.log("Unauthorized - clearing session");
            sessionStorage.removeItem("adminToken");
            sessionStorage.removeItem("adminUser");
            setSessionToken("");
            setAuthStep("secret");
            return;
          }
        }
      } catch (error) {
        console.error("Feedback loading error:", error);
        setFeedback([]);
      }
    } catch (error) {
      console.error("Failed to load data:", error);
      setTshirts([]);
      setOrders([]);
      setFeedback([]);
    }
  }, [sessionToken]);
  const handleCredentialsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const data = await secureAPICall("/api/admin/verify-credentials", {
        username: adminUsername,
        password: adminPassword,
      });
      setCurrentUser(adminUsername);
      setSuccess("Verification code sent to your email");
      setAuthStep("email");
      setResendTimer(60);
    } catch (error: any) {
      if (error instanceof SecurityError) {
        setError(error.message);
        setTimeout(() => {
          window.location.reload();
        }, 3000);
      } else {
        setError(error.message || "Authentication failed");
      }
    } finally {
      setLoading(false);
    }
  };
  const handleEmailVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/verify-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: emailCode, username: currentUser }),
      });
      const data = await response.json();
      if (response.ok) {
        sessionStorage.setItem("adminToken", "authenticated");
        sessionStorage.setItem("adminUser", data.username);
        setSessionToken("authenticated");
        setSuccess("Login successful");
        setTimeout(() => {
          setAuthStep("dashboard");
          loadData();
        }, 1500);
      } else {
        setError(data.error || "Invalid code");
      }
    } catch (error) {
      setError("Failed to verify code");
    } finally {
      setLoading(false);
    }
  };
  const logout = async () => {
    try {
      await fetch("/api/admin/logout", {
        method: "POST",
        credentials: "include",
      });
    } catch (error) {
      console.error("Logout API call failed:", error);
    }
    sessionStorage.removeItem("adminToken");
    sessionStorage.removeItem("adminUser");
    setSessionToken("");
    setAuthStep("secret");
    setAdminUsername("");
    setAdminPassword("");
    setCurrentUser("");
    setEmailCode("");
    router.push("/");
  };
  const toggleOrderDetails = (orderId: string) => {
    const newExpanded = new Set(expandedOrders);
    if (newExpanded.has(orderId)) {
      newExpanded.delete(orderId);
    } else {
      newExpanded.add(orderId);
    }
    setExpandedOrders(newExpanded);
  };
  const updateOrderStatus = async (orderId: string, newStatus: string) => {
    try {
      const response = await fetch(`/api/admin/orders/${orderId}/status`, {
        method: "PATCH",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status: newStatus }),
      });
      if (response.ok) {
        setOrders(
          orders.map((order) =>
            order.id === orderId ? { ...order, status: newStatus } : order
          )
        );
        setSuccess("Order status updated successfully");
      } else {
        setError("Failed to update order status");
      }
    } catch (error) {
      setError("Failed to update order status");
    }
  };
  const deleteOrder = async (orderId: string) => {
    if (
      !confirm(
        "Are you sure you want to delete this order? This action cannot be undone."
      )
    ) {
      return;
    }
    try {
      const response = await fetch(`/api/admin/orders/${orderId}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (response.ok) {
        setOrders(orders.filter((order) => order.id !== orderId));
        setSuccess("Order deleted successfully");
      } else {
        setError("Failed to delete order");
      }
    } catch (error) {
      setError("Failed to delete order");
    }
  };
  const saveAddedTshirt = async () => {
    if (
      !formData.name ||
      !formData.price ||
      !formData.description ||
      formData.images.length === 0
    ) {
      setError("Please fill in all fields and upload at least one image");
      return;
    }
    try {
      setLoading(true);
      setError("");
      const uploadedImageUrls: string[] = [];
      for (const imageFile of formData.images) {
        if (typeof imageFile === "string") {
          uploadedImageUrls.push(imageFile);
          continue;
        }
        const reader = new FileReader();
        const base64 = await new Promise<string>((resolve) => {
          reader.onloadend = () => {
            const result = reader.result as string;
            const base64String = result.split(",")[1];
            resolve(base64String);
          };
          reader.readAsDataURL(imageFile);
        });
        const imgbbFormData = new FormData();
        imgbbFormData.append("image", base64);
        const uploadResponse = await fetch(
          `https://api.imgbb.com/1/upload?key=${process.env.NEXT_PUBLIC_IMGBB_API_KEY}`,
          {
            method: "POST",
            body: imgbbFormData,
          }
        );
        const uploadResult = await uploadResponse.json();
        if (!uploadResult.success) {
          const errorMessage =
            uploadResult.error?.message || "Failed to upload image to ImgBB";
          throw new Error(errorMessage);
        }
        uploadedImageUrls.push(uploadResult.data.url);
      }
      const tshirtData = {
        name: formData.name.trim(),
        description: formData.description.trim(),
        price: formData.price.trim(),
        category: formData.category,
        inventory: formData.inventory,
        images: uploadedImageUrls,
        previewImageIndex: 0,
      };
      const response = await fetch("/api/admin/tshirts", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(tshirtData),
      });
      if (response.ok) {
        const responseData = await response.json();
        console.log("Create response:", responseData);
        const newTshirt = {
          id: responseData.id,
          ...tshirtData,
          createdAt: new Date(),
        };
        setTshirts([newTshirt, ...tshirts]);
        setShowAddForm(false);
        setFormData({
          name: "",
          description: "",
          price: "",
          category: "EBD",
          inventory: { XS: 0, S: 0, M: 0, L: 0, XL: 0 },
          images: [],
          previewImageIndex: 0,
        });
        setSuccess("T-shirt created successfully!");
        localStorage.removeItem("catalogCache");
        localStorage.removeItem("catalogCacheTime");
        localStorage.removeItem("homeCache");
        localStorage.removeItem("homeCacheTime");
        loadData();
      } else {
        const errorText = await response.text();
        console.error("Create failed:", response.status, errorText);
        setError(
          "Failed to create t-shirt: " +
            (response.status === 401 ? "Unauthorized" : "Server error")
        );
      }
    } catch (error) {
      console.error("Create error:", error);
      setError(
        "Failed to create t-shirt: " +
          (error instanceof Error ? error.message : "Unknown error")
      );
    } finally {
      setLoading(false);
    }
  };
  const saveEditedTshirt = async () => {
    if (!editingTshirt) return;
    try {
      setLoading(true);
      const response = await fetch(`/api/admin/tshirts/${editingTshirt.id}`, {
        method: "PUT",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: formData.name,
          description: formData.description,
          price: formData.price,
          category: formData.category,
          inventory: formData.inventory,
          images: editingTshirt.images,
          previewImageIndex: 0,
        }),
      });
      if (response.ok) {
        const responseData = await response.json();
        console.log("Update response:", responseData);
        setTshirts(
          tshirts.map((tshirt) =>
            tshirt.id === editingTshirt.id
              ? {
                  ...tshirt,
                  name: formData.name,
                  description: formData.description,
                  price: formData.price,
                  category: formData.category,
                  inventory: formData.inventory,
                  images: editingTshirt.images,
                  previewImageIndex: 0,
                }
              : tshirt
          )
        );
        setShowEditForm(false);
        setEditingTshirt(null);
        await triggerStockNotifications(editingTshirt.id, formData.inventory);
        loadData();
      } else {
        const errorText = await response.text();
        console.error("Update failed:", response.status, errorText);
        setError(
          "Failed to update t-shirt: " +
            (response.status === 401 ? "Unauthorized" : "Server error")
        );
      }
    } catch (error) {
      console.error("Update error:", error);
      setError("Failed to update t-shirt: Network error");
    } finally {
      setLoading(false);
    }
  };
  const deleteTshirt = async (tshirtId: string) => {
    if (
      !confirm(
        "Are you sure you want to delete this t-shirt? This action cannot be undone."
      )
    ) {
      return;
    }
    try {
      setLoading(true);
      const response = await fetch(`/api/admin/tshirts/${tshirtId}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (response.ok) {
        setTshirts(tshirts.filter((tshirt) => tshirt.id !== tshirtId));
        setSuccess("T-shirt deleted successfully");
        localStorage.removeItem("catalogCache");
        localStorage.removeItem("catalogCacheTime");
        localStorage.removeItem("homeCache");
        localStorage.removeItem("homeCacheTime");
        loadData();
      } else {
        const errorData = await response.json();
        setError(errorData.error || "Failed to delete t-shirt");
      }
    } catch (error) {
      console.error("Delete error:", error);
      setError("Failed to delete t-shirt");
    } finally {
      setLoading(false);
    }
  };
  const triggerStockNotifications = async (
    tshirtId: string,
    newInventory: Record<string, number>
  ) => {
    try {
      const response = await fetch("/api/notify-stock-available", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          tshirtId,
          inventory: newInventory,
        }),
      });
      if (response.ok) {
        const result = await response.json();
        if (result.notificationsSent > 0) {
          setSuccess(
            `T-shirt updated successfully! ${result.notificationsSent} stock notifications sent.`
          );
        } else {
          setSuccess("T-shirt updated successfully!");
        }
        localStorage.removeItem("catalogCache");
        localStorage.removeItem("catalogCacheTime");
        localStorage.removeItem("homeCache");
        localStorage.removeItem("homeCacheTime");
      }
    } catch (error) {
      console.error("Failed to trigger stock notifications:", error);
    }
  };
  if (authStep === "secret") {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-800 flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <div className="bg-white/10 backdrop-blur-xl border border-white/20 rounded-3xl shadow-2xl p-10">
            <div className="text-center mb-10">
              <Image
                src="/logo.jpg"
                alt="S4S Logo"
                width={100}
                height={100}
                className="mx-auto rounded-full shadow-xl mb-6 ring-4 ring-white/20"
              />
              <h1 className="text-4xl font-bold text-white mb-2">
                Admin Panel
              </h1>
              <p className="text-white/70 text-lg">Secure Access Portal</p>
            </div>
            {error && (
              <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-200 text-sm backdrop-blur-sm">
                <div className="flex items-center space-x-2">
                  <div className="w-2 h-2 bg-red-400 rounded-full"></div>
                  <span>{error}</span>
                </div>
              </div>
            )}
            {success && (
              <div className="mb-6 p-4 bg-green-500/10 border border-green-500/20 rounded-xl text-green-200 text-sm backdrop-blur-sm">
                <div className="flex items-center space-x-2">
                  <div className="w-2 h-2 bg-green-400 rounded-full"></div>
                  <span>{success}</span>
                </div>
              </div>
            )}
            <form onSubmit={handleCredentialsSubmit} className="space-y-6">
              <div>
                <label className="block text-white/90 font-medium mb-3 text-sm uppercase tracking-wider">
                  Username
                </label>
                <input
                  type="text"
                  value={adminUsername}
                  onChange={(e) => setAdminUsername(e.target.value)}
                  className="w-full px-4 py-4 bg-white/5 backdrop-blur-sm border border-white/10 rounded-xl text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-blue-400/50 focus:border-blue-400/50 transition-all"
                  placeholder="Enter your username"
                  required
                  disabled={loading}
                  autoComplete="username"
                />
              </div>
              <div>
                <label className="block text-white/90 font-medium mb-3 text-sm uppercase tracking-wider">
                  Password
                </label>
                <input
                  type="password"
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  className="w-full px-4 py-4 bg-white/5 backdrop-blur-sm border border-white/10 rounded-xl text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-blue-400/50 focus:border-blue-400/50 transition-all"
                  placeholder="Enter your password"
                  required
                  disabled={loading}
                  autoComplete="current-password"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-4 bg-gradient-to-r from-blue-600 to-blue-500 text-white rounded-xl font-semibold hover:from-blue-500 hover:to-blue-400 transition-all duration-300 disabled:opacity-50 shadow-xl hover:shadow-2xl transform hover:scale-[1.02]"
              >
                {loading ? (
                  <div className="flex items-center justify-center space-x-2">
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                    <span>Authenticating...</span>
                  </div>
                ) : (
                  "Continue"
                )}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }
  if (authStep === "email") {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-800 flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <div className="bg-white/10 backdrop-blur-xl border border-white/20 rounded-3xl shadow-2xl p-10">
            <div className="text-center mb-10">
              <div className="w-20 h-20 bg-blue-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
                <svg
                  className="w-10 h-10 text-blue-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M3 8l7.89 4.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                  />
                </svg>
              </div>
              <h1 className="text-4xl font-bold text-white mb-2">
                Email Verification
              </h1>
              <p className="text-white/70 text-lg">
                Enter the code sent to your email
              </p>
            </div>
            {error && (
              <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-200 text-sm backdrop-blur-sm">
                <div className="flex items-center space-x-2">
                  <div className="w-2 h-2 bg-red-400 rounded-full"></div>
                  <span>{error}</span>
                </div>
              </div>
            )}
            {success && (
              <div className="mb-6 p-4 bg-green-500/10 border border-green-500/20 rounded-xl text-green-200 text-sm backdrop-blur-sm">
                <div className="flex items-center space-x-2">
                  <div className="w-2 h-2 bg-green-400 rounded-full"></div>
                  <span>{success}</span>
                </div>
              </div>
            )}
            <form onSubmit={handleEmailVerification} className="space-y-6">
              <div>
                <label className="block text-white/90 font-medium mb-3 text-sm uppercase tracking-wider">
                  Verification Code
                </label>
                <input
                  type="text"
                  value={emailCode}
                  onChange={(e) => setEmailCode(e.target.value.toUpperCase())}
                  className="w-full px-4 py-4 bg-white/5 backdrop-blur-sm border border-white/10 rounded-xl text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-blue-400/50 focus:border-blue-400/50 transition-all text-center text-2xl font-mono tracking-widest"
                  placeholder="ABC123"
                  required
                  disabled={loading}
                  maxLength={6}
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-4 bg-gradient-to-r from-blue-600 to-blue-500 text-white rounded-xl font-semibold hover:from-blue-500 hover:to-blue-400 transition-all duration-300 disabled:opacity-50 shadow-xl hover:shadow-2xl transform hover:scale-[1.02]"
              >
                {loading ? (
                  <div className="flex items-center justify-center space-x-2">
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                    <span>Verifying...</span>
                  </div>
                ) : (
                  "Verify & Login"
                )}
              </button>
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => setAuthStep("secret")}
                  className="text-white/60 hover:text-white transition-colors text-sm"
                >
                  ← Back to secret entry
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-slate-100">
      <div className="bg-white/70 backdrop-blur-xl border-b border-blue-100 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex items-center justify-between py-6">
            <div className="flex items-center space-x-4">
              <Image
                src="/logo.jpg"
                alt="S4S Logo"
                width={50}
                height={50}
                className="rounded-full ring-2 ring-blue-500/20"
              />
              <div>
                <h1 className="text-2xl font-bold text-slate-800">S4S Admin</h1>
                <p className="text-slate-600 text-sm">Management Dashboard</p>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <div className="text-right">
                <p className="text-slate-700 font-medium">
                  {currentUser ? `Admin: ${currentUser}` : "Administrator"}
                </p>
                <p className="text-slate-500 text-sm">Logged in</p>
              </div>
              <button
                onClick={logout}
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-xl transition-colors"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      </div>
      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          <div className="lg:col-span-1">
            <nav className="bg-white/60 backdrop-blur-xl rounded-2xl shadow-xl p-6 sticky top-28">
              <div className="space-y-2">
                {[
                  { id: "dashboard", label: "Dashboard", icon: "📊" },
                  { id: "tshirts", label: "T-Shirts", icon: "👕" },
                  { id: "orders", label: "Orders", icon: "📦" },
                  { id: "feedback", label: "Feedback", icon: "💬" },
                  { id: "settings", label: "Settings", icon: "⚙️" },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id as any)}
                    className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-left transition-all ${
                      activeTab === tab.id
                        ? "bg-blue-500 text-white shadow-lg"
                        : "text-slate-600 hover:bg-blue-50 hover:text-blue-600"
                    }`}
                  >
                    <span className="text-xl">{tab.icon}</span>
                    <span className="font-medium">{tab.label}</span>
                  </button>
                ))}
              </div>
            </nav>
          </div>
          <div className="lg:col-span-3">
            {activeTab === "dashboard" && (
              <div className="space-y-8">
                <div>
                  <h2 className="text-3xl font-bold text-slate-800 mb-2">
                    Dashboard Overview
                  </h2>
                  <p className="text-slate-600">
                    Monitor your S4S store performance
                  </p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
                  {[
                    {
                      label: "Total T-Shirts",
                      value: stats.totalTshirts,
                      icon: "👕",
                      color: "blue",
                    },
                    {
                      label: "Total Orders",
                      value: stats.totalOrders,
                      icon: "📦",
                      color: "green",
                    },
                    {
                      label: "Pending Orders",
                      value: stats.pendingOrders,
                      icon: "⏳",
                      color: "yellow",
                    },
                    {
                      label: "Total Revenue",
                      value: `₴${stats.totalRevenue}`,
                      icon: "💰",
                      color: "purple",
                    },
                  ].map((stat, index) => (
                    <div
                      key={index}
                      className="bg-white/60 backdrop-blur-xl rounded-2xl shadow-xl p-6 border border-white/50"
                    >
                      <div
                        className={`inline-flex items-center justify-center w-12 h-12 rounded-xl mb-4 ${
                          stat.color === "blue"
                            ? "bg-blue-100 text-blue-600"
                            : stat.color === "green"
                            ? "bg-green-100 text-green-600"
                            : stat.color === "yellow"
                            ? "bg-yellow-100 text-yellow-600"
                            : "bg-purple-100 text-purple-600"
                        }`}
                      >
                        <span className="text-2xl">{stat.icon}</span>
                      </div>
                      <h3 className="text-2xl font-bold text-slate-800 mb-1">
                        {stat.value}
                      </h3>
                      <p className="text-slate-600">{stat.label}</p>
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                  <div className="bg-white/60 backdrop-blur-xl rounded-2xl shadow-xl p-6 border border-white/50">
                    <h3 className="text-xl font-bold text-slate-800 mb-4">
                      Recent Orders
                    </h3>
                    <div className="space-y-3">
                      {orders.slice(0, 5).map((order, index) => (
                        <div
                          key={index}
                          className="flex items-center justify-between p-3 bg-white/40 rounded-xl"
                        >
                          <div>
                            <p className="font-medium text-slate-800">
                              {order.customerName} {order.customerSurname}
                            </p>
                            <p className="text-slate-600 text-sm">
                              {order.customerEmail}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="font-bold text-slate-800">
                              {order.totalAmount}
                            </p>
                            <span
                              className={`px-2 py-1 text-xs rounded-full ${
                                order.status === "pending"
                                  ? "bg-yellow-100 text-yellow-800"
                                  : order.status === "completed"
                                  ? "bg-green-100 text-green-800"
                                  : "bg-gray-100 text-gray-800"
                              }`}
                            >
                              {order.status}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="bg-white/60 backdrop-blur-xl rounded-2xl shadow-xl p-6 border border-white/50">
                    <h3 className="text-xl font-bold text-slate-800 mb-4">
                      Popular T-Shirts
                    </h3>
                    <div className="space-y-3">
                      {tshirts.slice(0, 5).map((tshirt, index) => (
                        <div
                          key={index}
                          className="flex items-center space-x-3 p-3 bg-white/40 rounded-xl"
                        >
                          {tshirt.images[tshirt.previewImageIndex || 0] && (
                            <Image
                              src={tshirt.images[tshirt.previewImageIndex || 0]}
                              alt={tshirt.name}
                              width={50}
                              height={50}
                              className="rounded-lg object-cover"
                            />
                          )}
                          <div className="flex-1">
                            <p className="font-medium text-slate-800">
                              {tshirt.name}
                            </p>
                            <p className="text-slate-600 text-sm">
                              {tshirt.category}
                            </p>
                          </div>
                          <p className="font-bold text-slate-800">
                            {tshirt.price}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
            {activeTab === "tshirts" && (
              <div className="space-y-8">
                {!showAddForm && !showEditForm ? (
                  <>
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-3xl font-bold text-slate-800 mb-2">
                          T-Shirts Management
                        </h2>
                        <p className="text-slate-600">
                          Manage your product catalog
                        </p>
                      </div>
                      <button
                        onClick={() => setShowAddForm(true)}
                        className="px-6 py-3 bg-blue-500 text-white rounded-xl hover:bg-blue-600 transition-colors shadow-lg"
                      >
                        Add New T-Shirt
                      </button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                      {tshirts.map((tshirt) => (
                        <div
                          key={tshirt.id}
                          className="bg-white/60 backdrop-blur-xl rounded-2xl shadow-xl p-6 border border-white/50"
                        >
                          {tshirt.images[tshirt.previewImageIndex || 0] && (
                            <Image
                              src={tshirt.images[tshirt.previewImageIndex || 0]}
                              alt={tshirt.name}
                              width={300}
                              height={200}
                              className="w-full h-48 object-cover rounded-xl mb-4"
                            />
                          )}
                          <h3 className="text-xl font-bold text-slate-800 mb-2">
                            {tshirt.name}
                          </h3>
                          <p className="text-slate-600 mb-3 line-clamp-2">
                            {tshirt.description}
                          </p>
                          <div className="flex items-center justify-between mb-4">
                            <span className="font-bold text-2xl text-slate-800">
                              {tshirt.price}
                            </span>
                            <span className="px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-sm font-medium">
                              {tshirt.category}
                            </span>
                          </div>
                          <div className="flex space-x-2">
                            <button
                              onClick={() => {
                                setEditingTshirt(tshirt);
                                setFormData({
                                  name: tshirt.name,
                                  description: tshirt.description,
                                  price: tshirt.price,
                                  category: tshirt.category,
                                  inventory: tshirt.inventory,
                                  images: tshirt.images,
                                  previewImageIndex:
                                    tshirt.previewImageIndex || 0,
                                });
                                setShowEditForm(true);
                              }}
                              className="flex-1 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => deleteTshirt(tshirt.id)}
                              disabled={loading}
                              className="flex-1 px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                ) : showAddForm ? (
                  <div className="bg-white/60 backdrop-blur-xl rounded-2xl shadow-xl p-8 border border-white/50">
                    <div className="flex items-center justify-between mb-6">
                      <h2 className="text-3xl font-bold text-slate-800">
                        Add New T-Shirt
                      </h2>
                      <button
                        onClick={() => {
                          setShowAddForm(false);
                          setFormData({
                            name: "",
                            description: "",
                            price: "",
                            category: "EBD",
                            inventory: { XS: 0, S: 0, M: 0, L: 0, XL: 0 },
                            images: [],
                            previewImageIndex: 0,
                          });
                        }}
                        className="px-4 py-2 bg-slate-200 text-slate-700 rounded-lg hover:bg-slate-300 transition-colors"
                      >
                        Cancel
                      </button>
                    </div>
                    <div className="space-y-6">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                          <label className="block text-slate-700 font-medium mb-2">
                            Name *
                          </label>
                          <input
                            type="text"
                            value={formData.name}
                            onChange={(e) =>
                              setFormData({ ...formData, name: e.target.value })
                            }
                            className="w-full px-4 py-3 bg-white/50 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-400"
                            placeholder="T-shirt name"
                            required
                          />
                        </div>
                        <div>
                          <label className="block text-slate-700 font-medium mb-2">
                            Price *
                          </label>
                          <input
                            type="text"
                            value={formData.price}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                price: e.target.value,
                              })
                            }
                            className="w-full px-4 py-3 bg-white/50 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-400"
                            placeholder="400 ₴"
                            required
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-slate-700 font-medium mb-2">
                          Description *
                        </label>
                        <textarea
                          value={formData.description}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              description: e.target.value,
                            })
                          }
                          rows={4}
                          className="w-full px-4 py-3 bg-white/50 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-400"
                          placeholder="T-shirt description"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-slate-700 font-medium mb-2">
                          Category
                        </label>
                        <select
                          value={formData.category}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              category: e.target.value,
                            })
                          }
                          className="w-full px-4 py-3 bg-white/50 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-400"
                        >
                          {CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-slate-700 font-medium mb-2">
                          Inventory
                        </label>
                        <div className="grid grid-cols-5 gap-3">
                          {SIZES.map((size) => (
                            <div key={size} className="text-center">
                              <label className="block text-slate-600 text-sm mb-1">
                                {size}
                              </label>
                              <input
                                type="number"
                                min="0"
                                value={
                                  formData.inventory[
                                    size as keyof typeof formData.inventory
                                  ]
                                }
                                onChange={(e) =>
                                  setFormData({
                                    ...formData,
                                    inventory: {
                                      ...formData.inventory,
                                      [size]: parseInt(e.target.value) || 0,
                                    },
                                  })
                                }
                                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-center focus:outline-none focus:ring-2 focus:ring-blue-400"
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                      <div>
                        <label className="block text-slate-700 font-medium mb-2">
                          Images *{" "}
                          <span className="text-sm text-slate-500">
                            (Click on an image to set as preview)
                          </span>
                        </label>
                        <div className="space-y-3">
                          <input
                            type="file"
                            multiple
                            accept="image/*"
                            onChange={(e) => {
                              const files = Array.from(e.target.files || []);
                              setFormData({ ...formData, images: files });
                            }}
                            className="w-full px-4 py-3 bg-white/50 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-400"
                            required
                          />
                          {formData.images.length > 0 && (
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                              {formData.images.map((file, index) => (
                                <div key={index} className="relative">
                                  <img
                                    src={
                                      typeof file === "string"
                                        ? file
                                        : URL.createObjectURL(file)
                                    }
                                    alt={`Preview ${index + 1}`}
                                    className={`w-full h-24 object-cover rounded-lg cursor-pointer transition-all ${
                                      index === 0
                                        ? "ring-4 ring-blue-400 ring-opacity-75"
                                        : "hover:ring-2 hover:ring-slate-300"
                                    }`}
                                    onClick={() => {
                                      if (index !== 0) {
                                        const reorderedImages = [
                                          ...formData.images,
                                        ];
                                        const selectedImage =
                                          reorderedImages[index];
                                        reorderedImages.splice(index, 1);
                                        reorderedImages.unshift(selectedImage);
                                        setFormData({
                                          ...formData,
                                          images: reorderedImages as
                                            | File[]
                                            | string[],
                                          previewImageIndex: 0,
                                        });
                                      }
                                    }}
                                  />
                                  <div
                                    className={`absolute top-1 right-1 px-2 py-1 rounded text-xs font-medium ${
                                      index === 0
                                        ? "bg-blue-500 text-white"
                                        : "bg-black/50 text-white"
                                    }`}
                                  >
                                    {index === 0 ? "PREVIEW" : index + 1}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      const newImages = formData.images.filter(
                                        (_, i) => i !== index
                                      ) as File[] | string[];
                                      const newPreviewIndex =
                                        index === formData.previewImageIndex
                                          ? 0
                                          : index < formData.previewImageIndex
                                          ? formData.previewImageIndex - 1
                                          : formData.previewImageIndex;
                                      setFormData({
                                        ...formData,
                                        images: newImages,
                                        previewImageIndex: 0,
                                      });
                                    }}
                                    className="absolute top-1 left-1 bg-red-500 text-white text-xs w-5 h-5 rounded-full flex items-center justify-center hover:bg-red-600"
                                  >
                                    ×
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex space-x-4">
                        <button
                          onClick={saveAddedTshirt}
                          disabled={loading}
                          className="px-6 py-3 bg-blue-500 text-white rounded-xl hover:bg-blue-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {loading ? "Creating..." : "Create T-Shirt"}
                        </button>
                        <button
                          onClick={() => {
                            setShowAddForm(false);
                            setFormData({
                              name: "",
                              description: "",
                              price: "",
                              category: "EBD",
                              inventory: { XS: 0, S: 0, M: 0, L: 0, XL: 0 },
                              images: [],
                              previewImageIndex: 0,
                            });
                          }}
                          className="px-6 py-3 bg-slate-200 text-slate-700 rounded-xl hover:bg-slate-300 transition-colors"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="bg-white/60 backdrop-blur-xl rounded-2xl shadow-xl p-8 border border-white/50">
                    <div className="flex items-center justify-between mb-6">
                      <h2 className="text-3xl font-bold text-slate-800">
                        Edit T-Shirt
                      </h2>
                      <button
                        onClick={() => {
                          setShowEditForm(false);
                          setEditingTshirt(null);
                        }}
                        className="px-4 py-2 bg-slate-200 text-slate-700 rounded-lg hover:bg-slate-300 transition-colors"
                      >
                        Cancel
                      </button>
                    </div>
                    {editingTshirt && (
                      <div className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          <div>
                            <label className="block text-slate-700 font-medium mb-2">
                              Name
                            </label>
                            <input
                              type="text"
                              value={formData.name}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  name: e.target.value,
                                })
                              }
                              className="w-full px-4 py-3 bg-white/50 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-400"
                              placeholder="T-shirt name"
                            />
                          </div>
                          <div>
                            <label className="block text-slate-700 font-medium mb-2">
                              Price
                            </label>
                            <input
                              type="text"
                              value={formData.price}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  price: e.target.value,
                                })
                              }
                              className="w-full px-4 py-3 bg-white/50 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-400"
                              placeholder="400 ₴"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-slate-700 font-medium mb-2">
                            Description
                          </label>
                          <textarea
                            value={formData.description}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                description: e.target.value,
                              })
                            }
                            rows={4}
                            className="w-full px-4 py-3 bg-white/50 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-400"
                            placeholder="T-shirt description"
                          />
                        </div>
                        <div>
                          <label className="block text-slate-700 font-medium mb-2">
                            Category
                          </label>
                          <select
                            value={formData.category}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                category: e.target.value,
                              })
                            }
                            className="w-full px-4 py-3 bg-white/50 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-400"
                          >
                            {CATEGORIES.map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-slate-700 font-medium mb-2">
                            Inventory
                          </label>
                          <div className="grid grid-cols-5 gap-3">
                            {SIZES.map((size) => (
                              <div key={size} className="text-center">
                                <label className="block text-slate-600 text-sm mb-1">
                                  {size}
                                </label>
                                <input
                                  type="number"
                                  min="0"
                                  value={
                                    formData.inventory[
                                      size as keyof typeof formData.inventory
                                    ]
                                  }
                                  onChange={(e) =>
                                    setFormData({
                                      ...formData,
                                      inventory: {
                                        ...formData.inventory,
                                        [size]: parseInt(e.target.value) || 0,
                                      },
                                    })
                                  }
                                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-center focus:outline-none focus:ring-2 focus:ring-blue-400"
                                />
                              </div>
                            ))}
                          </div>
                        </div>
                        <div>
                          <label className="block text-slate-700 font-medium mb-2">
                            Current Images{" "}
                            <span className="text-sm text-slate-500">
                              (Click to set as preview)
                            </span>
                          </label>
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                            {editingTshirt.images.map((imageUrl, index) => (
                              <div key={index} className="relative">
                                <img
                                  src={imageUrl}
                                  alt={`Current ${index + 1}`}
                                  className={`w-full h-24 object-cover rounded-lg cursor-pointer transition-all ${
                                    index === 0
                                      ? "ring-4 ring-blue-400 ring-opacity-75"
                                      : "hover:ring-2 hover:ring-slate-300"
                                  }`}
                                  onClick={() => {
                                    if (index !== 0) {
                                      const reorderedImages = [
                                        ...editingTshirt.images,
                                      ];
                                      const selectedImage =
                                        reorderedImages[index];
                                      reorderedImages.splice(index, 1);
                                      reorderedImages.unshift(selectedImage);
                                      setEditingTshirt({
                                        ...editingTshirt,
                                        images: reorderedImages,
                                        previewImageIndex: 0,
                                      });
                                    }
                                  }}
                                />
                                <div
                                  className={`absolute top-1 right-1 px-2 py-1 rounded text-xs font-medium ${
                                    index === 0
                                      ? "bg-blue-500 text-white"
                                      : "bg-black/50 text-white"
                                  }`}
                                >
                                  {index === 0 ? "PREVIEW" : index + 1}
                                </div>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    const newImages =
                                      editingTshirt.images.filter(
                                        (_, i) => i !== index
                                      );
                                    const newPreviewIndex =
                                      index ===
                                      (editingTshirt.previewImageIndex || 0)
                                        ? 0
                                        : index <
                                          (editingTshirt.previewImageIndex || 0)
                                        ? (editingTshirt.previewImageIndex ||
                                            0) - 1
                                        : editingTshirt.previewImageIndex || 0;
                                    setEditingTshirt({
                                      ...editingTshirt,
                                      images: newImages,
                                      previewImageIndex: Math.max(
                                        0,
                                        Math.min(
                                          newPreviewIndex,
                                          newImages.length - 1
                                        )
                                      ),
                                    });
                                  }}
                                  className="absolute top-1 left-1 bg-red-500 text-white text-xs w-5 h-5 rounded-full flex items-center justify-center hover:bg-red-600 transition-colors"
                                  title="Delete image"
                                >
                                  ×
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                        <div className="flex space-x-4">
                          <button
                            onClick={saveEditedTshirt}
                            disabled={loading}
                            className="px-6 py-3 bg-blue-500 text-white rounded-xl hover:bg-blue-600 transition-colors disabled:opacity-50"
                          >
                            {loading ? "Saving..." : "Save Changes"}
                          </button>
                          <button
                            onClick={() => {
                              setShowEditForm(false);
                              setEditingTshirt(null);
                            }}
                            className="px-6 py-3 bg-slate-200 text-slate-700 rounded-xl hover:bg-slate-300 transition-colors"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
            {activeTab === "orders" && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-3xl font-bold text-slate-800 mb-2">
                    Orders Management
                  </h2>
                  <p className="text-slate-600">
                    Track and manage customer orders
                  </p>
                </div>
                <div className="bg-white/60 backdrop-blur-xl rounded-2xl shadow-xl p-6 border border-white/50">
                  <h3 className="text-lg font-semibold text-slate-800 mb-4">
                    Filters
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div>
                      <label className="block text-slate-700 font-medium mb-2">
                        Status
                      </label>
                      <select
                        value={orderFilters.status}
                        onChange={(e) =>
                          setOrderFilters({
                            ...orderFilters,
                            status: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-400"
                      >
                        <option value="all">All Status</option>
                        <option value="pending">Pending</option>
                        <option value="processing">Processing</option>
                        <option value="shipped">Shipped</option>
                        <option value="delivered">Delivered</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-slate-700 font-medium mb-2">
                        Delivery Method
                      </label>
                      <select
                        value={orderFilters.delivery}
                        onChange={(e) =>
                          setOrderFilters({
                            ...orderFilters,
                            delivery: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-400"
                      >
                        <option value="all">All Methods</option>
                        <option value="pickup">Pickup</option>
                        <option value="nova">Nova Poshta</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-slate-700 font-medium mb-2">
                        Contact Method
                      </label>
                      <select
                        value={orderFilters.contact}
                        onChange={(e) =>
                          setOrderFilters({
                            ...orderFilters,
                            contact: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-400"
                      >
                        <option value="all">All Methods</option>
                        <option value="telegram">Telegram</option>
                        <option value="viber">Viber</option>
                        <option value="whatsapp">WhatsApp</option>
                        <option value="sms">SMS</option>
                      </select>
                    </div>
                    <div className="flex items-end">
                      <button
                        onClick={() =>
                          setOrderFilters({
                            status: "all",
                            delivery: "all",
                            contact: "all",
                          })
                        }
                        className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-xl transition-colors"
                      >
                        Clear Filters
                      </button>
                    </div>
                  </div>
                </div>
                <div className="bg-white/60 backdrop-blur-xl rounded-2xl shadow-xl border border-white/50 overflow-hidden">
                  {getFilteredOrders().length === 0 ? (
                    <div className="p-8 text-center text-slate-600">
                      No orders match the current filters.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead className="bg-slate-50/50 border-b border-slate-200">
                          <tr>
                            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">
                              Order ID
                            </th>
                            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">
                              Customer
                            </th>
                            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">
                              Contact
                            </th>
                            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">
                              Delivery
                            </th>
                            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">
                              Total
                            </th>
                            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">
                              Status
                            </th>
                            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">
                              Date
                            </th>
                            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">
                              Actions
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200/50">
                          {getFilteredOrders().map((order) => (
                            <>
                              <tr
                                key={order.id}
                                className="hover:bg-white/20 transition-colors"
                              >
                                <td className="px-4 py-3">
                                  <div className="flex items-center space-x-2">
                                    <span className="font-mono text-xs bg-slate-100 px-2 py-1 rounded">
                                      #{order.id.slice(-8).toUpperCase()}
                                    </span>
                                    <button
                                      onClick={() =>
                                        toggleOrderDetails(order.id)
                                      }
                                      className="text-blue-600 hover:text-blue-800 text-xs"
                                    >
                                      {expandedOrders.has(order.id) ? "▼" : "▶"}{" "}
                                      Details
                                    </button>
                                  </div>
                                </td>
                                <td className="px-4 py-3">
                                  <div className="text-sm">
                                    <div className="font-medium text-slate-800">
                                      {order.customerName}{" "}
                                      {order.customerSurname}
                                    </div>
                                    <div className="text-slate-600">
                                      {order.customerEmail}
                                    </div>
                                    <div className="text-slate-600">
                                      {order.phone}
                                    </div>
                                  </div>
                                </td>
                                <td className="px-4 py-3">
                                  <span
                                    className={`px-2 py-1 text-xs rounded-full font-medium ${
                                      order.contactMethod === "telegram"
                                        ? "bg-blue-100 text-blue-800"
                                        : order.contactMethod === "viber"
                                        ? "bg-purple-100 text-purple-800"
                                        : order.contactMethod === "whatsapp"
                                        ? "bg-green-100 text-green-800"
                                        : order.contactMethod === "sms"
                                        ? "bg-orange-100 text-orange-800"
                                        : "bg-gray-100 text-gray-800"
                                    }`}
                                  >
                                    {order.contactMethod === "whatsapp"
                                      ? "WHATSAPP"
                                      : order.contactMethod?.toUpperCase() ||
                                        "UNKNOWN"}
                                  </span>
                                </td>
                                <td className="px-4 py-3">
                                  <div className="text-sm">
                                    <div className="font-medium">
                                      {order.deliveryMethod || "N/A"}
                                    </div>
                                    {order.city && (
                                      <div className="text-slate-600 text-xs">
                                        {order.city}
                                      </div>
                                    )}
                                  </div>
                                </td>
                                <td className="px-4 py-3">
                                  <span className="font-bold text-slate-800">
                                    {order.totalAmount}
                                  </span>
                                </td>
                                <td className="px-4 py-3">
                                  <select
                                    value={order.status}
                                    onChange={(e) =>
                                      updateOrderStatus(
                                        order.id,
                                        e.target.value
                                      )
                                    }
                                    className={`px-2 py-1 text-xs rounded-full font-medium border-0 ${
                                      order.status === "pending"
                                        ? "bg-yellow-100 text-yellow-800"
                                        : order.status === "processing"
                                        ? "bg-blue-100 text-blue-800"
                                        : order.status === "shipped"
                                        ? "bg-purple-100 text-purple-800"
                                        : order.status === "delivered"
                                        ? "bg-green-100 text-green-800"
                                        : order.status === "cancelled"
                                        ? "bg-red-100 text-red-800"
                                        : "bg-gray-100 text-gray-800"
                                    }`}
                                  >
                                    <option value="pending">PENDING</option>
                                    <option value="processing">
                                      PROCESSING
                                    </option>
                                    <option value="shipped">SHIPPED</option>
                                    <option value="delivered">DELIVERED</option>
                                    <option value="cancelled">CANCELLED</option>
                                  </select>
                                </td>
                                <td className="px-4 py-3 text-sm text-slate-600">
                                  {parseDate(order.createdAt)}
                                </td>
                                <td className="px-4 py-3">
                                  <button
                                    onClick={() => deleteOrder(order.id)}
                                    className="px-3 py-1 bg-red-100 text-red-700 rounded-lg hover:bg-red-200 transition-colors text-xs"
                                  >
                                    Delete
                                  </button>
                                </td>
                              </tr>
                              {expandedOrders.has(order.id) && (
                                <tr>
                                  <td
                                    colSpan={8}
                                    className="px-4 py-4 bg-slate-50/50"
                                  >
                                    <div className="space-y-3">
                                      <h4 className="font-semibold text-slate-800">
                                        Order Details
                                      </h4>
                                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                                        <div>
                                          <strong>Customer Information:</strong>
                                          <br />
                                          Name: {order.customerName}{" "}
                                          {order.customerSurname}
                                          <br />
                                          Email: {order.customerEmail}
                                          <br />
                                          Phone: {order.phone}
                                          <br />
                                          Contact Method: {order.contactMethod}
                                        </div>
                                        <div>
                                          <strong>Delivery Information:</strong>
                                          <br />
                                          Method: {order.deliveryMethod}
                                          <br />
                                          {order.city && (
                                            <>
                                              City: {order.city}
                                              <br />
                                            </>
                                          )}
                                          {order.department && (
                                            <>
                                              Department: {order.department}
                                              <br />
                                            </>
                                          )}
                                          {order.clientIP && (
                                            <>IP Address: {order.clientIP}</>
                                          )}
                                        </div>
                                      </div>
                                      <div>
                                        <strong>Items Ordered:</strong>
                                        <div className="mt-2 space-y-1">
                                          {order.items &&
                                          order.items.length > 0 ? (
                                            order.items.map((item, index) => (
                                              <div
                                                key={index}
                                                className="flex justify-between p-2 bg-white rounded-lg"
                                              >
                                                <span>
                                                  {item.name} (Size: {item.size}
                                                  )
                                                </span>
                                                <span>
                                                  Qty: {item.quantity} ×{" "}
                                                  {item.price} ={" "}
                                                  {parseInt(
                                                    item.price.replace(
                                                      /[^\d]/g,
                                                      ""
                                                    )
                                                  ) * item.quantity}
                                                  ₴
                                                </span>
                                              </div>
                                            ))
                                          ) : (
                                            <span className="text-slate-500">
                                              No items data
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    </div>
                                  </td>
                                </tr>
                              )}
                            </>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}
            {activeTab === "feedback" && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-3xl font-bold text-slate-800 mb-2">
                    Customer Feedback
                  </h2>
                  <p className="text-slate-600">
                    View and manage customer feedback submissions
                  </p>
                </div>
                <div className="bg-white/60 backdrop-blur-xl rounded-2xl shadow-xl border border-white/50 overflow-hidden">
                  {feedback.length === 0 ? (
                    <div className="p-8 text-center text-slate-600">
                      No feedback submissions yet.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead className="bg-slate-50/50 border-b border-slate-200">
                          <tr>
                            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">
                              Name
                            </th>
                            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">
                              Email
                            </th>
                            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">
                              Message
                            </th>
                            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">
                              Status
                            </th>
                            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">
                              Date
                            </th>
                            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">
                              IP Address
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200/50">
                          {feedback.map((item) => (
                            <tr
                              key={item.id}
                              className="hover:bg-white/20 transition-colors"
                            >
                              <td className="px-4 py-3">
                                <div className="font-medium text-slate-800">
                                  {item.name}
                                </div>
                              </td>
                              <td className="px-4 py-3">
                                <a
                                  href={`mailto:${item.email}`}
                                  className="text-blue-600 hover:text-blue-800"
                                >
                                  {item.email}
                                </a>
                              </td>
                              <td className="px-4 py-3">
                                <div className="max-w-md">
                                  <p className="text-slate-700 line-clamp-2">
                                    {item.message}
                                  </p>
                                  {item.message.length > 100 && (
                                    <details className="mt-2">
                                      <summary className="text-blue-600 hover:text-blue-800 cursor-pointer text-sm">
                                        Read full message
                                      </summary>
                                      <div className="mt-2 p-3 bg-slate-50 rounded-lg text-sm">
                                        {item.message}
                                      </div>
                                    </details>
                                  )}
                                </div>
                              </td>
                              <td className="px-4 py-3">
                                <span
                                  className={`px-2 py-1 text-xs rounded-full font-medium ${
                                    item.status === "new"
                                      ? "bg-green-100 text-green-800"
                                      : item.status === "read"
                                      ? "bg-blue-100 text-blue-800"
                                      : item.status === "replied"
                                      ? "bg-purple-100 text-purple-800"
                                      : "bg-gray-100 text-gray-800"
                                  }`}
                                >
                                  {item.status?.toUpperCase() || "NEW"}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-sm text-slate-600">
                                {parseDate(item.createdAt)}
                                <br />
                                <span className="text-xs text-slate-500">
                                  {parseTime(item.createdAt)}
                                </span>
                              </td>
                              <td className="px-4 py-3">
                                {item.clientIP && (
                                  <span className="font-mono text-xs bg-slate-100 px-2 py-1 rounded">
                                    {item.clientIP}
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
                <div className="bg-white/60 backdrop-blur-xl rounded-2xl shadow-xl p-6 border border-white/50">
                  <h3 className="text-xl font-bold text-slate-800 mb-4">
                    Feedback Statistics
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="text-center">
                      <div className="text-2xl font-bold text-slate-800">
                        {feedback.length}
                      </div>
                      <div className="text-slate-600">Total Feedback</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-green-600">
                        {feedback.filter((f) => f.status === "new").length}
                      </div>
                      <div className="text-slate-600">New Messages</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-blue-600">
                        {feedback.filter((f) => f.status === "replied").length}
                      </div>
                      <div className="text-slate-600">Replied</div>
                    </div>
                  </div>
                </div>
              </div>
            )}
            {activeTab === "settings" && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-3xl font-bold text-slate-800 mb-2">
                    Settings
                  </h2>
                  <p className="text-slate-600">Image hosting configuration</p>
                </div>
                <div className="bg-white/60 backdrop-blur-xl rounded-2xl shadow-xl p-6 border border-white/50">
                  <h3 className="text-xl font-bold text-slate-800 mb-4">
                    ImgBB Configuration
                  </h3>
                  <p className="text-slate-600 mb-6">
                    Using ImgBB for image hosting. API key is configured in
                    environment variables.
                  </p>
                  <div className="p-4 bg-green-50 border border-green-200 rounded-xl">
                    <h4 className="font-semibold text-green-800 mb-2">
                      ✓ ImgBB Active
                    </h4>
                    <ul className="text-green-700 text-sm space-y-1">
                      <li>✓ Unlimited bandwidth</li>
                      <li>✓ 100% free forever</li>
                      <li>✓ CDN included</li>
                      <li>✓ 32MB per image limit</li>
                    </ul>
                  </div>
                  <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-xl">
                    <h4 className="font-semibold text-blue-800 mb-2">
                      Configuration:
                    </h4>
                    <p className="text-blue-700 text-sm">
                      API Key:{" "}
                      {process.env.NEXT_PUBLIC_IMGBB_API_KEY
                        ? "✓ Configured"
                        : "✗ Missing"}
                    </p>
                    <p className="text-blue-600 text-xs mt-2">
                      To update, modify NEXT_PUBLIC_IMGBB_API_KEY in your
                      .env.local file
                    </p>
                  </div>
                </div>
              </div>
            )}
            {error && (
              <div className="fixed bottom-6 right-6 bg-red-500 text-white px-6 py-4 rounded-xl shadow-xl z-50">
                {error}
              </div>
            )}
            {success && (
              <div className="fixed bottom-6 right-6 bg-green-500 text-white px-6 py-4 rounded-xl shadow-xl z-50">
                {success}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}