export type ExpenseCategory =
  | "tires"
  | "battery"
  | "rims"
  | "engine"
  | "mechanical"
  | "electrical"
  | "interior-accessories"
  | "exterior-accessories"
  | "multimedia"
  | "spare-parts"
  | "other";

export type ExpenseRecord = {
  id: string;
  vehicleId: string;
  title: string;
  category: ExpenseCategory;
  sellerName: string;
  purchaseDate: string;
  purchaseKm: number | null;
  price: number;
  laborPrice: number | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
};
