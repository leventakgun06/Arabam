import { ExpenseCategory } from "@/types/expense";

export const EXPENSE_CATEGORIES: {
  value: ExpenseCategory;
  label: string;
  icon: string;
}[] = [
  { value: "tires", label: "Lastik", icon: "🛞" },
  { value: "battery", label: "Akü", icon: "🔋" },
  { value: "rims", label: "Jant", icon: "⚙️" },
  { value: "engine", label: "Motor Parçaları", icon: "🔧" },
  { value: "mechanical", label: "Mekanik Parçalar", icon: "🛠️" },
  { value: "electrical", label: "Elektrik / Elektronik", icon: "⚡" },
  { value: "interior-accessories", label: "İç Aksesuar", icon: "🚘" },
  { value: "exterior-accessories", label: "Dış Aksesuar", icon: "🚗" },
  { value: "multimedia", label: "Multimedya", icon: "📻" },
  { value: "spare-parts", label: "Yedek Parça", icon: "🔩" },
  { value: "other", label: "Diğer", icon: "📦" },
];
