import type { FulfillmentMode, MediaType } from "@prisma/client";

export interface PublicMedia {
  id: string;
  type: MediaType;
  url: string;
  isPrimary: boolean;
  sortOrder: number;
}

export interface PublicVariant {
  id: string;
  sku: string;
  label: string;
  attributes: Record<string, string> | null;
  priceOverride: number | null;
  stockQty: number;
  preBookLimit: number | null;
  warrantyMonths: number;
}

export interface PublicProductCard {
  id: string;
  name: string;
  slug: string;
  productCode: string;
  brand: {
    id: string;
    name: string;
    slug: string;
  };
  category: {
    id: string;
    name: string;
    slug: string;
  };
  regularPrice: number;
  salePrice: number | null;
  fulfillmentMode: FulfillmentMode;
  preBookEtaText: string | null;
  isFeatured: boolean;
  primaryImageUrl: string | null;
}

export interface PublicCategoryCard {
  id: string;
  name: string;
  slug: string;
  imageUrl: string | null;
  productCount: number;
}

export interface PublicBrandOption {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  productCount: number;
}

export interface PublicCampaignBanner {
  id: string;
  title: string;
  subtitle: string | null;
  imageUrl: string;
  ctaText: string | null;
  ctaLink: string | null;
}

export interface PublicSpecRow {
  templateId: string;
  group: string;
  keyName: string;
  sortOrder: number;
  value: string;
}

export interface PublicReview {
  id: string;
  rating: number;
  comment: string;
  createdAt: string;
  authorName: string;
  verifiedPurchase: boolean;
}

export interface PublicQuestion {
  id: string;
  question: string;
  answer: string | null;
  answeredAt: string | null;
  createdAt: string;
  authorName: string;
}

export interface PublicProductDetail {
  id: string;
  name: string;
  slug: string;
  productCode: string;
  brand: {
    id: string;
    name: string;
    slug: string;
    logoUrl: string | null;
  };
  category: {
    id: string;
    name: string;
    slug: string;
  };
  regularPrice: number;
  salePrice: number | null;
  keyFeatures: string[];
  description: string;
  warrantyInfo: string | null;
  authenticityNote: string | null;
  fulfillmentMode: FulfillmentMode;
  preBookEtaText: string | null;
  isFeatured: boolean;
  media: PublicMedia[];
  variants: PublicVariant[];
  specs: PublicSpecRow[];
  reviews: PublicReview[];
  questions: PublicQuestion[];
  reviewSummary: {
    count: number;
    average: number;
    distribution: Record<1 | 2 | 3 | 4 | 5, number>;
  };
}

export interface CompareItemSummary {
  id: string;
  slug: string;
  name: string;
  brandName: string;
  categoryId: string;
  categoryName: string;
  categorySlug: string;
  regularPrice: number;
  salePrice: number | null;
  fulfillmentMode: FulfillmentMode;
  imageUrl: string | null;
}

export interface CompareTemplateRow {
  id: string;
  group: string;
  keyName: string;
  sortOrder: number;
}

export interface CompareProductData {
  id: string;
  slug: string;
  name: string;
  productCode: string;
  brand: {
    id: string;
    name: string;
    slug: string;
  };
  category: {
    id: string;
    name: string;
    slug: string;
  };
  regularPrice: number;
  salePrice: number | null;
  fulfillmentMode: FulfillmentMode;
  preBookEtaText: string | null;
  warrantyInfo: string | null;
  keyFeatures: string[];
  primaryImageUrl: string | null;
  totalStockQty: number;
  warrantyMonths: number;
  specMap: Record<string, string>;
}

export interface RecentlyViewedItem {
  id: string;
  slug: string;
  name: string;
  brandName: string;
  categorySlug: string;
  regularPrice: number;
  salePrice: number | null;
  fulfillmentMode: FulfillmentMode;
  imageUrl: string | null;
}
