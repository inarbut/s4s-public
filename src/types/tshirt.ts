export interface Tshirt {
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
  createdAt?: Date | { toDate(): Date } | unknown;
}
export interface CartItem {
  id: number;
  name: string;
  size: string;
  price: string;
  quantity: number;
  image: string;
}
export interface Order {
  id: string;
  items: CartItem[];
  phone: string;
  contactMethod: "telegram" | "viber" | "sms";
  deliveryMethod: string;
  deliveryAddress?: string;
  city?: string;
  department?: string;
  totalAmount: string;
  createdAt: Date | { toDate(): Date } | unknown;
  status: "pending" | "confirmed" | "shipped" | "delivered" | "cancelled";
}
export type TshirtCategory =
  | "EBD"
  | "BE"
  | "SEBA"
  | "PS"
  | "AI"
  | "LAW"
  | "AM"
  | "CS";
export type ContactMethod = "telegram" | "viber" | "sms";
export const CATEGORIES: TshirtCategory[] = [
  "EBD",
  "BE",
  "SEBA",
  "PS",
  "AI",
  "LAW",
  "AM",
  "CS",
];
export const SIZES = ["XS", "S", "M", "L", "XL"] as const;
export const CONTACT_METHODS: ContactMethod[] = ["telegram", "viber", "sms"];
export type Size = (typeof SIZES)[number];