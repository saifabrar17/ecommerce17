import { PrismaClient, FulfillmentMode, InventoryUnitStatus } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

type SpecDef = {
  group: string;
  keyName: string;
  sortOrder: number;
};

type VariantSeed = {
  sku: string;
  label: string;
  attributes: Record<string, string>;
  priceOverride?: number;
  stockQty: number;
  preBookLimit?: number;
  requiresSerial: boolean;
  warrantyMonths: number;
  costRmb: number;
  exchangeRate: number;
  shippingCostBdt: number;
  otherCostBdt: number;
  serials?: string[];
};

type ProductSeed = {
  name: string;
  slug: string;
  productCode: string;
  brandSlug: string;
  categorySlug: string;
  regularPrice: number;
  salePrice?: number;
  keyFeatures: string[];
  description: string;
  warrantyInfo: string;
  authenticityNote: string;
  fulfillmentMode: FulfillmentMode;
  preBookEtaText?: string;
  isFeatured?: boolean;
  variants: VariantSeed[];
  specs: Record<string, string>;
};

async function main() {
  console.log("Seeding Buynify database...");

  // 1. Users: 1 Admin + 5 Customers
  const adminPasswordHash = await bcrypt.hash("Admin1234!", 12);
  const customerPasswordHash = await bcrypt.hash("Customer1234!", 12);

  await prisma.user.upsert({
    where: { email: "admin@buynify.com" },
    update: {
      name: "Buynify Admin",
      passwordHash: adminPasswordHash,
      role: "ADMIN",
      phone: "01700000000",
    },
    create: {
      name: "Buynify Admin",
      email: "admin@buynify.com",
      passwordHash: adminPasswordHash,
      role: "ADMIN",
      phone: "01700000000",
    },
  });

  const customers = [
    { name: "Tariqul Islam", email: "customer1@buynify.com", phone: "01711111111" },
    { name: "Nusrat Jahan", email: "customer2@buynify.com", phone: "01822222222" },
    { name: "Mahmudul Hasan", email: "customer3@buynify.com", phone: "01933333333" },
    { name: "Farhana Akter", email: "customer4@buynify.com", phone: "01644444444" },
    { name: "Rakibul Chowdhury", email: "customer5@buynify.com", phone: "01555555555" },
  ];

  for (const c of customers) {
    await prisma.user.upsert({
      where: { email: c.email },
      update: {
        name: c.name,
        phone: c.phone,
        passwordHash: customerPasswordHash,
        role: "CUSTOMER",
      },
      create: {
        name: c.name,
        email: c.email,
        phone: c.phone,
        passwordHash: customerPasswordHash,
        role: "CUSTOMER",
      },
    });
  }

  // 2. Categories + CategorySpecTemplate
  const categoryData: Array<{
    name: string;
    slug: string;
    specs: SpecDef[];
  }> = [
    {
      name: "Mobile Phones",
      slug: "mobile-phones",
      specs: [
        { group: "Display", keyName: "Screen Size", sortOrder: 1 },
        { group: "Display", keyName: "Panel Type", sortOrder: 2 },
        { group: "Performance", keyName: "Chipset", sortOrder: 3 },
        { group: "Performance", keyName: "RAM & Storage", sortOrder: 4 },
        { group: "Camera", keyName: "Main Camera", sortOrder: 5 },
        { group: "Battery", keyName: "Battery & Charging", sortOrder: 6 },
        { group: "Software", keyName: "ROM / Region", sortOrder: 7 },
      ],
    },
    {
      name: "Speakers",
      slug: "speakers",
      specs: [
        { group: "Audio", keyName: "Output Power", sortOrder: 1 },
        { group: "Audio", keyName: "Driver Configuration", sortOrder: 2 },
        { group: "Connectivity", keyName: "Bluetooth Version", sortOrder: 3 },
        { group: "Battery", keyName: "Playtime", sortOrder: 4 },
        { group: "Durability", keyName: "Water Resistance", sortOrder: 5 },
      ],
    },
    {
      name: "TWS",
      slug: "tws",
      specs: [
        { group: "Audio", keyName: "Driver Size", sortOrder: 1 },
        { group: "Audio", keyName: "ANC Support", sortOrder: 2 },
        { group: "Connectivity", keyName: "Bluetooth & Codecs", sortOrder: 3 },
        { group: "Battery", keyName: "Total Playtime", sortOrder: 4 },
        { group: "Durability", keyName: "IP Rating", sortOrder: 5 },
      ],
    },
    {
      name: "Smart Watches",
      slug: "smart-watches",
      specs: [
        { group: "Display", keyName: "Display", sortOrder: 1 },
        { group: "Health & Fitness", keyName: "Sensors", sortOrder: 2 },
        { group: "Connectivity", keyName: "Bluetooth Calling", sortOrder: 3 },
        { group: "Battery", keyName: "Battery Life", sortOrder: 4 },
        { group: "Durability", keyName: "Water Resistance", sortOrder: 5 },
      ],
    },
    {
      name: "Charger & Cable Combos",
      slug: "charger-cable-combos",
      specs: [
        { group: "Power", keyName: "Max Output", sortOrder: 1 },
        { group: "Power", keyName: "Ports", sortOrder: 2 },
        { group: "Power", keyName: "GaN Technology", sortOrder: 3 },
        { group: "Cable", keyName: "Included Cable", sortOrder: 4 },
        { group: "Compatibility", keyName: "Fast Charge Protocols", sortOrder: 5 },
      ],
    },
  ];

  const categoryMap = new Map<string, string>();
  const templateMap = new Map<string, Map<string, string>>();

  for (const cat of categoryData) {
    const record = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name, isActive: true },
      create: { name: cat.name, slug: cat.slug, isActive: true },
    });
    categoryMap.set(cat.slug, record.id);

    const catTemplates = new Map<string, string>();
    for (const s of cat.specs) {
      const tpl = await prisma.categorySpecTemplate.upsert({
        where: {
          categoryId_group_keyName: {
            categoryId: record.id,
            group: s.group,
            keyName: s.keyName,
          },
        },
        update: { sortOrder: s.sortOrder },
        create: {
          categoryId: record.id,
          group: s.group,
          keyName: s.keyName,
          sortOrder: s.sortOrder,
        },
      });
      catTemplates.set(s.keyName, tpl.id);
    }
    templateMap.set(cat.slug, catTemplates);
  }

  // 3. Brands
  const brandData = [
    { name: "Xiaomi", slug: "xiaomi" },
    { name: "OnePlus", slug: "oneplus" },
    { name: "Samsung", slug: "samsung" },
    { name: "CMF by Nothing", slug: "cmf" },
    { name: "JBL", slug: "jbl" },
    { name: "Soundcore", slug: "soundcore" },
    { name: "Amazfit", slug: "amazfit" },
    { name: "Haylou", slug: "haylou" },
    { name: "Anker", slug: "anker" },
    { name: "Ugreen", slug: "ugreen" },
  ];

  const brandMap = new Map<string, string>();
  for (const b of brandData) {
    const record = await prisma.brand.upsert({
      where: { slug: b.slug },
      update: { name: b.name },
      create: { name: b.name, slug: b.slug },
    });
    brandMap.set(b.slug, record.id);
  }

  // 4. 15 Tech Products (5 Phones, 2 Speakers, 2 TWS, 3 Smart Watches, 3 Charger & Cable Combos)
  const products: ProductSeed[] = [
    // --- 5 Mobile Phones ---
    {
      name: "Redmi Note 14 Pro 5G",
      slug: "redmi-note-14-pro-5g",
      productCode: "BNF-PHN-001",
      brandSlug: "xiaomi",
      categorySlug: "mobile-phones",
      regularPrice: 34500,
      salePrice: 32900,
      keyFeatures: [
        "6.67-inch 1.5K Curved AMOLED 120Hz display",
        "MediaTek Dimensity 7300-Ultra 5G processor",
        "50MP Sony LYT-600 OIS primary camera",
        "5500mAh battery with 45W turbo charging",
        "IP68 dust & water resistance",
      ],
      description:
        "Imported Xiaomi Redmi Note 14 Pro 5G with factory-sealed box and verified IMEI.",
      warrantyInfo: "12 Months Buynify Replacement & Service Warranty",
      authenticityNote: "100% Authentic Global/CN Sealed Import — IMEI verified before dispatch.",
      fulfillmentMode: "IN_STOCK",
      isFeatured: true,
      variants: [
        {
          sku: "RN14P-BLK-8-256",
          label: "Midnight Black / 8GB+256GB (Global)",
          attributes: { color: "Midnight Black", ramStorage: "8GB+256GB", region: "Global" },
          stockQty: 4,
          requiresSerial: true,
          warrantyMonths: 12,
          costRmb: 1550,
          exchangeRate: 17.0,
          shippingCostBdt: 1200,
          otherCostBdt: 500,
          serials: ["864210061001001", "864210061001002", "864210061001003", "864210061001004"],
        },
        {
          sku: "RN14P-PUR-12-512",
          label: "Lavender Purple / 12GB+512GB (Global)",
          attributes: { color: "Lavender Purple", ramStorage: "12GB+512GB", region: "Global" },
          priceOverride: 36900,
          stockQty: 2,
          requiresSerial: true,
          warrantyMonths: 12,
          costRmb: 1750,
          exchangeRate: 17.0,
          shippingCostBdt: 1200,
          otherCostBdt: 500,
          serials: ["864210061002001", "864210061002002"],
        },
      ],
      specs: {
        "Screen Size": "6.67 inch",
        "Panel Type": "1.5K Curved AMOLED, 120Hz",
        Chipset: "Dimensity 7300-Ultra (4nm)",
        "RAM & Storage": "8GB+256GB / 12GB+512GB",
        "Main Camera": "50MP OIS + 8MP Ultrawide",
        "Battery & Charging": "5500mAh, 45W Fast Charge",
        "ROM / Region": "Global Official ROM",
      },
    },
    {
      name: "OnePlus Ace 3V (CN OxygenOS Flashable)",
      slug: "oneplus-ace-3v",
      productCode: "BNF-PHN-002",
      brandSlug: "oneplus",
      categorySlug: "mobile-phones",
      regularPrice: 36500,
      salePrice: 34900,
      keyFeatures: [
        "Snapdragon 7+ Gen 3 flagship-grade chipset",
        "6.74-inch 1.5K 120Hz AMOLED flat display",
        "5500mAh battery with 100W SuperVOOC charger in box",
        "50MP Sony IMX882 OIS camera",
      ],
      description:
        "Direct China batch import of the OnePlus Ace 3V, famed for Snapdragon 7+ Gen 3 performance and 100W charging.",
      warrantyInfo: "12 Months Service Warranty (7 Days Replacement)",
      authenticityNote: "Direct Shenzhen wholesaler batch, sealed box.",
      fulfillmentMode: "IN_STOCK",
      isFeatured: true,
      variants: [
        {
          sku: "OPACE3V-GRY-12-256",
          label: "Titanium Gray / 12GB+256GB (CN)",
          attributes: { color: "Titanium Gray", ramStorage: "12GB+256GB", region: "CN" },
          stockQty: 3,
          requiresSerial: true,
          warrantyMonths: 12,
          costRmb: 1680,
          exchangeRate: 17.0,
          shippingCostBdt: 1250,
          otherCostBdt: 500,
          serials: ["869102072001001", "869102072001002", "869102072001003"],
        },
      ],
      specs: {
        "Screen Size": "6.74 inch",
        "Panel Type": "1.5K AMOLED, 120Hz",
        Chipset: "Snapdragon 7+ Gen 3 (4nm)",
        "RAM & Storage": "12GB+256GB",
        "Main Camera": "50MP Sony IMX882 OIS",
        "Battery & Charging": "5500mAh, 100W SuperVOOC",
        "ROM / Region": "China ColorOS (Play Store Ready)",
      },
    },
    {
      name: "Samsung Galaxy A55 5G",
      slug: "samsung-galaxy-a55-5g",
      productCode: "BNF-PHN-003",
      brandSlug: "samsung",
      categorySlug: "mobile-phones",
      regularPrice: 43500,
      salePrice: 41500,
      keyFeatures: [
        "6.6-inch Super AMOLED 120Hz Vision Booster display",
        "Exynos 1480 with Xclipse GPU & Knox security",
        "Metal frame with Gorilla Glass Victus+",
        "50MP OIS main + 32MP selfie camera",
      ],
      description:
        "Official-grade international variant Samsung Galaxy A55 5G available for incoming air-cargo pre-book.",
      warrantyInfo: "12 Months Buynify Service Warranty",
      authenticityNote: "Verified international batch with intact factory seal.",
      fulfillmentMode: "PRE_BOOK",
      preBookEtaText: "10–15 Days (Air Cargo)",
      variants: [
        {
          sku: "SGA55-NVY-8-256",
          label: "Awesome Navy / 8GB+256GB (Global)",
          attributes: { color: "Awesome Navy", ramStorage: "8GB+256GB", region: "Global" },
          stockQty: 0,
          preBookLimit: 10,
          requiresSerial: true,
          warrantyMonths: 12,
          costRmb: 1980,
          exchangeRate: 17.0,
          shippingCostBdt: 1300,
          otherCostBdt: 500,
          serials: ["358910083001001"],
        },
      ],
      specs: {
        "Screen Size": "6.6 inch",
        "Panel Type": "Super AMOLED, 120Hz",
        Chipset: "Exynos 1480 (4nm)",
        "RAM & Storage": "8GB+256GB",
        "Main Camera": "50MP OIS + 12MP Ultrawide",
        "Battery & Charging": "5000mAh, 25W Fast Charge",
        "ROM / Region": "Global One UI",
      },
    },
    {
      name: "CMF Phone 1 by Nothing",
      slug: "cmf-phone-1",
      productCode: "BNF-PHN-004",
      brandSlug: "cmf",
      categorySlug: "mobile-phones",
      regularPrice: 25900,
      salePrice: 24500,
      keyFeatures: [
        "Modular replaceable back cover & accessory point",
        "6.67-inch Super AMOLED 120Hz LTPS display",
        "MediaTek Dimensity 7300 5G chipset",
        "Clean Nothing OS 2.6 experience",
      ],
      description:
        "Unique modular design smartphone from CMF by Nothing with clean Android experience.",
      warrantyInfo: "12 Months Service Warranty",
      authenticityNote: "100% Authentic Global Unit.",
      fulfillmentMode: "IN_STOCK",
      variants: [
        {
          sku: "CMFP1-ORG-8-128",
          label: "Orange / 8GB+128GB (Global)",
          attributes: { color: "Orange", ramStorage: "8GB+128GB", region: "Global" },
          stockQty: 2,
          requiresSerial: true,
          warrantyMonths: 12,
          costRmb: 1180,
          exchangeRate: 17.0,
          shippingCostBdt: 1000,
          otherCostBdt: 400,
          serials: ["867500094001001", "867500094001002"],
        },
      ],
      specs: {
        "Screen Size": "6.67 inch",
        "Panel Type": "Super AMOLED, 120Hz",
        Chipset: "Dimensity 7300 (4nm)",
        "RAM & Storage": "8GB+128GB",
        "Main Camera": "50MP Sony Sensor",
        "Battery & Charging": "5000mAh, 33W Fast Charge",
        "ROM / Region": "Global Nothing OS",
      },
    },
    {
      name: "Xiaomi 14T 5G Leica Edition",
      slug: "xiaomi-14t-5g",
      productCode: "BNF-PHN-005",
      brandSlug: "xiaomi",
      categorySlug: "mobile-phones",
      regularPrice: 56000,
      keyFeatures: [
        "Leica Summilux optical lens triple camera system",
        "144Hz 1.5K AI display with 4000 nits peak brightness",
        "MediaTek Dimensity 8300-Ultra",
        "67W HyperCharge + IP68 rating",
      ],
      description:
        "Flagship photography experience co-engineered with Leica. Currently awaiting next restock batch.",
      warrantyInfo: "12 Months Official/Buynify Service Warranty",
      authenticityNote: "100% Authentic Global Retail Box.",
      fulfillmentMode: "OUT_OF_STOCK",
      variants: [
        {
          sku: "XM14T-TIT-12-256",
          label: "Titan Gray / 12GB+256GB (Global)",
          attributes: { color: "Titan Gray", ramStorage: "12GB+256GB", region: "Global" },
          stockQty: 0,
          requiresSerial: true,
          warrantyMonths: 12,
          costRmb: 2700,
          exchangeRate: 17.0,
          shippingCostBdt: 1400,
          otherCostBdt: 600,
        },
      ],
      specs: {
        "Screen Size": "6.67 inch",
        "Panel Type": "1.5K AMOLED, 144Hz",
        Chipset: "Dimensity 8300-Ultra (4nm)",
        "RAM & Storage": "12GB+256GB",
        "Main Camera": "50MP Leica + 50MP Telephoto + 12MP Ultrawide",
        "Battery & Charging": "5000mAh, 67W HyperCharge",
        "ROM / Region": "Global HyperOS",
      },
    },

    // --- 2 Speakers ---
    {
      name: "Soundcore Motion 300 Wireless Hi-Res Speaker",
      slug: "soundcore-motion-300",
      productCode: "BNF-SPK-001",
      brandSlug: "soundcore",
      categorySlug: "speakers",
      regularPrice: 8900,
      salePrice: 8200,
      keyFeatures: [
        "30W stereo sound with SmartTune adaptive EQ",
        "Hi-Res Wireless Audio with LDAC support",
        "13-hour battery life with USB-C charging",
        "IPX7 waterproof portable design",
      ],
      description:
        "Compact yet powerful portable Bluetooth speaker by Anker Soundcore with LDAC Hi-Res audio.",
      warrantyInfo: "6 Months Replacement Warranty",
      authenticityNote: "Official Soundcore China/Global batch with serial verification.",
      fulfillmentMode: "IN_STOCK",
      isFeatured: true,
      variants: [
        {
          sku: "SC-M300-BLK",
          label: "Mirage Black",
          attributes: { color: "Mirage Black" },
          stockQty: 8,
          requiresSerial: false,
          warrantyMonths: 6,
          costRmb: 340,
          exchangeRate: 17.0,
          shippingCostBdt: 450,
          otherCostBdt: 150,
        },
      ],
      specs: {
        "Output Power": "30W Stereo",
        "Driver Configuration": "Dual Full-Range Drivers",
        "Bluetooth Version": "Bluetooth 5.3 (LDAC)",
        Playtime: "Up to 13 Hours",
        "Water Resistance": "IPX7 Waterproof",
      },
    },
    {
      name: "JBL Flip 6 Portable Waterproof Speaker",
      slug: "jbl-flip-6",
      productCode: "BNF-SPK-002",
      brandSlug: "jbl",
      categorySlug: "speakers",
      regularPrice: 12500,
      salePrice: 11800,
      keyFeatures: [
        "2-way speaker system with separate tweeter & racetrack woofer",
        "IP67 waterproof and dustproof build",
        "12 hours of playtime on a single charge",
        "PartyBoost compatible for stereo pairing",
      ],
      description:
        "Iconic JBL Flip 6 portable Bluetooth speaker with bold bass and crisp highs.",
      warrantyInfo: "6 Months Buynify Warranty",
      authenticityNote: "100% Genuine JBL — verifiable via JBL Portable app.",
      fulfillmentMode: "PRE_BOOK",
      preBookEtaText: "12–16 Days (Air Cargo)",
      variants: [
        {
          sku: "JBL-FLIP6-SQUAD",
          label: "Squad Camo",
          attributes: { color: "Squad Camo" },
          stockQty: 0,
          preBookLimit: 15,
          requiresSerial: false,
          warrantyMonths: 6,
          costRmb: 510,
          exchangeRate: 17.0,
          shippingCostBdt: 550,
          otherCostBdt: 200,
        },
      ],
      specs: {
        "Output Power": "30W RMS (20W Woofer + 10W Tweeter)",
        "Driver Configuration": "2-Way + Dual Passive Radiators",
        "Bluetooth Version": "Bluetooth 5.1",
        Playtime: "Up to 12 Hours",
        "Water Resistance": "IP67 Waterproof & Dustproof",
      },
    },

    // --- 2 TWS Earbuds ---
    {
      name: "Soundcore Liberty 4 NC",
      slug: "soundcore-liberty-4-nc",
      productCode: "BNF-TWS-001",
      brandSlug: "soundcore",
      categorySlug: "tws",
      regularPrice: 7900,
      salePrice: 7250,
      keyFeatures: [
        "Adaptive ANC 2.0 reduces noise by up to 98.5%",
        "11mm custom-tuned drivers with LDAC Hi-Res",
        "50 hours total playtime (10h earbuds + 40h case)",
        "Wireless charging + 6-mic AI clear calls",
      ],
      description:
        "Best-in-class ANC earbuds in the sub-8000 BDT segment from Anker Soundcore.",
      warrantyInfo: "6 Months Replacement Warranty",
      authenticityNote: "Official Soundcore sealed retail pack.",
      fulfillmentMode: "IN_STOCK",
      isFeatured: true,
      variants: [
        {
          sku: "SC-L4NC-BLK",
          label: "Velvet Black",
          attributes: { color: "Velvet Black" },
          stockQty: 12,
          requiresSerial: false,
          warrantyMonths: 6,
          costRmb: 295,
          exchangeRate: 17.0,
          shippingCostBdt: 300,
          otherCostBdt: 100,
        },
        {
          sku: "SC-L4NC-NVY",
          label: "Navy Blue",
          attributes: { color: "Navy Blue" },
          stockQty: 6,
          requiresSerial: false,
          warrantyMonths: 6,
          costRmb: 295,
          exchangeRate: 17.0,
          shippingCostBdt: 300,
          otherCostBdt: 100,
        },
      ],
      specs: {
        "Driver Size": "11mm Dynamic",
        "ANC Support": "Adaptive ANC 2.0 (Up to 98.5%)",
        "Bluetooth & Codecs": "Bluetooth 5.3, LDAC, AAC, SBC",
        "Total Playtime": "50 Hours (10h + 40h)",
        "IP Rating": "IPX4",
      },
    },
    {
      name: "CMF Buds Pro 2",
      slug: "cmf-buds-pro-2",
      productCode: "BNF-TWS-002",
      brandSlug: "cmf",
      categorySlug: "tws",
      regularPrice: 5400,
      salePrice: 4950,
      keyFeatures: [
        "Customizable Smart Dial on charging case",
        "50dB Hybrid Active Noise Cancellation",
        "Dual drivers (11mm bass + 6mm tweeter) with LDAC",
        "43 hours total battery life",
      ],
      description:
        "Feature-packed TWS earbuds with tactile Smart Dial volume/playback control on the case.",
      warrantyInfo: "6 Months Service Warranty",
      authenticityNote: "100% Authentic CMF by Nothing retail box.",
      fulfillmentMode: "IN_STOCK",
      variants: [
        {
          sku: "CMF-BP2-DGRY",
          label: "Dark Grey",
          attributes: { color: "Dark Grey" },
          stockQty: 9,
          requiresSerial: false,
          warrantyMonths: 6,
          costRmb: 205,
          exchangeRate: 17.0,
          shippingCostBdt: 250,
          otherCostBdt: 100,
        },
      ],
      specs: {
        "Driver Size": "11mm Woofer + 6mm Tweeter",
        "ANC Support": "50dB Hybrid ANC",
        "Bluetooth & Codecs": "Bluetooth 5.3, LDAC",
        "Total Playtime": "43 Hours",
        "IP Rating": "IP55",
      },
    },

    // --- 3 Smart Watches ---
    {
      name: "Amazfit Bip 5 Unity",
      slug: "amazfit-bip-5-unity",
      productCode: "BNF-WCH-001",
      brandSlug: "amazfit",
      categorySlug: "smart-watches",
      regularPrice: 6800,
      salePrice: 6290,
      keyFeatures: [
        "1.91-inch large HD display with stainless steel middle frame",
        "Bluetooth phone calling & Alexa built-in",
        "120+ sports modes & 24/7 heart rate / SpO2",
        "Up to 11 days typical battery life",
      ],
      description:
        "Lightweight everyday smartwatch with stainless steel bezel and Zepp OS ecosystem.",
      warrantyInfo: "6 Months Buynify Warranty",
      authenticityNote: "Official Amazfit Global/CN retail unit.",
      fulfillmentMode: "IN_STOCK",
      variants: [
        {
          sku: "AMZ-BIP5U-CHR",
          label: "Charcoal",
          attributes: { color: "Charcoal" },
          stockQty: 7,
          requiresSerial: false,
          warrantyMonths: 6,
          costRmb: 255,
          exchangeRate: 17.0,
          shippingCostBdt: 300,
          otherCostBdt: 100,
        },
      ],
      specs: {
        Display: "1.91 inch TFT LCD",
        Sensors: "BioTracker PPG (HR, SpO2, Stress)",
        "Bluetooth Calling": "Yes (Built-in Mic & Speaker)",
        "Battery Life": "Up to 11 Days",
        "Water Resistance": "IP68",
      },
    },
    {
      name: "CMF Watch Pro 2",
      slug: "cmf-watch-pro-2",
      productCode: "BNF-WCH-002",
      brandSlug: "cmf",
      categorySlug: "smart-watches",
      regularPrice: 7200,
      salePrice: 6750,
      keyFeatures: [
        "Interchangeable bezel design with aluminum alloy body",
        "1.32-inch AMOLED auto-brightness display",
        "Built-in multi-system GPS + Bluetooth calling",
        "11 days battery life",
      ],
      description:
        "Minimalist round AMOLED smartwatch with swappable bezels and built-in GPS.",
      warrantyInfo: "6 Months Service Warranty",
      authenticityNote: "100% Authentic CMF Global Box.",
      fulfillmentMode: "PRE_BOOK",
      preBookEtaText: "10–14 Days (Air Cargo)",
      variants: [
        {
          sku: "CMF-WP2-ASH",
          label: "Ash Grey (Curved Bezel)",
          attributes: { color: "Ash Grey" },
          stockQty: 0,
          preBookLimit: 12,
          requiresSerial: false,
          warrantyMonths: 6,
          costRmb: 280,
          exchangeRate: 17.0,
          shippingCostBdt: 300,
          otherCostBdt: 100,
        },
      ],
      specs: {
        Display: "1.32 inch AMOLED (466x466)",
        Sensors: "Heart Rate, SpO2, Built-in GPS",
        "Bluetooth Calling": "Yes with AI Noise Reduction",
        "Battery Life": "Up to 11 Days",
        "Water Resistance": "IP68",
      },
    },
    {
      name: "Haylou Solar Pro AMOLED",
      slug: "haylou-solar-pro",
      productCode: "BNF-WCH-003",
      brandSlug: "haylou",
      categorySlug: "smart-watches",
      regularPrice: 4400,
      salePrice: 3990,
      keyFeatures: [
        "1.43-inch 466x466 AMOLED Always-On Display",
        "Military-grade durability & 2ATM water resistance",
        "Bluetooth calling + SOS emergency call",
        "Up to 7 days daily battery life",
      ],
      description:
        "High-value AMOLED smartwatch with rugged metal casing and crisp Always-On Display.",
      warrantyInfo: "6 Months Replacement Warranty",
      authenticityNote: "Direct Haylou China factory batch.",
      fulfillmentMode: "OUT_OF_STOCK",
      variants: [
        {
          sku: "HYL-SOLARP-BLK",
          label: "Obsidian Black",
          attributes: { color: "Obsidian Black" },
          stockQty: 0,
          requiresSerial: false,
          warrantyMonths: 6,
          costRmb: 165,
          exchangeRate: 17.0,
          shippingCostBdt: 250,
          otherCostBdt: 100,
        },
      ],
      specs: {
        Display: "1.43 inch AMOLED AOD",
        Sensors: "Heart Rate, SpO2, Sleep",
        "Bluetooth Calling": "Yes",
        "Battery Life": "7 Days Typical",
        "Water Resistance": "2ATM",
      },
    },

    // --- 3 Charger & Cable Combos (Anker / Ugreen) ---
    {
      name: "Anker Nano II 65W GaN 3-Port Charger + 100W USB-C Cable Combo",
      slug: "anker-nano-ii-65w-combo",
      productCode: "BNF-CHG-001",
      brandSlug: "anker",
      categorySlug: "charger-cable-combos",
      regularPrice: 4600,
      salePrice: 4250,
      keyFeatures: [
        "65W GaN II compact charger (2x USB-C + 1x USB-A)",
        "Includes Anker 333 100W 6ft braided USB-C to USB-C cable",
        "Charges MacBook Air, iPad, iPhone & Android simultaneously",
        "ActiveShield 2.0 temperature monitoring",
      ],
      description:
        "Complete fast-charging bundle pairing the Anker 735 Nano II 65W GaN charger with an Anker 100W braided cable.",
      warrantyInfo: "12 Months Anker Official/Buynify Replacement Warranty",
      authenticityNote: "100% Authentic Anker with scratch-off security code.",
      fulfillmentMode: "IN_STOCK",
      isFeatured: true,
      variants: [
        {
          sku: "ANK-N2-65W-COMBO-BLK",
          label: "Black (US/Foldable Pin + 6ft 100W Cable)",
          attributes: { color: "Black", plug: "US Foldable" },
          stockQty: 15,
          requiresSerial: false,
          warrantyMonths: 12,
          costRmb: 175,
          exchangeRate: 17.0,
          shippingCostBdt: 200,
          otherCostBdt: 80,
        },
      ],
      specs: {
        "Max Output": "65W Total",
        Ports: "2x USB-C, 1x USB-A",
        "GaN Technology": "Anker GaN II",
        "Included Cable": "Anker 100W USB-C to USB-C (1.8m)",
        "Fast Charge Protocols": "PD 3.0, PPS, QC 3.0",
      },
    },
    {
      name: "Ugreen Nexode 30W GaN Mini Charger + 60W Braided Cable Combo",
      slug: "ugreen-nexode-30w-combo",
      productCode: "BNF-CHG-002",
      brandSlug: "ugreen",
      categorySlug: "charger-cable-combos",
      regularPrice: 1950,
      salePrice: 1750,
      keyFeatures: [
        "Ultra-compact 30W GaN USB-C PD fast charger",
        "Includes Ugreen 60W PD 1m nylon-braided USB-C cable",
        "Supports iPhone 15/16 fast charge & Samsung 25W PPS",
        "Multi-layer surge and short-circuit protection",
      ],
      description:
        "Pocket-sized Ugreen Nexode 30W GaN adapter paired with a durable 60W braided USB-C cable.",
      warrantyInfo: "6 Months Replacement Warranty",
      authenticityNote: "Genuine Ugreen retail packaging.",
      fulfillmentMode: "IN_STOCK",
      variants: [
        {
          sku: "UGR-NX30-COMBO-GRY",
          label: "Space Gray (1m 60W Cable)",
          attributes: { color: "Space Gray", cableLength: "1m" },
          stockQty: 22,
          requiresSerial: false,
          warrantyMonths: 6,
          costRmb: 68,
          exchangeRate: 17.0,
          shippingCostBdt: 150,
          otherCostBdt: 50,
        },
      ],
      specs: {
        "Max Output": "30W",
        Ports: "1x USB-C",
        "GaN Technology": "Yes (GaNFast)",
        "Included Cable": "Ugreen 60W USB-C to USB-C (1m)",
        "Fast Charge Protocols": "PD 3.0, PPS, QC 4.0+",
      },
    },
    {
      name: "Ugreen Nexode Pro 100W 3-Port GaN + 100W Display Cable Combo",
      slug: "ugreen-nexode-pro-100w-combo",
      productCode: "BNF-CHG-003",
      brandSlug: "ugreen",
      categorySlug: "charger-cable-combos",
      regularPrice: 5900,
      salePrice: 5490,
      keyFeatures: [
        "100W GaNInfinity high-efficiency 3-port charger",
        "Includes Ugreen 100W USB-C cable (2m)",
        "Powers MacBook Pro 16-inch + Phone simultaneously",
        "Slim travel-friendly design",
      ],
      description:
        "High-wattage laptop and multi-device charging combo from Ugreen Nexode Pro series.",
      warrantyInfo: "12 Months Replacement Warranty",
      authenticityNote: "Official Ugreen China flagship batch.",
      fulfillmentMode: "PRE_BOOK",
      preBookEtaText: "10–15 Days (Air Cargo)",
      variants: [
        {
          sku: "UGR-NXP100-COMBO-GRY",
          label: "Space Gray (2m 100W Cable)",
          attributes: { color: "Space Gray", cableLength: "2m" },
          stockQty: 0,
          preBookLimit: 10,
          requiresSerial: false,
          warrantyMonths: 12,
          costRmb: 235,
          exchangeRate: 17.0,
          shippingCostBdt: 250,
          otherCostBdt: 100,
        },
      ],
      specs: {
        "Max Output": "100W",
        Ports: "2x USB-C, 1x USB-A",
        "GaN Technology": "GaNInfinity",
        "Included Cable": "Ugreen 100W USB-C to USB-C (2m)",
        "Fast Charge Protocols": "PD 3.0, PPS, QC 4.0, SCP",
      },
    },
  ];

  for (const p of products) {
    const brandId = brandMap.get(p.brandSlug);
    const categoryId = categoryMap.get(p.categorySlug);
    const catTemplates = templateMap.get(p.categorySlug);

    if (!brandId || !categoryId || !catTemplates) {
      throw new Error(`Missing brand or category for product ${p.slug}`);
    }

    const product = await prisma.product.upsert({
      where: { slug: p.slug },
      update: {
        name: p.name,
        productCode: p.productCode,
        brandId,
        categoryId,
        regularPrice: p.regularPrice,
        salePrice: p.salePrice ?? null,
        keyFeatures: p.keyFeatures,
        description: p.description,
        warrantyInfo: p.warrantyInfo,
        authenticityNote: p.authenticityNote,
        fulfillmentMode: p.fulfillmentMode,
        preBookEtaText: p.preBookEtaText ?? null,
        isPublished: true,
        isFeatured: p.isFeatured ?? false,
      },
      create: {
        name: p.name,
        slug: p.slug,
        productCode: p.productCode,
        brandId,
        categoryId,
        regularPrice: p.regularPrice,
        salePrice: p.salePrice ?? null,
        keyFeatures: p.keyFeatures,
        description: p.description,
        warrantyInfo: p.warrantyInfo,
        authenticityNote: p.authenticityNote,
        fulfillmentMode: p.fulfillmentMode,
        preBookEtaText: p.preBookEtaText ?? null,
        isPublished: true,
        isFeatured: p.isFeatured ?? false,
      },
    });

    for (const v of p.variants) {
      const variant = await prisma.productVariant.upsert({
        where: { sku: v.sku },
        update: {
          productId: product.id,
          label: v.label,
          attributes: v.attributes,
          priceOverride: v.priceOverride ?? null,
          stockQty: v.stockQty,
          preBookLimit: v.preBookLimit ?? null,
          requiresSerial: v.requiresSerial,
          warrantyMonths: v.warrantyMonths,
          costRmb: v.costRmb,
          exchangeRate: v.exchangeRate,
          shippingCostBdt: v.shippingCostBdt,
          otherCostBdt: v.otherCostBdt,
        },
        create: {
          productId: product.id,
          sku: v.sku,
          label: v.label,
          attributes: v.attributes,
          priceOverride: v.priceOverride ?? null,
          stockQty: v.stockQty,
          preBookLimit: v.preBookLimit ?? null,
          requiresSerial: v.requiresSerial,
          warrantyMonths: v.warrantyMonths,
          costRmb: v.costRmb,
          exchangeRate: v.exchangeRate,
          shippingCostBdt: v.shippingCostBdt,
          otherCostBdt: v.otherCostBdt,
        },
      });

      if (v.serials && v.serials.length > 0) {
        for (const imeiOrSerial of v.serials) {
          await prisma.inventoryUnit.upsert({
            where: { imeiOrSerial },
            update: {
              variantId: variant.id,
              status: InventoryUnitStatus.IN_STOCK,
            },
            create: {
              variantId: variant.id,
              imeiOrSerial,
              status: InventoryUnitStatus.IN_STOCK,
            },
          });
        }
      }
    }

    for (const [keyName, value] of Object.entries(p.specs)) {
      const templateId = catTemplates.get(keyName);
      if (!templateId) continue;

      await prisma.productSpecValue.upsert({
        where: {
          productId_templateId: {
            productId: product.id,
            templateId,
          },
        },
        update: { value },
        create: {
          productId: product.id,
          templateId,
          value,
        },
      });
    }
  }

  console.log("Seed completed: 1 admin, 5 customers, 5 categories, 10 brands, 15 products.");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
