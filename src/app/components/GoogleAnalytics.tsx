"use client";
import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
const GA_TRACKING_ID = "G-ZKCBZKQ5MS";
declare global {
  interface Window {
    gtag: (...args: any[]) => void;
    dataLayer: any[];
  }
}
export function gtag(...args: any[]) {
  if (typeof window !== "undefined") {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push(args);
  }
}
export function GoogleAnalytics() {
  useEffect(() => {
    if (typeof window === "undefined" || !GA_TRACKING_ID) return;
    window.dataLayer = window.dataLayer || [];
    function gtag(...args: any[]) {
      window.dataLayer.push(args);
    }
    window.gtag = gtag;
    gtag("js", new Date());
    gtag("config", GA_TRACKING_ID, {
      page_location: window.location.href,
      page_title: document.title,
      debug_mode: true,
      send_page_view: true,
    });
    console.log("GA4 initialized with ID:", GA_TRACKING_ID);
  }, []);
  return (
    <>
      <script
        async
        src={`https://www.googletagmanager.com/gtag/js?id=${GA_TRACKING_ID}`}
      />
      <script
        id="google-analytics-init"
        dangerouslySetInnerHTML={{
          __html: `
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', '${GA_TRACKING_ID}', {
              page_location: window.location.href,
              page_title: document.title,
              debug_mode: true,
              send_page_view: true,
            });
          `,
        }}
      />
    </>
  );
}
export function PageViewTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  useEffect(() => {
    if (typeof window === "undefined" || !window.gtag) return;
    const url =
      pathname + (searchParams.toString() ? "?" + searchParams.toString() : "");
    gtag("config", GA_TRACKING_ID, {
      page_location: window.location.origin + url,
      page_title: document.title,
    });
    gtag("event", "page_view", {
      page_location: window.location.origin + url,
      page_title: document.title,
    });
    console.log("GA4 page view tracked:", url);
  }, [pathname, searchParams]);
  return null;
}
export function trackEvent(
  eventName: string,
  parameters?: Record<string, any>
) {
  console.log("🟡 trackEvent called:", eventName, parameters);
  if (typeof window === "undefined") {
    console.log("🔴 Window undefined");
    return;
  }
  if (!window.gtag) {
    console.log("🔴 gtag not available");
    return;
  }
  console.log("🟢 Calling gtag event");
  window.gtag("event", eventName, parameters);
  console.log("🟢 gtag event called");
}
export function trackPurchase(
  transactionId: string,
  value: number,
  currency: string = "UAH",
  items: any[] = []
) {
  trackEvent("purchase", {
    transaction_id: transactionId,
    value: value,
    currency: currency,
    items: items,
  });
}
export function trackViewItem(
  itemId: string,
  itemName: string,
  category?: string,
  value?: number
) {
  if (typeof window === "undefined" || !window.gtag) return;
  window.gtag("event", "view_item", {
    currency: "UAH",
    value: value,
    items: [
      {
        item_id: itemId,
        item_name: itemName,
        item_category: category || "T-Shirt",
        price: value,
        quantity: 1,
      },
    ],
  });
  console.log("GA4 view_item sent:", itemId, itemName);
}
export function trackAddToCart(
  itemId: string,
  itemName: string,
  category?: string,
  value?: number,
  quantity: number = 1
) {
  trackEvent("add_to_cart", {
    item_id: itemId,
    item_name: itemName,
    item_category: category,
    value: value,
    currency: "UAH",
    quantity: quantity,
  });
}
export function trackSearch(searchTerm: string) {
  trackEvent("search", {
    search_term: searchTerm,
  });
}
export function trackBeginCheckout(
  value: number,
  currency: string = "UAH",
  items: any[] = []
) {
  trackEvent("begin_checkout", {
    value: value,
    currency: currency,
    items: items,
  });
}
export default GoogleAnalytics;