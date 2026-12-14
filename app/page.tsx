"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import {
  Plus, ClipboardList, CalendarDays, Utensils, Users, MessageCircle,
  RefreshCw, Truck, ShoppingBag, Pencil, Trash2, ChevronLeft, ChevronRight, ChevronUp, ChevronDown, Moon, Sun, Check, Search
} from "lucide-react";

type MenuItem = {
  id: string; name: string; price: number; unit: string; active: boolean;
};
type Customer = { id: string; name: string; phone: string; address?: string | null };
type OrderItem = {
  id: string; order_id?: string; menu_item_id: string | null; item_name: string;
  quantity: number; prepared_quantity: number; unit: string;
  unit_price: number; remarks: string; pack_size: string; pack_count: number;
};
type Order = {
  id: string; order_number: string; customer_id: string | null;
  customer_name: string; customer_phone: string; delivery_date: string;
  delivery_preference: "Delivery" | "Self Pickup";
  delivery_address: string; delivery_instructions: string; remarks: string;
  status: string; total_amount: number; order_items: OrderItem[];
  created_at: string; completed_at?: string | null;
};
type CartItem = {
  menu_item_id: string; name: string; pack_size: string; pack_count: number;
  qty: number; unit: string; price: number; remarks: string; prepared_quantity?: number;
};

const stages = ["Order in Progress", "Order Packed", "Bill Made", "Dispatched"];
const money = (n: number) => new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: 2,
}).format(Number(n) || 0);
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const kgFromPack = (pack: string, count: number) => {
  const amount = Number(pack.match(/[\d.]+/)?.[0] || 0);
  return pack.toLowerCase().includes("kg") ? amount * count : (amount / 1000) * count;
};
const packQuantity = (pack: string, count: number) => {
  const amountMatch = pack.match(/\d+(?:\.\d+)?/);
  const amount = amountMatch ? Number(amountMatch[0]) : 1;
  const unitText = pack.replace(/\d+(?:\.\d+)?/g, "").trim().toLowerCase();

  // Match complete unit names, not arbitrary substrings (e.g. "bag" is not grams).
  if (/^(kg|kgs|kilograms?)(?:\s|$)/.test(unitText)) {
    return { qty: amount * count, unit: "kg" };
  }
  if (/^(g|grams?)(?:\s|$)/.test(unitText)) {
    return { qty: (amount * count) / 1000, unit: "kg" };
  }
  if (/^(pcs?|pieces?)(?:\s|$)/.test(unitText)) {
    return { qty: amount * count, unit: "piece" };
  }
  // Keep existing count-based behavior for dozen, box, litre and other units.
  return { qty: count, unit: unitText || "pack" };
};
const quantityLabel = (qty: number, unit: string) =>
  unit === "kg" ? (qty < 1 ? `${Math.round(qty * 1000)} g` : `${Number(qty.toFixed(3))} kg`) : `${qty} ${unit}`;

