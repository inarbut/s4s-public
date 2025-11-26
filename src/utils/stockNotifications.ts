import { createHmac } from "crypto";
export interface StockNotificationRequest {
  tshirtId: string;
  size: string;
  userEmail: string;
  userId: string;
}
export interface StockNotificationResponse {
  success: boolean;
  message: string;
  error?: string;
}
export async function createStockNotification(
  request: StockNotificationRequest,
  csrfToken: string
): Promise<StockNotificationResponse> {
  try {
    const response = await fetch("/api/stock-notifications", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify(request),
    });
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const data = await response.json();
    return data;
  } catch (error) {
    console.error("Stock notification error:", error);
    return {
      success: false,
      message: "Помилка при створенні сповіщення",
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}
export function isOutOfStock(inventory: Record<string, number>): boolean {
  return Object.values(inventory).every((stock) => stock === 0);
}
export function getTotalStock(inventory: Record<string, number>): number {
  return Object.values(inventory).reduce(
    (total, stock) => total + (stock || 0),
    0
  );
}
export function getAvailableSizes(inventory: Record<string, number>): string[] {
  return Object.entries(inventory)
    .filter(([_, stock]) => (stock || 0) > 0)
    .map(([size]) => size);
}
export function getSizeStockStatus(
  inventory: Record<string, number>,
  size: string
): {
  inStock: boolean;
  quantity: number;
} {
  const quantity = inventory[size] || 0;
  return {
    inStock: quantity > 0,
    quantity,
  };
}