const shiftDate = (value: string, days: number) => {
  const date = new Date(`${value}T12:00:00`);
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

const defaultMenu: Omit<MenuItem, "id">[] = [
  { name: 'Churma Ladoo', price: 190, unit: '250g pack', active: true },
  { name: 'Churma Ladoo', price: 375, unit: '500g pack', active: true },
  { name: 'Churma Ladoo', price: 750, unit: '1kg pack', active: true },
  { name: 'Dry Fruits Churma Ladoo', price: 215, unit: '250g pack', active: true },
  { name: 'Dry Fruits Churma Ladoo', price: 425, unit: '500g pack', active: true },
  { name: 'Dry Fruits Churma Ladoo', price: 850, unit: '1kg pack', active: true },
  { name: 'Besan Ladoo', price: 190, unit: '250g pack', active: true },
  { name: 'Besan Ladoo', price: 375, unit: '500g pack', active: true },
  { name: 'Besan Ladoo', price: 750, unit: '1kg pack', active: true },
  { name: 'Gud Papdi', price: 190, unit: '250g pack', active: true },
  { name: 'Gud Papdi', price: 375, unit: '500g pack', active: true },
  { name: 'Gud Papdi', price: 750, unit: '1kg pack', active: true },
  { name: 'Coconut Ladoo', price: 165, unit: '250g pack', active: true },
  { name: 'Coconut Ladoo', price: 325, unit: '500g pack', active: true },
  { name: 'Coconut Ladoo', price: 650, unit: '1kg pack', active: true },
  { name: 'Mathadi', price: 190, unit: '250g pack', active: true },
  { name: 'Mathadi', price: 375, unit: '500g pack', active: true },
  { name: 'Mathadi', price: 750, unit: '1kg pack', active: true },
  { name: 'Mawa Ghughra', price: 275, unit: '250g pack', active: true },
  { name: 'Mawa Ghughra', price: 550, unit: '500g pack', active: true },
  { name: 'Mawa Ghughra', price: 1100, unit: '1kg pack', active: true },
  { name: 'Dry Fruits Ghughra', price: 375, unit: '250g pack', active: true },
  { name: 'Dry Fruits Ghughra', price: 750, unit: '500g pack', active: true },
  { name: 'Dry Fruits Ghughra', price: 1500, unit: '1kg pack', active: true },
  { name: 'Dry Fruits Khajur Pak', price: 215, unit: '250g pack', active: true },
  { name: 'Dry Fruits Khajur Pak', price: 425, unit: '500g pack', active: true },
  { name: 'Dry Fruits Khajur Pak', price: 850, unit: '1kg pack', active: true },
  { name: 'Protein Ladoo', price: 310, unit: '250g pack', active: true },
  { name: 'Protein Ladoo', price: 600, unit: '500g pack', active: true },
  { name: 'Protein Ladoo', price: 1200, unit: '1kg pack', active: true },
  { name: 'Nachni Gudpapdi', price: 230, unit: '250g pack', active: true },
  { name: 'Nachni Gudpapdi', price: 450, unit: '500g pack', active: true },
  { name: 'Nachni Gudpapdi', price: 900, unit: '1kg pack', active: true },
  { name: 'Mohanthal', price: 215, unit: '250g pack', active: true },
  { name: 'Mohanthal', price: 425, unit: '500g pack', active: true },
  { name: 'Mohanthal', price: 850, unit: '1kg pack', active: true },
  { name: 'Aam Muraba', price: 200, unit: '250g pack', active: true },
  { name: 'Aam Muraba', price: 365, unit: '500g pack', active: true },
  { name: 'Aam Muraba', price: 725, unit: '1kg pack', active: true },
  { name: 'Aam Chunda', price: 160, unit: '250g pack', active: true },
  { name: 'Aam Chunda', price: 290, unit: '500g pack', active: true },
  { name: 'Aam Chunda', price: 575, unit: '1kg pack', active: true },
  { name: 'Katki Keri', price: 180, unit: '250g pack', active: true },
  { name: 'Katki Keri', price: 325, unit: '500g pack', active: true },
  { name: 'Katki Keri', price: 650, unit: '1kg pack', active: true },
  { name: 'Amla Muraba', price: 125, unit: '250g pack', active: true },
  { name: 'Amla Muraba', price: 225, unit: '500g pack', active: true },
  { name: 'Amla Muraba', price: 450, unit: '1kg pack', active: true },
  { name: 'Khajur Ka Aachar', price: 140, unit: '250g pack', active: true },
  { name: 'Khajur Ka Aachar', price: 250, unit: '500g pack', active: true },
  { name: 'Khajur Ka Aachar', price: 500, unit: '1kg pack', active: true },
  { name: 'Gol Sambhari', price: 180, unit: '250g pack', active: true },
  { name: 'Gol Sambhari', price: 345, unit: '500g pack', active: true },
  { name: 'Gol Sambhari', price: 675, unit: '1kg pack', active: true },
  { name: 'Dala', price: 200, unit: '250g pack', active: true },
  { name: 'Dala', price: 365, unit: '500g pack', active: true },
  { name: 'Dala', price: 725, unit: '1kg pack', active: true },
  { name: 'Garmar', price: 150, unit: '250g pack', active: true },
  { name: 'Garmar', price: 265, unit: '500g pack', active: true },
  { name: 'Garmar', price: 525, unit: '1kg pack', active: true },
  { name: 'Garlic Chunda', price: 210, unit: '250g pack', active: true },
  { name: 'Garlic Chunda', price: 400, unit: '500g pack', active: true },
  { name: 'Garlic Chunda', price: 800, unit: '1kg pack', active: true },
  { name: 'Keri Gunda', price: 210, unit: '250g pack', active: true },
  { name: 'Keri Gunda', price: 400, unit: '500g pack', active: true },
  { name: 'Keri Gunda', price: 800, unit: '1kg pack', active: true },
  { name: 'Bafia Gunda', price: 230, unit: '250g pack', active: true },
  { name: 'Bafia Gunda', price: 425, unit: '500g pack', active: true },
  { name: 'Bafia Gunda', price: 850, unit: '1kg pack', active: true },
  { name: 'Methi Keri', price: 200, unit: '250g pack', active: true },
  { name: 'Methi Keri', price: 375, unit: '500g pack', active: true },
  { name: 'Methi Keri', price: 750, unit: '1kg pack', active: true },
  { name: 'Koro Sambhar', price: 200, unit: '250g pack', active: true },
  { name: 'Koro Sambhar', price: 375, unit: '500g pack', active: true },
  { name: 'Koro Sambhar', price: 750, unit: '1kg pack', active: true },
  { name: 'Sambhari Keri (Kurya)', price: 200, unit: '250g pack', active: true },
  { name: 'Sambhari Keri (Kurya)', price: 375, unit: '500g pack', active: true },
  { name: 'Sambhari Keri (Kurya)', price: 750, unit: '1kg pack', active: true },
  { name: 'Methi Ladoo', price: 550, unit: '500g pack', active: true },
  { name: 'Methi Ladoo', price: 1100, unit: '1kg pack', active: true },
  { name: 'Gond Ladoo', price: 550, unit: '500g pack', active: true },
  { name: 'Gond Ladoo', price: 1100, unit: '1kg pack', active: true },
  { name: 'Kaatlu', price: 550, unit: '500g pack', active: true },
  { name: 'Kaatlu', price: 1100, unit: '1kg pack', active: true },
  { name: 'Suva Seeds (Postpartum)', price: 99, unit: '100g pack', active: true },
  { name: 'Suva Seeds (Postpartum)', price: 199, unit: '250g pack', active: true },
  { name: 'Millet Chivda', price: 425, unit: '500g pack', active: true },
  { name: 'Chakli', price: 325, unit: '500g pack', active: true },
  { name: 'Chivda', price: 250, unit: '500g pack', active: true },
  { name: 'Tikhi Puri', price: 325, unit: '500g pack', active: true },
  { name: 'Farsi Puri', price: 325, unit: '500g pack', active: true },
  { name: 'Tikha Gathiya', price: 325, unit: '500g pack', active: true },
  { name: 'Corn Chivda', price: 250, unit: '500g pack', active: true },
  { name: 'Papad Chivda', price: 300, unit: '500g pack', active: true },
  { name: 'Salted Makhana', price: 220, unit: '70g pack', active: true },
  { name: 'Peri Peri Makhana', price: 245, unit: '70g pack', active: true },
  { name: 'Masala Makhana', price: 245, unit: '70g pack', active: true },
  { name: 'Cheese Makhana', price: 245, unit: '70g pack', active: true },
  { name: 'Garam Masala', price: 80, unit: '50g pack', active: true },
  { name: 'Garam Masala', price: 150, unit: '100g pack', active: true },
  { name: 'Chai Masala', price: 165, unit: '50g pack', active: true },
  { name: 'Chai Masala', price: 325, unit: '100g pack', active: true },
  { name: 'Kesar Milk Masala', price: 150, unit: '50g pack', active: true },
  { name: 'Kesar Milk Masala', price: 300, unit: '100g pack', active: true },
  { name: 'Chaas Masala', price: 55, unit: '50g pack', active: true },
  { name: 'Chaas Masala', price: 100, unit: '100g pack', active: true },
  { name: 'Misal Masala', price: 80, unit: '50g pack', active: true },
  { name: 'Misal Masala', price: 150, unit: '100g pack', active: true },
  { name: 'Methi Thepla', price: 300, unit: '20 pcs', active: true },
  { name: 'Plain Chocolate (Dark, Milk, White)', price: 300, unit: '500g pack', active: true },
  { name: 'Plain Chocolate (Dark, Milk, White)', price: 600, unit: '1kg pack', active: true },
  { name: 'Crispy Chocolate', price: 350, unit: '500g pack', active: true },
  { name: 'Crispy Chocolate', price: 700, unit: '1kg pack', active: true },
  { name: 'Butterscotch Chocolate', price: 350, unit: '500g pack', active: true },
  { name: 'Butterscotch Chocolate', price: 700, unit: '1kg pack', active: true },
  { name: 'Mix Berries Chocolate', price: 600, unit: '500g pack', active: true },
  { name: 'Mix Berries Chocolate', price: 1200, unit: '1kg pack', active: true },
  { name: 'Oreo Chocolate', price: 400, unit: '500g pack', active: true },
  { name: 'Oreo Chocolate', price: 800, unit: '1kg pack', active: true },
  { name: 'Mix Dry Fruit Chocolate', price: 600, unit: '500g pack', active: true },
  { name: 'Mix Dry Fruit Chocolate', price: 1200, unit: '1kg pack', active: true },
  { name: 'Hazelnut Chocolate', price: 600, unit: '500g pack', active: true },
  { name: 'Hazelnut Chocolate', price: 1200, unit: '1kg pack', active: true },
  { name: 'Roasted Almond Chocolate', price: 600, unit: '500g pack', active: true },
  { name: 'Roasted Almond Chocolate', price: 1200, unit: '1kg pack', active: true },
  { name: '7 Seeds Mukhwas', price: 225, unit: '150g pack', active: true },
  { name: 'Dry Fruit Mukhwas', price: 225, unit: '150g pack', active: true },
  { name: 'Mix Sweet Mukhwas', price: 225, unit: '150g pack', active: true },
  { name: 'Soyabean Mukhwas', price: 150, unit: '150g pack', active: true },
  { name: 'Pumpkin Seeds Mukhwas', price: 225, unit: '150g pack', active: true },
  { name: 'Flax Seeds Mukhwas', price: 125, unit: '150g pack', active: true },
  { name: 'White Sesame Seeds Mukhwas', price: 125, unit: '150g pack', active: true },
  { name: 'Black Sesame Seeds Mukhwas', price: 125, unit: '150g pack', active: true },
  { name: 'Varyali', price: 100, unit: '100g pack', active: true },
  { name: 'Suva Seeds Mukhwas', price: 75, unit: '150g pack', active: true },
  { name: 'Sunflower Seeds Mukhwas', price: 125, unit: '150g pack', active: true },
  { name: 'Watermelon Seeds Mukhwas', price: 150, unit: '150g pack', active: true },
  { name: 'Gotli', price: 120, unit: '100g pack', active: true }
];

function packSort(value: string) {
  const amount = Number(value.match(/[\d.]+/)?.[0] || 0);
  if (/kg/i.test(value)) return amount * 1000;
  if (/g/i.test(value)) return amount;
  if (/pcs/i.test(value)) return 100000 + amount;
  return 200000 + amount;
}

export default function Home() {
  function playTapSound() {
    try {
      const AudioContextClass = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) return;
      const context = new AudioContextClass();
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(740, context.currentTime);
      gain.gain.setValueAtTime(0.045, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.075);
      oscillator.connect(gain); gain.connect(context.destination);
      oscillator.start(); oscillator.stop(context.currentTime + 0.075);
      oscillator.onended = () => { void context.close(); };
    } catch { /* Audio feedback is optional. */ }
  }
  const [orders, setOrders] = useState<Order[]>([]);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [tab, setTab] = useState("board");
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [deliveryDate, setDeliveryDate] = useState(today());
  const [ordersStartDate, setOrdersStartDate] = useState(today());
  const [ordersEndDate, setOrdersEndDate] = useState(today());
  const [productionStartDate, setProductionStartDate] = useState(today());
  const [productionEndDate, setProductionEndDate] = useState(today());
  const [dailyPlanSection, setDailyPlanSection] = useState<"production" | "customer">("production");
  const [expandedProduction, setExpandedProduction] = useState<Record<string, boolean>>({});
  const [expandedCustomers, setExpandedCustomers] = useState<Record<string, boolean>>({});
  const [customerId, setCustomerId] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [deliveryPreference, setDeliveryPreference] = useState<"Delivery" | "Self Pickup">("Self Pickup");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [deliveryInstructions, setDeliveryInstructions] = useState("");
  const [remarks, setRemarks] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [productSearch, setProductSearch] = useState("");
  const [catalogueSearch, setCatalogueSearch] = useState("");
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [newMenuName, setNewMenuName] = useState("");
  const [newMenuPrice, setNewMenuPrice] = useState("");
  const [newMenuUnit, setNewMenuUnit] = useState("kg");
  const [newCustomerName, setNewCustomerName] = useState("");
  const [newCustomerPhone, setNewCustomerPhone] = useState("");
  const [newCustomerAddress, setNewCustomerAddress] = useState("");
  const [customerSearch, setCustomerSearch] = useState("");
  const [menuSelections, setMenuSelections] = useState<Record<string, Record<string, string>>>({});
  const [customQuantities, setCustomQuantities] = useState<Record<string, string>>({});
  const [customUnits, setCustomUnits] = useState<Record<string, string>>({});
  const [customPrices, setCustomPrices] = useState<Record<string, string>>({});
  const [customOpen, setCustomOpen] = useState<Record<string, boolean>>({});

  async function loadAll() {
    const [o, m, c] = await Promise.all([
      supabase.from("orders").select("*, order_items(*)").order("delivery_date"),
      supabase.from("menu_items").select("*").order("name"),
      supabase.from("customers").select("*").order("name"),
    ]);
    if (o.error || m.error || c.error) {
      setNotice(o.error?.message || m.error?.message || c.error?.message || "Could not load data");
      return;
    }
    let menuRows = (m.data || []) as MenuItem[];
    // Populate the catalogue from the supplied Gruham menu only when the table is empty.
    if (menuRows.length === 0) {
      const { data: seeded, error: seedError } = await supabase
        .from("menu_items").insert(defaultMenu).select("*");
      if (seedError) {
        setNotice(`Could not add the Gruham menu: ${seedError.message}`);
        return;
      }
      menuRows = (seeded || []) as MenuItem[];
    }
    setOrders((o.data || []) as Order[]);
    setMenu(menuRows);
    setCustomers((c.data || []) as Customer[]);
  }

  useEffect(() => {
    let mounted = true;
    (async () => { await loadAll(); if (mounted) setLoading(false); })();
    const channel = supabase.channel("gruham-live")
      .on("postgres_changes", { event: "*", schema: "public" }, () => { void loadAll(); })
      .subscribe();
    return () => { mounted = false; void supabase.removeChannel(channel); };
  }, []);

  function chooseCustomer(id: string) {
    setCustomerId(id);
    const c = customers.find(x => x.id === id);
    setCustomerName(c?.name || "");
    setPhone(c?.phone || "");
    setDeliveryAddress(c?.address || "");
  }
  function addCartItem(item: MenuItem, count = 1) {
    const normalized = packQuantity(item.unit, count);
    setCart(old => [...old, {
      menu_item_id: item.id, name: item.name, pack_size: item.unit,
      pack_count: count, qty: normalized.qty, unit: normalized.unit,
      price: Number(item.price), remarks: "",
    }]);
  }
  const groupedMenu = useMemo(() => {
    const groups = new Map<string, MenuItem[]>();
    menu.filter(item => item.active).forEach(item => {
      groups.set(item.name, [...(groups.get(item.name) || []), item]);
    });
    return Array.from(groups.entries()).map(([name, variants]) => ({
      name, variants: variants.sort((a, b) => packSort(a.unit) - packSort(b.unit)),
    }));
  }, [menu]);
  const allPackSizes = Array.from(new Set(groupedMenu.flatMap(group => group.variants.map(v => v.unit))))
    .sort((a, b) => packSort(a) - packSort(b));
  const filteredGroupedMenu = useMemo(() => {
    const query = productSearch.trim().toLocaleLowerCase();
    if (!query) return groupedMenu;
    return groupedMenu.filter(group => group.name.toLocaleLowerCase().includes(query));
  }, [groupedMenu, productSearch]);

  function addSelectedProduct(group: { name: string; variants: MenuItem[] }) {
    const customQty = (customQuantities[group.name] || "").trim();
    const customUnit = customUnits[group.name] || "kg";
    const customPrice = customPrices[group.name] || "";
    if (customQty && (!Number.isFinite(Number(customQty)) || Number(customQty) <= 0)) {
      setNotice(`Please enter a valid custom quantity for ${group.name}.`);
      return;
    }
    if (customQty && (customPrice === "" || !Number.isFinite(Number(customPrice)) || Number(customPrice) < 0)) {
      setNotice(`Please enter the custom price for ${group.name} before adding the custom quantity.`);
      return;
    }
    let added = 0;
    group.variants.forEach(variant => {
      const count = Number(menuSelections[group.name]?.[variant.id] || 0);
      if (count > 0) { addCartItem(variant, count); added++; }
    });
    if (customQty) {
      const first = group.variants[0];
      if (first) {
        const amount = Number(customQty);
        const normalizedUnit = customUnit === "grams" ? "kg" : customUnit;
        const normalizedQty = customUnit === "grams" ? amount / 1000 : amount;
        setCart(old => [...old, {
          menu_item_id: first.id, name: group.name, pack_size: `${customQty} ${customUnit}`,
          pack_count: 1, qty: normalizedQty, unit: normalizedUnit,
          price: Number(customPrice), remarks: "",
        }]);
        added++;
      }
    }
    if (added) {
      setMenuSelections(old => ({ ...old, [group.name]: {} }));
      setCustomQuantities(old => ({ ...old, [group.name]: "" }));
      setCustomUnits(old => ({ ...old, [group.name]: "kg" }));
      setCustomPrices(old => ({ ...old, [group.name]: "" }));
      setNotice(`${group.name} added to the order.`);
    } else setNotice(`Enter a quantity for ${group.name}.`);
  }
  function patchCart(index: number, patch: Partial<CartItem>) {
    setCart(old => old.map((x, i) => i === index ? { ...x, ...patch } : x));
  }
  const total = cart.reduce((sum, x) => sum + x.pack_count * x.price, 0);
  const normalizedOrdersStart = ordersStartDate <= ordersEndDate ? ordersStartDate : ordersEndDate;
  const normalizedOrdersEnd = ordersStartDate <= ordersEndDate ? ordersEndDate : ordersStartDate;
  const visibleOrders = orders.filter(o => o.delivery_date >= normalizedOrdersStart && o.delivery_date <= normalizedOrdersEnd);
  const normalizedProductionStart = productionStartDate <= productionEndDate ? productionStartDate : productionEndDate;
  const normalizedProductionEnd = productionStartDate <= productionEndDate ? productionEndDate : productionStartDate;
  const productionOrders = orders.filter(o => o.delivery_date >= normalizedProductionStart && o.delivery_date <= normalizedProductionEnd);
  const production = useMemo(() => {
    const products = new Map<string, { unit: string; total: number; prepared: number; packs: Map<string, number> }>();
    productionOrders.forEach(order => (order.order_items || []).forEach(item => {
      const p = products.get(item.item_name) || { unit: item.unit, total: 0, prepared: 0, packs: new Map<string, number>() };
      p.total += Number(item.quantity);
      p.prepared += Number(item.prepared_quantity);
      const pack = item.pack_size || quantityLabel(Number(item.quantity), item.unit);
      p.packs.set(pack, (p.packs.get(pack) || 0) + Number(item.pack_count || 1));
      products.set(item.item_name, p);
    }));
    return Array.from(products.entries()).map(([name, value]) => ({ name, ...value }));
  }, [productionOrders]);

  function resetOrderForm() {
    setEditingOrderId(null);
    setCart([]); setCustomerId(""); setCustomerName(""); setPhone("");
    setRemarks(""); setDeliveryAddress(""); setDeliveryInstructions("");
    setDeliveryPreference("Self Pickup");
    setDeliveryDate(today());
  }

  function startEditOrder(order: Order) {
    setEditingOrderId(order.id);
    setCustomerId(order.customer_id || "");
    setCustomerName(order.customer_name);
    setPhone(order.customer_phone);
    setDeliveryDate(order.delivery_date);
    setDeliveryPreference(order.delivery_preference || "Self Pickup");
    setDeliveryAddress(order.delivery_address || "");
    setDeliveryInstructions(order.delivery_instructions || "");
    setRemarks(order.remarks || "");
    setCart((order.order_items || []).map(item => ({
      menu_item_id: item.menu_item_id || "",
      name: item.item_name,
      pack_size: item.pack_size || item.unit,
      pack_count: Number(item.pack_count || 1),
      qty: Number(item.quantity),
      unit: item.unit,
      price: Number(item.unit_price),
      remarks: item.remarks || "",
      prepared_quantity: Number(item.prepared_quantity || 0),
    })));
    setNotice(`Editing order ${order.order_number}.`);
    setTab("new");
  }

  async function deleteOrder(order: Order) {
    if (!window.confirm(`Delete order ${order.order_number} for ${order.customer_name}? This cannot be undone.`)) return;
    const { error: itemError } = await supabase.from("order_items").delete().eq("order_id", order.id);
    if (itemError) { setNotice(itemError.message); return; }
    const { error } = await supabase.from("orders").delete().eq("id", order.id);
    if (error) { setNotice(error.message); return; }
    setNotice(`Order ${order.order_number} deleted.`);
    await loadAll();
  }

  async function saveOrder() {
    if (!customerName.trim() || !phone.trim() || !deliveryDate || !cart.length) {
      setNotice("Enter customer name, phone, delivery date and at least one product."); return;
    }
    if (deliveryPreference === "Delivery" && !deliveryAddress.trim()) {
      setNotice("Enter the complete delivery address for VFast delivery."); return;
    }
    const invalidCartItem = cart.find(x =>
      !Number.isFinite(Number(x.pack_count)) ||
      !Number.isFinite(Number(x.qty)) ||
      !Number.isFinite(Number(x.price)) ||
      Number(x.pack_count) <= 0 ||
      Number(x.qty) <= 0 ||
      Number(x.price) < 0
    );
    if (invalidCartItem) {
      setNotice(`Please enter a valid quantity and price for ${invalidCartItem.name}.`);
      return;
    }
    let cid = customerId;
    if (!cid) {
      const { data, error } = await supabase.from("customers")
        .insert({ name: customerName.trim(), phone: phone.trim(), address: deliveryPreference === "Delivery" && deliveryAddress.trim() ? deliveryAddress.trim() : null }).select().single();
      if (error) { setNotice(error.message); return; }
      cid = data.id;
    } else {
      const { error: customerError } = await supabase.from("customers")
        .update({ name: customerName.trim(), phone: phone.trim(), ...(deliveryPreference === "Delivery" && deliveryAddress.trim() ? { address: deliveryAddress.trim() } : {}) }).eq("id", cid);
      if (customerError) { setNotice(customerError.message); return; }
    }

    const header = {
      customer_id: cid, customer_name: customerName.trim(), customer_phone: phone.trim(),
      delivery_date: deliveryDate, delivery_preference: deliveryPreference,
      delivery_address: deliveryPreference === "Delivery" ? deliveryAddress.trim() : "",
      delivery_instructions: deliveryInstructions.trim(), remarks: remarks.trim(),
      total_amount: total,
    };

    let orderId = editingOrderId;
    let savedOrderNumber = orders.find(o => o.id === editingOrderId)?.order_number || "";
    if (editingOrderId) {
      const { error } = await supabase.from("orders").update(header).eq("id", editingOrderId);
      if (error) { setNotice(error.message); return; }
      const { error: deleteItemsError } = await supabase.from("order_items").delete().eq("order_id", editingOrderId);
      if (deleteItemsError) { setNotice(`Order details could not be replaced: ${deleteItemsError.message}`); return; }
    } else {
      const { data: order, error } = await supabase.from("orders").insert({
        ...header, status: stages[0],
      }).select().single();
      if (error) { setNotice(error.message); return; }
      orderId = order.id;
      savedOrderNumber = order.order_number;
    }

    const rows = cart.map(x => ({
      order_id: orderId, menu_item_id: x.menu_item_id || null, item_name: x.name,
      quantity: x.qty, prepared_quantity: Number(x.prepared_quantity || 0), unit: x.unit, unit_price: x.price,
      remarks: x.remarks, pack_size: x.pack_size, pack_count: x.pack_count,
    }));
    const { error: itemError } = await supabase.from("order_items").insert(rows);
    if (itemError) {
      setNotice(`Order header was saved, but its product rows could not be saved: ${itemError.message}`);
      return;
    }
    const whatsappOrder: Order = {
      id: orderId!, order_number: savedOrderNumber, customer_id: cid,
      customer_name: customerName.trim(), customer_phone: phone.trim(),
      delivery_date: deliveryDate, delivery_preference: deliveryPreference,
      delivery_address: deliveryPreference === "Delivery" ? deliveryAddress.trim() : "",
      delivery_instructions: deliveryInstructions.trim(), remarks: remarks.trim(),
      status: orders.find(o => o.id === editingOrderId)?.status || stages[0],
      total_amount: total,
      order_items: cart.map((x, index) => ({
        id: `new-${index}`, menu_item_id: x.menu_item_id || null, item_name: x.name,
        quantity: x.qty, prepared_quantity: Number(x.prepared_quantity || 0),
        unit: x.unit, unit_price: x.price, remarks: x.remarks,
        pack_size: x.pack_size, pack_count: x.pack_count,
      })),
      created_at: new Date().toISOString(),
    };
    window.location.assign(whatsappUrl(whatsappOrder));
  }

  async function setStatus(order: Order, status: string) {
    // Preparation is completed automatically; the remaining workflow steps are manual.
    const allowedNext = order.status === "Order Packed" && status === "Bill Made"
      || order.status === "Bill Made" && status === "Dispatched";
    if (!allowedNext) return;
    const update: Record<string, unknown> = { status };
    if (status === "Dispatched") update.completed_at = new Date().toISOString();
    else update.completed_at = null;
    const { error } = await supabase.from("orders").update(update).eq("id", order.id);
    if (error) setNotice(error.message); else await loadAll();
  }
  async function syncOrderPreparationStatus(orderId?: string) {
    if (!orderId) return;
    const [{ data: items, error: itemsError }, { data: order, error: orderError }] = await Promise.all([
      supabase.from("order_items").select("quantity, prepared_quantity").eq("order_id", orderId),
      supabase.from("orders").select("status").eq("id", orderId).single(),
    ]);
    if (itemsError || orderError || !items?.length || !order) return;
    const allDone = items.every(item => Number(item.prepared_quantity || 0) >= Number(item.quantity || 0));
    if (allDone && (order.status === "Order in Progress" || order.status === "Order Being Prepared")) {
      await supabase.from("orders").update({ status: "Order Packed" }).eq("id", orderId);
    } else if (!allDone && (order.status === "Order Packed" || order.status === "Quality Checked & Packed")) {
      await supabase.from("orders").update({ status: "Order in Progress" }).eq("id", orderId);
    }
  }
  async function setPrepared(item: OrderItem, value: number) {
    const safe = Math.max(0, Math.min(Number(item.quantity), value));
    const { error } = await supabase.from("order_items").update({ prepared_quantity: safe }).eq("id", item.id);
    if (error) setNotice(error.message); else { await syncOrderPreparationStatus(item.order_id); await loadAll(); }
  }
  async function markItemDone(item: OrderItem) {
    const { error } = await supabase.from("order_items")
      .update({ prepared_quantity: Number(item.quantity) }).eq("id", item.id);
    if (error) setNotice(error.message);
    else { await syncOrderPreparationStatus(item.order_id); await loadAll(); setNotice(`${item.item_name} marked as done.`); }
  }
  async function markOrderItemsDone(order: Order) {
    const items = order.order_items || [];
    const pendingItems = items.filter(item => Number(item.prepared_quantity) < Number(item.quantity));
    if (!pendingItems.length) return;
    const results = await Promise.all(pendingItems.map(item =>
      supabase.from("order_items")
        .update({ prepared_quantity: Number(item.quantity) }).eq("id", item.id)
    ));
    const failed = results.find(result => result.error);
    if (failed?.error) setNotice(failed.error.message);
    else { await syncOrderPreparationStatus(order.id); await loadAll(); setNotice(`All items in ${order.order_number} marked as done.`); }
  }
  async function undoItemDone(item: OrderItem) {
    const { error } = await supabase.from("order_items")
      .update({ prepared_quantity: 0 }).eq("id", item.id);
    if (error) setNotice(error.message);
    else { await syncOrderPreparationStatus(item.order_id); await loadAll(); setNotice(`${item.item_name} marked as not done. Prepared quantity reset to 0.`); }
  }
  async function undoOrderItemsDone(order: Order) {
    const items = order.order_items || [];
    const completedItems = items.filter(item => Number(item.prepared_quantity) >= Number(item.quantity));
    if (!completedItems.length) return;
    const results = await Promise.all(completedItems.map(item =>
      supabase.from("order_items").update({ prepared_quantity: 0 }).eq("id", item.id)
    ));
    const failed = results.find(result => result.error);
    if (failed?.error) setNotice(failed.error.message);
    else { await syncOrderPreparationStatus(order.id); await loadAll(); setNotice(`Completed items in ${order.order_number} have been undone. Prepared quantities reset to 0.`); }
  }
  async function addMenu() {
    const price = Number(newMenuPrice);
    if (!newMenuName.trim() || newMenuPrice.trim() === "" || !Number.isFinite(price) || price < 0) {
      setNotice("Enter a product name and valid price."); return;
    }
    const { error } = await supabase.from("menu_items").insert({
      name: newMenuName.trim(), price, unit: newMenuUnit,
      active: true,
    });
    if (error) setNotice(error.message);
    else { setNewMenuName(""); setNewMenuPrice(""); await loadAll(); setNotice("Product added."); }
  }
  async function updatePrice(item: MenuItem) {
    const value = window.prompt(`New price for ${item.name}`, String(item.price));
    if (value === null) return;
    const price = Number(value);
    if (!Number.isFinite(price) || price < 0) { setNotice("Enter a valid price."); return; }
    const { error } = await supabase.from("menu_items").update({ price }).eq("id", item.id);
    if (error) setNotice(error.message); else await loadAll();
  }
  async function toggleMenu(item: MenuItem) {
    const { error } = await supabase.from("menu_items").update({ active: !item.active }).eq("id", item.id);
    if (error) setNotice(error.message); else await loadAll();
  }
  async function addCustomer() {
    if (!newCustomerName.trim() || !newCustomerPhone.trim()) { setNotice("Enter customer name and phone."); return; }
    const { error } = await supabase.from("customers").insert({ name: newCustomerName.trim(), phone: newCustomerPhone.trim(), address: newCustomerAddress.trim() || null });
    if (error) setNotice(error.message);
    else { setNewCustomerName(""); setNewCustomerPhone(""); setNewCustomerAddress(""); await loadAll(); setNotice("Customer added."); }
  }
  function exportOrders() {
    const rows = orders.map(o => ({
      order_id: o.order_number,
      received_at: o.created_at,
      customer: o.customer_name,
      phone: o.customer_phone,
      delivery_date: o.delivery_date,
      delivery_preference: o.delivery_preference,
      address: o.delivery_address,
      delivery_instructions: o.delivery_instructions,
      status: o.status,
      products: (o.order_items || []).map(i => `${i.item_name} ${i.pack_size} x ${i.pack_count}`).join("; "),
      remarks: o.remarks,
    }));
    const columns = Object.keys(rows[0] || { order_id: "" });
    const csv = [columns.join(","), ...rows.map(row => columns.map(key =>
      `"${String(row[key as keyof typeof row] ?? "").replace(/"/g, '""')}"`
    ).join(","))].join("\\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `gruham-orders-${today()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function whatsappUrl(order: Order) {
    const lines = (order.order_items || []).map(i => {
      const packCount = Number(i.pack_count || 1);
      const unitPrice = Number(i.unit_price) || 0;
      const lineTotal = unitPrice * packCount;
      const rawPackSize = (i.pack_size || "").trim();
      const isSizedPack = /\d/.test(rawPackSize);
      const quantity = Number(i.quantity) || 0;
      const unit = (i.unit || "").trim().toLowerCase();

      // Sized products are sold by pack; base-unit products should show their
      // actual ordered quantity (e.g. "1 kg", "200 pieces"), not "kg × 1".
      const quantityText = isSizedPack
        ? `${packCount} × ${rawPackSize}`
        : unit === "piece"
          ? `${quantity} ${quantity === 1 ? "piece" : "pieces"}`
          : quantityLabel(quantity, unit);

      const productLine = `• ${i.item_name} — ${quantityText} × ${money(unitPrice)} = ${money(lineTotal)}`;
      return i.remarks?.trim()
        ? `${productLine}\n\nSpecial request: ${i.remarks.trim()}`
        : productLine;
    }).join("\n\n");
    const finalAmount = Number(order.total_amount) || (order.order_items || []).reduce(
      (sum, item) => sum + Number(item.unit_price) * Number(item.pack_count || 1), 0
    );
    const comments = [order.remarks?.trim(), order.delivery_instructions?.trim()]
      .filter(Boolean)
      .join("\n");
    const message = `Hello ${order.customer_name},\n\nPlease confirm your Gruham order:\n\n${lines}${comments ? `\n\nOrder comments: ${comments}` : ""}\n\nFinal amount to pay: ${money(finalAmount)}\n\nExpected delivery: ${order.delivery_date}\n\nThank you!`;
    const number = order.customer_phone.replace(/\D/g, "");
    return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
  }
  function whatsapp(order: Order) {
    window.open(whatsappUrl(order), "_blank", "noopener,noreferrer");
  }

  const nav = [
    ["board", "Orders", ClipboardList], ["new", "New Order", Plus],
    ["daily", "Production Plan", CalendarDays], ["menu", "Products", Utensils],
    ["customers", "Customers", Users],
  ] as const;
  if (loading) return (
    <main className="gruham-loading min-h-screen grid place-items-center overflow-hidden px-6">
      <style jsx global>{`
        .gruham-loading {
          position: relative; isolation: isolate;
          background: radial-gradient(circle at 50% 42%, #fff 0%, #fff8ee 42%, #f9e9dc 100%);
          color: #49332c;
        }
        .gruham-loading::before, .gruham-loading::after {
          content: ""; position: absolute; z-index: -1; border-radius: 9999px;
          filter: blur(2px); pointer-events: none;
        }
        .gruham-loading::before {
          width: 25rem; height: 25rem; top: -12rem; left: -9rem;
          background: radial-gradient(circle, rgba(237,138,24,.17), transparent 68%);
          animation: gruham-float 5s ease-in-out infinite alternate;
        }
        .gruham-loading::after {
          width: 30rem; height: 30rem; right: -14rem; bottom: -17rem;
          background: radial-gradient(circle, rgba(201,35,50,.14), transparent 68%);
          animation: gruham-float 6s ease-in-out infinite alternate-reverse;
        }
        .gruham-loader-orbit {
          position: absolute; inset: -13px; border-radius: 50%;
          border: 2px solid rgba(201,35,50,.12);
          border-top-color: #c92332; border-right-color: #ed8a18;
          animation: gruham-spin 1.6s linear infinite;
        }
        .gruham-loader-orbit::after {
          content: ""; position: absolute; width: 8px; height: 8px; border-radius: 50%;
          background: #ed8a18; top: 9px; right: 25px;
          box-shadow: 0 0 15px rgba(237,138,24,.7);
        }
        .gruham-loader-pulse { animation: gruham-pulse 2s ease-in-out infinite; }
        .gruham-loader-dot { animation: gruham-bounce 1.1s ease-in-out infinite; }
        .gruham-loader-dot:nth-child(2) { animation-delay: .15s; }
        .gruham-loader-dot:nth-child(3) { animation-delay: .3s; }
        @keyframes gruham-spin { to { transform: rotate(360deg); } }
        @keyframes gruham-pulse { 0%,100% { transform: scale(1); opacity: .96; } 50% { transform: scale(1.035); opacity: 1; } }
        @keyframes gruham-bounce { 0%,60%,100% { transform: translateY(0); opacity: .45; } 30% { transform: translateY(-5px); opacity: 1; } }
        @keyframes gruham-float { from { transform: translate(0,0) scale(1); } to { transform: translate(24px,18px) scale(1.12); } }
        @media (prefers-reduced-motion: reduce) {
          .gruham-loader-orbit, .gruham-loader-pulse, .gruham-loader-dot, .gruham-loading::before, .gruham-loading::after { animation: none !important; }
        }
      `}</style>
      <div className="relative flex flex-col items-center text-center">
        <div className="relative grid place-items-center w-12 h-12 mb-9">
          <div className="gruham-loader-orbit" />
        </div>
        <div className="text-[11px] font-extrabold tracking-[.42em] uppercase text-[#c92332] mb-3">Made with love</div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#49332c]">A little goodness is getting ready</h1>
        <p className="mt-3 text-sm sm:text-base text-[#8a7064]">Preparing your workspace</p>
        <div className="flex items-center gap-2 mt-6" aria-label="Loading">
          <span className="gruham-loader-dot w-2 h-2 rounded-full bg-[#c92332]" />
          <span className="gruham-loader-dot w-2 h-2 rounded-full bg-[#ed8a18]" />
          <span className="gruham-loader-dot w-2 h-2 rounded-full bg-[#c92332]" />
        </div>
      </div>
    </main>
  );

  return <main className="min-h-screen bg-[#fffaf3]" onClickCapture={playTapSound}>
    <style jsx global>{`
      :root {
        --gruham-red: #c92332;
        --gruham-red-dark: #a91d2a;
        --gruham-orange: #ed8a18;
        --gruham-cream: #fff8ee;
        --gruham-ink: #49332c;
        --gruham-line: #f0dfd0;
      }
      html { scroll-behavior: smooth; }
      body {
        background:
          radial-gradient(ellipse at 8% 0%, rgba(237,138,24,.075), transparent 34rem),
          radial-gradient(ellipse at 100% 18%, rgba(201,35,50,.045), transparent 32rem),
          #fffaf4;
      }
      main { color: var(--gruham-ink); }
      button, a, select, input, textarea {
        transition: background-color .24s ease, color .24s ease, border-color .24s ease,
          box-shadow .24s ease, transform .2s cubic-bezier(.2,.8,.2,1), filter .24s ease;
      }
      button { -webkit-tap-highlight-color: transparent; }
      button:hover { filter: brightness(.99); box-shadow: 0 7px 18px rgba(130,48,28,.13); }
      button:active { transform: scale(.965); filter: brightness(.92); }
      button:focus-visible, select:focus-visible, input:focus-visible, textarea:focus-visible {
        outline: 3px solid rgba(201,35,50,.22); outline-offset: 2px;
      }
      select:hover, input:hover, textarea:hover { border-color: #e6a35e; box-shadow: 0 0 0 3px rgba(237,138,24,.08); }
      .card {
        position: relative;
        overflow: hidden;
        background: linear-gradient(145deg, #ffffff 0%, #fffdf9 100%);
        border: 1px solid rgba(201,35,50,.10);
        border-radius: 20px;
        box-shadow: 0 4px 16px rgba(90,48,30,.045), 0 1px 2px rgba(90,48,30,.035);
        animation: gruham-rise .46s both;
        transition: box-shadow .28s ease, border-color .28s ease, transform .28s ease;
      }
      .card:hover {
        border-color: rgba(201,35,50,.19);
        box-shadow: 0 14px 34px rgba(90,48,30,.085), 0 3px 8px rgba(90,48,30,.04);
        transform: translateY(-2px);
      }
      .btn {
        position: relative;
        overflow: hidden;
        border-radius: 13px;
        font-weight: 700;
        letter-spacing: .005em;
        transition: all .22s cubic-bezier(.2,.8,.2,1);
      }
      .btn::after {
        content: "";
        position: absolute;
        inset: 0;
        background: linear-gradient(110deg, transparent 20%, rgba(255,255,255,.18) 48%, transparent 76%);
        transform: translateX(-120%);
        transition: transform .55s ease;
        pointer-events: none;
      }
      .btn:hover::after { transform: translateX(120%); }
      .btn-primary {
        background: linear-gradient(135deg, #d83240 0%, #c92332 55%, #ad1f2c 100%);
        color: white; border: 1px solid rgba(255,255,255,.24);
        box-shadow: 0 6px 15px rgba(201,35,50,.19), inset 0 1px 0 rgba(255,255,255,.15);
      }
      .btn-primary:hover {
        background: linear-gradient(135deg, #e2444e, #c92332);
        box-shadow: 0 10px 23px rgba(201,35,50,.25);
        transform: translateY(-2px);
      }
      .btn-secondary {
        background: linear-gradient(145deg, #fffaf2, #fff0df);
        border: 1px solid #f0ddc6;
        color: #963b30;
      }
      .btn-secondary:hover { background: #ffead3; border-color: #e9bd8e; transform: translateY(-1px); }
      .field {
        border: 1px solid #eadfd2; border-radius: 12px; background: rgba(255,255,255,.94);
        min-height: 44px;
        transition: all .22s ease;
      }
      .field:focus { border-color: #d86c39; box-shadow: 0 0 0 4px rgba(237,138,24,.13), 0 4px 12px rgba(130,48,28,.05); outline: none; }
      .label { display: block; margin-bottom: 7px; color: #74443a; font-weight: 700; font-size: .9rem; letter-spacing: .01em; }
      .muted { color: #8b7770; }
      header {
        background: linear-gradient(110deg, rgba(255,250,243,.97) 0%, rgba(255,243,227,.97) 72%, rgba(255,232,208,.97) 100%) !important;
        color: #b92332 !important;
        border-bottom: 1px solid #f2dfcb;
        box-shadow: 0 7px 26px rgba(120,54,30,.11);
        backdrop-filter: blur(18px);
      }
      header {
        position: sticky; isolation: isolate;
        background: linear-gradient(112deg, rgba(255,250,243,.97) 0%, rgba(255,241,225,.97) 55%, rgba(255,226,211,.97) 100%) !important;
        border-bottom: 1px solid rgba(201,35,50,.13);
        box-shadow: 0 10px 30px rgba(100,48,32,.12), 0 2px 8px rgba(100,48,32,.05);
      }
      header::before {
        content: ""; position: absolute; left: 0; right: 0; top: 0; height: 3px;
        background: linear-gradient(90deg, #a91d2a 0%, #c92332 35%, #ed8a18 72%, #f4b65e 100%);
        z-index: 2;
      }
      header::after {
        content: ""; position: absolute; inset: 0; pointer-events: none; z-index: -1;
        background: radial-gradient(ellipse at 12% 0%, rgba(237,138,24,.13), transparent 34%),
          radial-gradient(ellipse at 90% 100%, rgba(201,35,50,.08), transparent 32%);
      }
      header > div { position: relative; z-index: 1; }
      header button {
        display: grid; place-items: center; min-width: 42px; min-height: 42px;
        border: 1px solid rgba(169,29,42,.13);
        border-radius: 14px !important;
        color: #a91d2a !important;
        background: rgba(255,255,255,.62) !important;
        box-shadow: 0 3px 10px rgba(95,48,32,.06), inset 0 1px 0 rgba(255,255,255,.8);
        backdrop-filter: blur(8px);
      }
      header button:hover {
        background: #fff !important; border-color: rgba(201,35,50,.3);
        box-shadow: 0 7px 16px rgba(169,29,42,.13);
        transform: translateY(-2px);
      }
      nav {
        background: linear-gradient(155deg, #fff 0%, #fff9f1 100%) !important;
        border: 1px solid rgba(201,35,50,.1);
        box-shadow: 0 9px 26px rgba(90,48,30,.07), inset 0 1px 0 #fff;
      }
      nav button {
        position: relative; overflow: hidden;
        border: 1px solid transparent;
        padding-top: .85rem; padding-bottom: .85rem;
      }
      nav button::after {
        content: ""; position: absolute; inset: 0;
        background: linear-gradient(110deg, transparent 20%, rgba(255,255,255,.55) 48%, transparent 76%);
        transform: translateX(-120%); transition: transform .55s ease; pointer-events: none;
      }
      nav button:hover::after { transform: translateX(120%); }
      nav button.bg-\\[\\#fde8e7\\] {
        background: linear-gradient(110deg, #fde8e7, #fff0df) !important;
        border-color: rgba(201,35,50,.12);
        box-shadow: inset 3px 0 0 #c92332, 0 4px 12px rgba(201,35,50,.08);
      }
      .night {
        color: #e8ded4 !important;
        background: #1f2025 !important;
      }
      .night h1, .night h2, .night h3, .night h4,
      .night .font-bold, .night .font-extrabold, .night .font-semibold,
      .night label, .night p, .night span, .night li, .night b, .night strong {
        color: inherit;
      }
      .night .muted { color: #b9aaa0 !important; }
      .night .label { color: #e0b9a8 !important; }
      .night .card {
        color: #e8ded4;
        background-color: #292a30;
        border-color: #48434a;
      }
      .night .field {
        color: #eee5dc !important;
        background: #292a30 !important;
        border-color: #514a50 !important;
      }
      .night input::placeholder, .night textarea::placeholder { color: #a99b93 !important; }
      .night .btn-secondary {
        color: #f0d8c8 !important;
        background: linear-gradient(145deg, #393238, #44363a) !important;
        border-color: #665057 !important;
      }
      .night .btn-secondary:hover { background: #514047 !important; }
      .night .bg-gray-50, .night .bg-\\[\\#edf0eb\\] {
        background-color: #292a30 !important;
        color: #e8ded4 !important;
      }
      .night .text-gray-500, .night .text-gray-600, .night .text-slate-500 {
        color: #b9aaa0 !important;
      }
      .night header {
        background: linear-gradient(112deg, rgba(36,35,38,.98), rgba(52,36,39,.98), rgba(57,40,34,.98)) !important;
        border-bottom-color: #55383d;
        box-shadow: 0 10px 30px rgba(0,0,0,.28);
      }
      .night nav button { color: #d9c9bf !important; }
      .night nav button:hover { background: rgba(229,238,233,.09) !important; }
      .night nav {
        background: linear-gradient(155deg, #292a30, #232429) !important;
        border-color: #414047;
      }
      .night nav button.bg-\\[\\#fde8e7\\] {
        background: linear-gradient(110deg, rgba(201,35,50,.26), rgba(237,138,24,.12)) !important;
        border-color: rgba(255,150,140,.16);
      }
      @media (max-width: 767px) {
        header { padding-top: .9rem; padding-bottom: .9rem; }
        nav { box-shadow: 0 8px 24px rgba(90,48,30,.09); }
      }
      .gruham-topbar {
        background: linear-gradient(115deg, #fffaf3 0%, #fff2e2 48%, #fff8ef 100%);
        border-bottom: 1px solid rgba(201,35,50,.12);
        box-shadow: 0 5px 22px rgba(90,48,30,.075);
      }
      .gruham-brand-logo { filter: drop-shadow(0 2px 2px rgba(90,48,30,.08)); transition: transform .25s ease, filter .25s ease; }
      .gruham-brand-logo:hover { transform: scale(1.025); filter: drop-shadow(0 4px 5px rgba(90,48,30,.15)); }
      .gruham-dashboard-title {
        color: #9f2631;
        letter-spacing: -.035em;
        text-shadow: 0 1px 0 rgba(255,255,255,.8);
      }
      .gruham-refresh-btn {
        color: #a92332;
        background: linear-gradient(145deg, #fff 0%, #ffead7 100%);
        border: 1px solid rgba(201,35,50,.15);
        box-shadow: 0 3px 10px rgba(90,48,30,.08);
        transition: transform .2s ease, box-shadow .2s ease, background .2s ease;
      }
      .gruham-refresh-btn:hover { transform: translateY(-2px); box-shadow: 0 6px 15px rgba(90,48,30,.13); background: #fff; }
      .gruham-refresh-btn:active { transform: scale(.96); }
      nav {
        border: 1px solid rgba(201,35,50,.08);
        box-shadow: 0 5px 20px rgba(90,48,30,.055);
        backdrop-filter: blur(12px);
      }
      nav button { position: relative; border-radius: 12px; transition: all .22s ease; }
      nav button:hover { transform: translateX(3px); }
      nav button:active { transform: scale(.98); }
      nav button.bg-\\[\\#fde8e7\\] { box-shadow: inset 3px 0 0 #c92332; }
      h1 { letter-spacing: -.035em; color: #542f2c; }
      h2 { letter-spacing: -.02em; color: #603b33; }
      table { border-collapse: separate; border-spacing: 0; }
      th { color: #81433a; font-weight: 750; }
      tr { transition: background-color .18s ease; }
      tbody tr:hover { background: #fff8ef; }
      section > * { animation: gruham-fade .38s ease both; }
      section > *:nth-child(2) { animation-delay: .025s; }
      section > *:nth-child(3) { animation-delay: .05s; }
      section > *:nth-child(4) { animation-delay: .075s; }
      .fixed.bottom-0 { border-color: #f0dfd0 !important; box-shadow: 0 -8px 30px rgba(90,48,30,.11) !important; }


            @keyframes gruham-rise { from { opacity: 0; transform: translateY(12px) scale(.995); } to { opacity: 1; transform: translateY(0) scale(1); } }
      @keyframes gruham-fade { from { opacity: 0; } to { opacity: 1; } }
      @media (max-width: 767px) {
        .card { border-radius: 16px; }
        nav { border-radius: 16px; }
        .fixed.bottom-0 { padding-bottom: max(12px, env(safe-area-inset-bottom)); }
      }
      @media (prefers-reduced-motion: reduce) {
        *, *::before, *::after { animation-duration: .01ms !important; transition-duration: .01ms !important; scroll-behavior: auto !important; }
      }
    `}</style>
    <header className="gruham-topbar sticky top-0 z-40 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 px-3 sm:px-5 md:px-7 py-3 sm:py-4">
      <div className="flex min-w-0 items-center justify-start">
        <img src="/gruham-logo.png" alt="Gruham" className="gruham-brand-logo h-10 sm:h-12 md:h-14 w-auto max-w-full object-contain object-left" />
      </div>
      <div className="min-w-0 text-center px-1 sm:px-3">
        <h1 className="gruham-dashboard-title text-sm sm:text-lg md:text-2xl font-extrabold leading-tight whitespace-nowrap">Order &amp; Dispatch Dashboard</h1>
        <p className="hidden sm:block text-[.62rem] md:text-xs font-semibold tracking-[.18em] text-[#9b5b43] uppercase mt-1">Gruham operations workspace</p>
      </div>
      <div className="flex justify-end">
        <button onClick={() => void loadAll()} className="gruham-refresh-btn p-2.5 sm:p-3 rounded-xl" title="Refresh" aria-label="Refresh"><RefreshCw size={19} /></button>
      </div>
    </header>
    <div className="max-w-7xl mx-auto md:flex">
      <aside className="sticky top-[80px] md:top-[100px] z-40 w-full min-w-0 md:w-60 shrink-0 p-2 sm:p-3 md:pt-6 md:self-start">
        <nav className="w-full min-w-0 max-w-full bg-white/95 backdrop-blur-xl rounded-2xl p-2 flex flex-row flex-nowrap md:flex-col gap-1 overflow-x-auto overscroll-x-contain shadow-lg border border-[#f2dfcb] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {nav.map(([id, label, Icon]) => <button key={id} onClick={() => setTab(id)}
            className={`shrink-0 flex items-center justify-center md:justify-start gap-2 md:gap-3 text-left rounded-xl px-3 sm:px-4 py-3 whitespace-nowrap font-semibold text-sm sm:text-base ${tab === id ? "bg-[#fde8e7] text-[#b92332]" : "text-[#634b43] hover:bg-[#fff0df]"}`}>
            <Icon size={21} />{label}</button>)}
        </nav>
      </aside>
      <section className={`flex-1 min-w-0 p-3 md:p-6 space-y-4 ${tab === "new" ? "pb-28" : ""}`}>
        {notice && <div role="status" aria-live="polite" className={`sticky top-[76px] z-30 border rounded-xl p-3 flex justify-between gap-3 shadow-md ${tab === "new" ? "bg-[#fff4e5] border-[#efc28e] text-[#8f3c2d]" : "bg-[#fff0df]"}`}><span>{notice}</span><button aria-label="Dismiss notification" onClick={() => setNotice("")}>×</button></div>}

        {tab === "board" && <>
          <div className="flex flex-wrap justify-between items-center gap-3"><div><h1 className="text-2xl md:text-3xl font-bold">Orders</h1><p className="muted">Customer-wise order cards and dispatch status.</p></div>
            <div className="flex gap-2"><button className="btn btn-primary flex gap-2 items-center" onClick={() => { resetOrderForm(); setTab("new"); }}><Plus /> New Order</button></div></div>
          <div className="card space-y-3">
            <div>
              <h2 className="text-lg font-bold">Order date range</h2>
              <p className="muted text-sm">Choose a start and end date to view orders scheduled for delivery within that period.</p>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <label>
                <span className="label">From date</span>
                <input className="field w-full" type="date" value={ordersStartDate}
                  onChange={e => setOrdersStartDate(e.target.value)} />
              </label>
              <label>
                <span className="label">To date</span>
                <input className="field w-full" type="date" value={ordersEndDate}
                  onChange={e => setOrdersEndDate(e.target.value)} />
              </label>
            </div>
            <div className="rounded-xl bg-[#fff8ef] border border-[#f0dfd0] p-3">
              <div className="muted text-sm">Orders in selected range</div>
              <div className="text-2xl font-bold">{visibleOrders.length}</div>
            </div>
            {ordersStartDate > ordersEndDate && <p className="text-sm text-[#9b4b2f]">The dates were entered in reverse order, so the range has been automatically corrected.</p>}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-3">
            {stages.map(stage => <div key={stage} className="bg-[#edf0eb] rounded-2xl p-3 min-h-40">
              <div className="font-bold text-lg mb-3 flex justify-between">{stage}<span className="text-sm bg-white rounded-full px-3 py-1">{visibleOrders.filter(o => o.status === stage).length}</span></div>
              <div className="space-y-3">{visibleOrders.filter(o => o.status === stage).map((o, orderIndex) => <article key={o.id} className={`card space-y-3 ${orderIndex % 2 === 0 ? "bg-[#fffdf9]" : "bg-[#f7eee5]"} transition-colors duration-150 hover:!bg-[#e5eee9]`}>
                <div className="flex justify-between gap-2"><div><div className="font-bold text-lg">{o.customer_name}</div><div className="muted text-sm">{o.customer_phone}</div><div className="text-xs muted">{o.order_number} · Received {new Date(o.created_at).toLocaleString("en-IN")}</div></div><div className="font-bold">{money(o.total_amount)}</div></div>
                <div className="text-sm space-y-1">{(o.order_items || []).map((i, itemIndex) => <div key={i.id} className={`flex justify-between gap-2 rounded-md px-2 py-1 ${itemIndex % 2 === 0 ? "bg-[#fffaf4]" : "bg-[#f7eee5]"} transition-colors duration-150 hover:!bg-[#e5eee9]}`}><span>{i.item_name} ({i.pack_size || i.unit})</span><b>× {i.pack_count || 1}</b></div>)}</div>
                <div className="rounded-xl bg-gray-50 p-3 text-sm space-y-1">
  <div className="font-semibold flex items-center gap-2">
    {o.delivery_preference === "Delivery" ? <Truck size={16} /> : <ShoppingBag size={16} />}
    {o.delivery_preference}
  </div>
  {o.delivery_preference === "Delivery" && <div>{o.delivery_address}</div>}
  {o.delivery_instructions && <div>Delivery instructions: {o.delivery_instructions}</div>}
  <div>Delivery date: <b>{o.delivery_date}</b></div>
  {o.remarks && <div>Remarks: {o.remarks}</div>}
  {(o.order_items || []).some(i => i.remarks) &&
    (o.order_items || []).filter(i => i.remarks).map(i => (
      <div key={i.id}>{i.item_name}: {i.remarks}</div>
    ))}
</div>
                <div className="flex flex-wrap gap-2"><button onClick={() => whatsapp(o)} className="btn btn-secondary flex items-center gap-2 text-sm"><MessageCircle size={18} /> WhatsApp confirmation</button>
                  <button onClick={() => startEditOrder(o)} className="btn btn-secondary flex items-center gap-2 text-sm"><Pencil size={16} /> Edit</button>
                  <button onClick={() => void deleteOrder(o)} className="btn btn-secondary text-[#b92332] flex items-center gap-2 text-sm"><Trash2 size={16} /> Delete</button>
                  {o.status === "Order Packed" || o.status === "Bill Made" ? <select aria-label="Order status" className="field flex-1 min-w-44" value={o.status} onChange={e => void setStatus(o, e.target.value)}>{(o.status === "Order Packed" ? ["Order Packed", "Bill Made"] : ["Bill Made", "Dispatched"]).map(s => <option key={s}>{s}</option>)}</select> : <span className="rounded-lg bg-[#fff4e5] border border-[#f0dfd0] px-3 py-2 text-sm font-bold text-[#8f3c2d]">{o.status}</span>}</div>
              </article>)}</div>
            </div>)}
          </div>
          {visibleOrders.length === 0 && <div className="card muted">No orders for the selected date range.</div>}
        </>}

        {tab === "new" && <>
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl md:text-3xl font-bold">{editingOrderId ? "Edit Order" : "Create New Order"}</h1><p className="muted">{editingOrderId ? "Update customer, delivery details or products." : "Add the customer, delivery details and products."}</p></div>{editingOrderId && <button className="btn btn-secondary" onClick={() => { resetOrderForm(); setTab("board"); }}>Cancel editing</button>}</div>
          <div className="card space-y-4"><div className="grid md:grid-cols-2 gap-4">
            <label><span className="label">Select existing customer</span><select className="field" value={customerId} onChange={e => chooseCustomer(e.target.value)}><option value="">New customer / enter below</option>{customers.map(c => <option key={c.id} value={c.id}>{c.name} — {c.phone}</option>)}</select></label>
            <div>
              <span className="label">Delivery date *</span>
              <div className="flex items-center gap-2">
                <button type="button" className="btn btn-secondary p-2.5" aria-label="Previous day" title="Previous day" onClick={() => setDeliveryDate(d => shiftDate(d, -1))}><ChevronLeft size={20} /></button>
                <input className="field flex-1 min-w-0" type="date" min={today()} value={deliveryDate} onChange={e => setDeliveryDate(e.target.value)} />
                <button type="button" className="btn btn-secondary p-2.5" aria-label="Next day" title="Next day" onClick={() => setDeliveryDate(d => shiftDate(d, 1))}><ChevronRight size={20} /></button>
              </div>
            </div>
            <label><span className="label">Customer name *</span><input className="field" value={customerName} onChange={e => { setCustomerName(e.target.value); setCustomerId(""); }} /></label>
            <label><span className="label">Mobile number *</span><input className="field" type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="e.g. 919876543210" /></label>
          </div></div>
          <div className="card space-y-3"><h2 className="text-xl font-bold">Delivery preference *</h2>
            <div className="grid sm:grid-cols-2 gap-3">{(["Delivery", "Self Pickup"] as const).map(option => <button key={option} type="button" onClick={() => setDeliveryPreference(option)} className={`btn ${deliveryPreference === option ? "btn-primary" : "btn-secondary"} flex items-center justify-center gap-2`}>{option === "Delivery" ? <Truck /> : <ShoppingBag />}{option}</button>)}</div>
            {deliveryPreference === "Delivery" && <label><span className="label">Delivery address (optional)</span><textarea className="field min-h-24" value={deliveryAddress} onChange={e => setDeliveryAddress(e.target.value)} placeholder="Enter delivery address if available" /></label>}
            <label><span className="label">Special delivery instructions</span><input className="field" value={deliveryInstructions} onChange={e => setDeliveryInstructions(e.target.value)} placeholder="Optional" /></label>
          </div>
          {editingOrderId && (          <div className="card space-y-4">
            <div className="flex justify-between items-center gap-3">
              <h2 className="text-xl font-bold">Basket</h2>
              <span className="muted text-sm">{cart.length} line item(s)</span>
            </div>
            {cart.map((item, i) => <div key={`${item.menu_item_id}-${i}`} className={`border rounded-xl p-3 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end ${i % 2 === 0 ? "bg-[#fffdf9]" : "bg-[#f7eee5]"} transition-colors duration-150 hover:!bg-[#e5eee9]}`}>
              <div><b>{item.name}</b><div className="muted text-sm">{item.pack_size}</div></div>
              <label><span className="label">Quantity / packs</span><input className="field" type="number" min="1" step="1" value={item.pack_count} onChange={e => { const count = Math.max(0, Number(e.target.value)); const normalized = packQuantity(item.pack_size, count); patchCart(i, { pack_count: count, qty: normalized.qty }); }} /></label>
              <label><span className="label">Price per pack / custom price (₹)</span><input className="field" type="number" min="0" step="0.01" value={item.price} onChange={e => patchCart(i, { price: Number(e.target.value) })} /></label>
              <div className="flex items-center justify-between gap-2"><b>{money(item.pack_count * item.price)}</b><button className="text-[#b92332] font-bold" onClick={() => setCart(old => old.filter((_, n) => n !== i))}>Remove</button></div>
              <label className="sm:col-span-4"><span className="label">Customisation / item instructions</span><input className="field" value={item.remarks} onChange={e => patchCart(i, { remarks: e.target.value })} /></label>
            </div>)}
            {!cart.length && <p className="muted">Choose one or more products above.</p>}
          </div>)}
          <div className="card space-y-4"><div className="flex justify-between items-center"><h2 className="text-xl font-bold">Select products</h2><span className="muted text-sm">{cart.length} line item(s)</span></div>
            <p className="muted text-sm">Tap a pack-size button to add one pack. You can change the quantity in the order list below. Use Custom for a different quantity and enter its price.</p>
            <div className="relative">
              <Search size={19} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9e8175] pointer-events-none" />
              <input className="field !pl-11 !pr-16" type="text" value={productSearch}
                onChange={e => setProductSearch(e.target.value)}
                placeholder="Search products by name..." aria-label="Search products" />
              {productSearch && <button type="button" onClick={() => setProductSearch("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#b92332]">Clear</button>}
            </div>
            <div className="space-y-2">
              {filteredGroupedMenu.length ? filteredGroupedMenu.map((group, groupIndex) => <div key={group.name} className={`border-b rounded-lg px-3 py-3 flex flex-col sm:flex-row sm:items-center gap-3 ${groupIndex % 2 === 0 ? "bg-[#fffdf9]" : "bg-[#f7eee5]"} transition-colors duration-150 hover:!bg-[#e5eee9]}`}>
                <div className="font-semibold sm:w-1/4">{group.name}</div>
                <div className="flex flex-wrap gap-2 sm:flex-1">
                  {group.variants.map(variant => <button key={variant.id} type="button"
                    className="btn btn-secondary flex flex-col items-center min-w-24"
                    onClick={() => addCartItem(variant, 1)}>
                    <span className="font-semibold">{variant.unit.replace(" pack", "")}</span>
                    <span className="text-sm">{money(variant.price)}</span>
                  </button>)}
                  <button type="button" className={`btn ${customOpen[group.name] ? "btn-primary" : "btn-secondary"} min-w-24`}
                    onClick={() => setCustomOpen(old => ({ ...old, [group.name]: !old[group.name] }))}>
                    Custom
                  </button>
                </div>
                {customOpen[group.name] && <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 sm:w-full">
                  <input className="field" type="number" min="0.001" step="0.001" placeholder="Custom quantity" value={customQuantities[group.name] || ""}
                    onChange={e => setCustomQuantities(old => ({ ...old, [group.name]: e.target.value }))} />
                  <select className="field" value={customUnits[group.name] || "kg"}
                    onChange={e => setCustomUnits(old => ({ ...old, [group.name]: e.target.value }))}>
                    {["kg", "grams", "piece", "box", "dozen", "litre"].map(unit => <option key={unit} value={unit}>{unit}</option>)}
                  </select>
                  <input className="field" type="number" min="0" step="0.01" placeholder="Custom price (₹)" value={customPrices[group.name] || ""}
                    onChange={e => setCustomPrices(old => ({ ...old, [group.name]: e.target.value }))} />
                  <button type="button" className="btn btn-primary" onClick={() => addSelectedProduct(group)}>Add custom</button>
                </div>}
              </div>) : <p className="muted text-center py-6">No products found for “{productSearch}”. Try another name.</p>}
            </div>

          </div>
          {!editingOrderId && (          <div className="card space-y-4">
            <div className="flex justify-between items-center gap-3">
              <h2 className="text-xl font-bold">Basket</h2>
              <span className="muted text-sm">{cart.length} line item(s)</span>
            </div>
            {cart.map((item, i) => <div key={`${item.menu_item_id}-${i}`} className={`border rounded-xl p-3 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end ${i % 2 === 0 ? "bg-[#fffdf9]" : "bg-[#f7eee5]"} transition-colors duration-150 hover:!bg-[#e5eee9]}`}>
              <div><b>{item.name}</b><div className="muted text-sm">{item.pack_size}</div></div>
              <label><span className="label">Quantity / packs</span><input className="field" type="number" min="1" step="1" value={item.pack_count} onChange={e => { const count = Math.max(0, Number(e.target.value)); const normalized = packQuantity(item.pack_size, count); patchCart(i, { pack_count: count, qty: normalized.qty }); }} /></label>
              <label><span className="label">Price per pack / custom price (₹)</span><input className="field" type="number" min="0" step="0.01" value={item.price} onChange={e => patchCart(i, { price: Number(e.target.value) })} /></label>
              <div className="flex items-center justify-between gap-2"><b>{money(item.pack_count * item.price)}</b><button className="text-[#b92332] font-bold" onClick={() => setCart(old => old.filter((_, n) => n !== i))}>Remove</button></div>
              <label className="sm:col-span-4"><span className="label">Customisation / item instructions</span><input className="field" value={item.remarks} onChange={e => patchCart(i, { remarks: e.target.value })} /></label>
            </div>)}
            {!cart.length && <p className="muted">Choose one or more products above.</p>}
          </div>)}
          <div className="card space-y-3"><label><span className="label">Additional order remarks</span><textarea className="field min-h-20" value={remarks} onChange={e => setRemarks(e.target.value)} /></label>
          </div>
        </>}

        {tab === "daily" && <>
          <h1 className="text-2xl md:text-3xl font-bold">Production & Customer Plans</h1>
            <div className="card space-y-4">
              <div>
                <h2 className="text-xl font-bold">Plan date range</h2>
                <p className="muted text-sm">Choose a start and end date to view both the consolidated Production Plan and all customer orders across the selected delivery dates.</p>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <label>
                  <span className="label">From date</span>
                  <input className="field w-full" type="date" value={productionStartDate}
                    onChange={e => setProductionStartDate(e.target.value)} />
                </label>
                <label>
                  <span className="label">To date</span>
                  <input className="field w-full" type="date" value={productionEndDate}
                    onChange={e => setProductionEndDate(e.target.value)} />
                </label>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <div className="rounded-xl bg-[#fff8ef] border border-[#f0dfd0] p-3">
                  <div className="muted text-sm">Orders in selected range</div>
                  <div className="text-2xl font-bold">{productionOrders.length}</div>
                </div>
                <div className="rounded-xl bg-[#fff8ef] border border-[#f0dfd0] p-3">
                  <div className="muted text-sm">Products to prepare</div>
                  <div className="text-2xl font-bold">{production.length}</div>
                </div>
              </div>
              {productionStartDate > productionEndDate && <p className="text-sm text-[#9b4b2f]">The dates were entered in reverse order, so the range has been automatically corrected.</p>}
            </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="card"><div className="muted">Orders in selected range</div><div className="text-3xl font-bold">{productionOrders.length}</div></div>
            <div className="card"><div className="muted">Products to prepare</div><div className="text-3xl font-bold">{production.length}</div></div>
          </div>
          <div className="flex flex-wrap gap-2 rounded-2xl bg-[#f6eee5] p-1.5">
            <button type="button" onClick={() => setDailyPlanSection("production")}
              className={`flex-1 min-w-40 rounded-xl px-4 py-3 font-bold transition ${dailyPlanSection === "production" ? "bg-white text-[#b92332] shadow-md" : "text-[#765d53] hover:bg-white/60"}`}>
              <span className="flex items-center justify-center gap-2"><Utensils size={18} />Production Plan</span>
            </button>
            <button type="button" onClick={() => setDailyPlanSection("customer")}
              className={`flex-1 min-w-40 rounded-xl px-4 py-3 font-bold transition ${dailyPlanSection === "customer" ? "bg-white text-[#b92332] shadow-md" : "text-[#765d53] hover:bg-white/60"}`}>
              <span className="flex items-center justify-center gap-2"><Users size={18} />Customer-wise Plan</span>
            </button>
          </div>

          {dailyPlanSection === "production" && <>
            <div className="card space-y-3">
              <h2 className="text-xl font-bold">Consolidated requirement & pack-size breakup</h2>
              <p className="muted text-sm">Cumulative quantities include all orders with delivery dates from {normalizedProductionStart} to {normalizedProductionEnd}. Expand any product to see individual orders, customers, quantities and special remarks.</p>
              {production.length ? production.map((p, productIndex) => {
                const productOrders = productionOrders.flatMap(order => (order.order_items || [])
                  .filter(item => item.item_name === p.name)
                  .map(item => ({ order, item })));
                const expanded = !!expandedProduction[p.name];
                const productDone = productOrders.length > 0 && productOrders.every(({ item }) =>
                  Number(item.prepared_quantity || 0) >= Number(item.quantity || 0)
                );
                return <div key={p.name} className={`border rounded-xl overflow-hidden ${productDone ? "border-[#b8d8c5] bg-[#f0f8f2]" : productIndex % 2 === 0 ? "bg-[#fffaf4]" : "bg-[#f8eee3]"} transition-colors duration-150 hover:!bg-[#e5eee9]`}>
                  <button type="button" onClick={() => setExpandedProduction(old => ({ ...old, [p.name]: !old[p.name] }))}
                    className="w-full text-left p-4 sm:p-5 hover:bg-[#e5eee9] flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 font-bold text-lg sm:text-xl">
                        <span>{p.name}</span>
                        {productDone && <span className="inline-flex items-center gap-1 rounded-full bg-[#dcefe2] px-3 py-1 text-xs sm:text-sm font-bold text-[#27613b]"><Check size={14} />Completed</span>}
                      </div>
                      <div className="text-base sm:text-lg muted mt-2 leading-relaxed">Pack breakup: {Array.from(p.packs.entries()).map(([size, count]) => `${size} × ${count}`).join(" · ")}</div>
                      <div className="text-base sm:text-lg muted mt-2">Prepared: {quantityLabel(p.prepared, p.unit)} · Remaining: {quantityLabel(Math.max(0, p.total - p.prepared), p.unit)}</div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-extrabold text-xl sm:text-2xl text-[#b92332]">{quantityLabel(p.total, p.unit)}</span>
                      {expanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                    </div>
                  </button>
                  {expanded && <div className="border-t bg-[#fffaf4] p-4 sm:p-5 space-y-3">
                    <div className="text-sm sm:text-base uppercase tracking-wider font-bold muted">Individual orders · {productOrders.length}</div>
                    {productOrders.map(({ order, item }, orderIndex) => {
                      const itemDone = Number(item.prepared_quantity) >= Number(item.quantity);
                      return <div key={item.id} className={`rounded-lg border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 ${orderIndex % 2 === 0 ? "bg-[#fffdf9]" : "bg-[#f7eee5]"} transition-colors duration-150 hover:!bg-[#e5eee9]`}>
                        <div className="min-w-0">
                          <div className="font-bold text-base sm:text-lg">{order.customer_name}</div>
                          <div className="text-sm muted mt-1">{order.order_number}</div>
                          {item.remarks?.trim() && <div className="text-base mt-2 leading-relaxed"><span className="font-semibold">Special remarks:</span> {item.remarks}</div>}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                          <div className="font-bold text-lg whitespace-nowrap">{quantityLabel(Number(item.quantity), item.unit)}</div>
                          <button type="button" className={`btn ${itemDone ? "btn-secondary" : "btn-primary"} text-base px-4 py-3 flex items-center gap-2`}
                            onClick={() => void (itemDone ? undoItemDone(item) : markItemDone(item))}>
                            {itemDone ? <><RefreshCw size={15} />Unmark as completed</> : <><Check size={15} />Mark as completed</>}
                          </button>
                        </div>
                      </div>;
                    })}
                  </div>}
                </div>;
              }) : <p className="muted">No orders for this date.</p>}
            </div>

          </>}

          {dailyPlanSection === "customer" && <div className="space-y-3">
            <div><h2 className="text-xl font-bold">Customer-wise Plan</h2><p className="muted text-sm">Select a customer to view their orders and preparation progress for {normalizedProductionStart} to {normalizedProductionEnd}.</p></div>
            {productionOrders.length ? (() => {
              const customerGroups = Array.from(
                productionOrders.reduce((groups, order) => {
                  // Keep each customer's orders for different delivery dates in separate cards.
                  const customerKey = order.customer_id || order.customer_name.trim().toLowerCase();
                  const key = `${customerKey}::${order.delivery_date}`;
                  const existing = groups.get(key) || [];
                  existing.push(order);
                  groups.set(key, existing);
                  return groups;
                }, new Map<string, Order[]>()).entries()
              ).sort((a, b) => a[1][0].customer_name.localeCompare(b[1][0].customer_name, undefined, { sensitivity: "base" }));

              return customerGroups.map(([customerKey, customerOrders], customerIndex) => {
                const expanded = !!expandedCustomers[customerKey];
                const deliveryDate = customerOrders[0].delivery_date;
                const allCustomerDateOrdersCompleted = customerOrders.length > 0 && customerOrders.every(order =>
                  (order.order_items || []).length > 0 &&
                  (order.order_items || []).every(item => Number(item.prepared_quantity || 0) >= Number(item.quantity || 0))
                );
                return <div key={customerKey} className={`card overflow-hidden p-0 ${allCustomerDateOrdersCompleted ? "border border-[#b8d8c5] bg-[#f0f8f2]" : customerIndex % 2 === 0 ? "bg-[#fffdf9]" : "bg-[#f7eee5]"}`}>
                  <button type="button" onClick={() => setExpandedCustomers(old => ({ ...old, [customerKey]: !old[customerKey] }))}
                    aria-expanded={expanded}
                    className="w-full flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5 text-left hover:bg-[#e5eee9] transition-colors">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-lg sm:text-xl">{customerOrders[0].customer_name}</span>
                        {allCustomerDateOrdersCompleted && <span className="inline-flex items-center gap-1 rounded-full bg-[#dcefe2] px-3 py-1 text-xs sm:text-sm font-bold text-[#27613b]"><Check size={14} />Orders completed</span>}
                      </div>
                      <div className="muted text-sm mt-1">{customerOrders[0].customer_phone} · {customerOrders.length} order{customerOrders.length === 1 ? "" : "s"}</div>
                      <div className="text-sm mt-1"><span className="font-semibold">Delivery date:</span> {deliveryDate}</div>
                      {!allCustomerDateOrdersCompleted && <div className="text-xs muted mt-1">Preparation in progress</div>}
                    </div>
                    <div className="flex items-center gap-2 font-semibold text-[#b92332]">
                      {expanded ? "Hide orders" : "View orders"}
                      {expanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                    </div>
                  </button>
                  {expanded && <div className="border-t border-[#ead8c8] p-3 sm:p-4 space-y-4">
                    {customerOrders.sort((a, b) => a.delivery_date.localeCompare(b.delivery_date)).map(order => {
                      const orderItems = [...(order.order_items || [])].sort((a, b) =>
                        a.item_name.localeCompare(b.item_name, undefined, { sensitivity: "base" })
                      );
                      const allItemsDone = orderItems.length > 0 && orderItems.every(item => Number(item.prepared_quantity) >= Number(item.quantity));
                      return <div className="rounded-xl border border-[#ead8c8] bg-white/80 p-3 sm:p-4 space-y-3" key={order.id}>
                        <div className="flex flex-wrap justify-between items-center gap-2">
                          <div>
                            <h3 className="font-bold text-base sm:text-lg">{order.order_number}</h3>
                            <div className="text-sm font-semibold text-[#b92332] mt-1">Delivery date: {order.delivery_date}</div>
                            <div className="text-sm muted">{order.delivery_preference}</div>
                          </div>
                          <button type="button" className={`btn ${allItemsDone ? "btn-secondary" : "btn-primary"} text-sm flex items-center gap-2`}
                            onClick={() => void (allItemsDone ? undoOrderItemsDone(order) : markOrderItemsDone(order))} disabled={!orderItems.length}>
                            {allItemsDone ? <><RefreshCw size={16} />Unmark all as completed</> : <><Check size={16} />Mark all done</>}
                          </button>
                        </div>
                        {orderItems.map((item, itemIndex) => {
                          const itemDone = Number(item.prepared_quantity) >= Number(item.quantity);
                          return <div key={item.id} className={`border-t pt-3 p-3 rounded-lg space-y-2 ${itemIndex % 2 === 0 ? "bg-[#fffaf4]" : "bg-[#f7eee5]"} transition-colors duration-150 hover:!bg-[#e5eee9]`}>
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="font-semibold">{item.item_name}</div>
                                <div className="text-sm muted">Ordered: {quantityLabel(Number(item.quantity), item.unit)}</div>
                                {item.remarks?.trim() && <div className="text-sm muted mt-1"><span className="font-semibold">Special remarks:</span> {item.remarks}</div>}
                              </div>
                              <button type="button" className={`btn ${itemDone ? "btn-secondary" : "btn-primary"} text-sm flex items-center gap-1`}
                                onClick={() => void (itemDone ? undoItemDone(item) : markItemDone(item))}>
                                {itemDone ? <><RefreshCw size={15} />Unmark as completed</> : <><Check size={15} />Mark done</>}
                              </button>
                            </div>
                            <div className="grid sm:grid-cols-[minmax(0,1fr)_auto] gap-2 items-end">
                              <label><span className="label">Prepared {item.unit === "kg" ? "(grams)" : `(${item.unit})`}</span>
                                <input className="field" type="number" min="0" max={item.unit === "kg" ? Number(item.quantity) * 1000 : item.quantity}
                                  value={item.unit === "kg" ? Math.round(Number(item.prepared_quantity) * 1000) : item.prepared_quantity}
                                  onChange={e => void setPrepared(item, item.unit === "kg" ? Number(e.target.value) / 1000 : Number(e.target.value))} />
                              </label>
                              <div className="text-sm font-bold pb-3">Remaining: {quantityLabel(Math.max(0, Number(item.quantity) - Number(item.prepared_quantity)), item.unit)}</div>
                            </div>
                          </div>;
                        })}
                        {order.remarks?.trim() && <div className="rounded-lg bg-[#fff4e5] p-3 text-sm"><span className="font-bold">Order remarks:</span> {order.remarks}</div>}
                        {order.delivery_instructions?.trim() && <div className="text-sm muted"><span className="font-semibold">Delivery instructions:</span> {order.delivery_instructions}</div>}
                        {order.delivery_address?.trim() && <div className="text-sm muted"><span className="font-semibold">Address:</span> {order.delivery_address}</div>}
                      </div>;
                    })}
                  </div>}
                </div>;
              });
            })() : <div className="card muted text-center py-8">No customer orders for this date range.</div>}
          </div>}
        </>}

        {tab === "menu" && <>
          <h1 className="text-2xl md:text-3xl font-bold">Products & Pricing</h1>
          <div className="card space-y-3"><h2 className="text-xl font-bold">Add product</h2><div className="grid sm:grid-cols-2 gap-3">
            <label><span className="label">Product name</span><input className="field" value={newMenuName} onChange={e => setNewMenuName(e.target.value)} /></label>
            <label><span className="label">Price (₹ per unit)</span><input className="field" type="number" min="0" value={newMenuPrice} onChange={e => setNewMenuPrice(e.target.value)} /></label>
            <label><span className="label">Base unit</span><select className="field" value={newMenuUnit} onChange={e => setNewMenuUnit(e.target.value)}>{["kg", "grams", "piece", "box", "dozen", "litre"].map(x => <option key={x}>{x}</option>)}</select></label>
          </div><button className="btn btn-primary" onClick={() => void addMenu()}>Add product</button></div>
          <div className="card space-y-3">
            <div className="flex flex-wrap justify-between items-center gap-2">
              <h2 className="text-xl font-bold">Product catalogue</h2>
              <span className="muted text-sm">{menu.filter(m => `${m.name} ${m.unit}`.toLowerCase().includes(catalogueSearch.trim().toLowerCase())).length} product variant(s)</span>
            </div>
            <div className="relative">
              <Search size={19} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9e8175] pointer-events-none" />
              <input className="field !pl-11 !pr-16" type="text" value={catalogueSearch}
                onChange={e => setCatalogueSearch(e.target.value)}
                placeholder="Search catalogue by product name or unit..." aria-label="Search product catalogue" />
              {catalogueSearch && <button type="button" onClick={() => setCatalogueSearch("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#b92332]">Clear</button>}
            </div>
            {menu.filter(m => `${m.name} ${m.unit}`.toLowerCase().includes(catalogueSearch.trim().toLowerCase())).length ? menu.filter(m => `${m.name} ${m.unit}`.toLowerCase().includes(catalogueSearch.trim().toLowerCase())).map((m, menuIndex) => <div key={m.id} className={`flex flex-wrap items-center justify-between gap-3 border-b rounded-lg px-3 py-3 ${menuIndex % 2 === 0 ? "bg-[#fffdf9]" : "bg-[#f7eee5]"} transition-colors duration-150 hover:!bg-[#e5eee9]}`}>
              <div className="flex items-center gap-3">
                <div><b>{m.name}</b><div className="muted text-sm">{money(m.price)} / {m.unit} · {m.active ? "Available" : "Inactive"}</div></div></div>
              <div className="flex gap-2"><button className="btn btn-secondary text-sm" onClick={() => void updatePrice(m)}>Change price</button><button className="btn btn-secondary text-sm" onClick={() => void toggleMenu(m)}>{m.active ? "Deactivate" : "Activate"}</button></div>
            </div>) : <p className="muted text-center py-6">No catalogue items match “{catalogueSearch}”.</p>}
          </div>
        </>}

        {tab === "customers" && <>
          <h1 className="text-2xl md:text-3xl font-bold">Customers</h1>
          <div className="card space-y-3"><h2 className="text-xl font-bold">Add customer</h2><div className="grid sm:grid-cols-2 gap-3">
            <label><span className="label">Customer name</span><input className="field" value={newCustomerName} onChange={e => setNewCustomerName(e.target.value)} /></label>
            <label><span className="label">Mobile number</span><input className="field" value={newCustomerPhone} onChange={e => setNewCustomerPhone(e.target.value)} /></label>
            <label className="sm:col-span-2"><span className="label">Address (optional)</span><textarea className="field min-h-20" value={newCustomerAddress} onChange={e => setNewCustomerAddress(e.target.value)} placeholder="Customer's latest delivery address" /></label>
          </div><button className="btn btn-primary" onClick={() => void addCustomer()}>Save customer</button></div>
          <input className="field" placeholder="Search customers…" value={customerSearch} onChange={e => setCustomerSearch(e.target.value)} />
          <div className="card space-y-3">{customers.filter(c => `${c.name} ${c.phone}`.toLowerCase().includes(customerSearch.toLowerCase())).map((c, customerIndex) => <div key={c.id} className={`border-b rounded-lg px-3 py-3 ${customerIndex % 2 === 0 ? "bg-[#fffdf9]" : "bg-[#f7eee5]"} transition-colors duration-150 hover:!bg-[#e5eee9]}`}><b>{c.name}</b><div className="muted">{c.phone}</div>{c.address && <div className="text-sm muted mt-1">Address: {c.address}</div>}</div>)}</div>
        </>}
      </section>
    </div>
    {tab === "new" && <div className="fixed bottom-0 left-0 right-0 z-40 border-t bg-white/95 backdrop-blur shadow-[0_-6px_24px_rgba(0,0,0,.10)] px-4 py-3">
      <div className="max-w-5xl mx-auto flex items-center justify-between gap-4">
        <div><div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Order total · {cart.length} item(s)</div><div className="text-2xl font-extrabold text-[#bd2634]">{money(total)}</div></div>
        <button className="btn btn-primary min-w-40" onClick={() => void saveOrder()}>Save & WhatsApp</button>
      </div>
    </div>}
    <footer className="text-center text-sm muted py-6">Gruham internal order & dispatch workspace</footer>
  </main>;
}
