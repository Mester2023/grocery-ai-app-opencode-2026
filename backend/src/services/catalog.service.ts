import { and, eq, inArray, like, or, type SQL } from 'drizzle-orm';
import * as schema from '../db/schema';
import { db } from '../db';

export interface VariantWithStock {
  id: number;
  productId: number;
  packSize: string;
  sku: string;
  mrpInr: number;
  sellingPriceInr: number;
  stockQuantity: number;
}

export interface ProductWithVariants {
  id: number;
  name: string;
  brand: string;
  description: string | null;
  dietaryType: string;
  isOrganic: number;
  imageUrl: string | null;
  isActive: number;
  categoryName: string;
  categorySlug: string;
  variants: VariantWithStock[];
}

export interface ProductFilters {
  category?: string;
  search?: string;
  organicOnly?: boolean;
  inStockOnly?: boolean;
}

export async function getProducts(filters: ProductFilters = {}): Promise<ProductWithVariants[]> {
  const conditions: SQL[] = [eq(schema.products.isActive, 1)];

  if (filters.category) {
    conditions.push(eq(schema.categories.slug, filters.category));
  }
  if (filters.search) {
    const term = `%${filters.search}%`;
    conditions.push(or(like(schema.products.name, term), like(schema.products.brand, term)) as SQL);
  }
  if (filters.organicOnly) {
    conditions.push(eq(schema.products.isOrganic, 1));
  }

  const whereClause = conditions.length === 1 ? conditions[0] : and(...conditions)!;

  const products = await db
    .select({
      id: schema.products.id,
      name: schema.products.name,
      brand: schema.products.brand,
      description: schema.products.description,
      dietaryType: schema.products.dietaryType,
      isOrganic: schema.products.isOrganic,
      imageUrl: schema.products.imageUrl,
      isActive: schema.products.isActive,
      categoryName: schema.categories.name,
      categorySlug: schema.categories.slug,
    })
    .from(schema.products)
    .leftJoin(schema.categories, eq(schema.products.categoryId, schema.categories.id))
    .where(whereClause)
    .orderBy(schema.products.id);

  if (products.length === 0) {
    return [];
  }

  const variants = await db
    .select()
    .from(schema.productVariants)
    .where(inArray(schema.productVariants.productId, products.map((p) => p.id)));

  const variantsByProduct = new Map<number, VariantWithStock[]>();
  for (const v of variants) {
    const list = variantsByProduct.get(v.productId) ?? [];
    list.push({
      id: v.id,
      productId: v.productId,
      packSize: v.packSize,
      sku: v.sku,
      mrpInr: v.mrpInr,
      sellingPriceInr: v.sellingPriceInr,
      stockQuantity: v.stockQuantity,
    });
    variantsByProduct.set(v.productId, list);
  }

  let result: ProductWithVariants[] = products.map((p) => ({
    id: p.id,
    name: p.name,
    brand: p.brand,
    description: p.description,
    dietaryType: p.dietaryType,
    isOrganic: p.isOrganic,
    imageUrl: p.imageUrl,
    isActive: p.isActive,
    categoryName: p.categoryName ?? '',
    categorySlug: p.categorySlug ?? '',
    variants: variantsByProduct.get(p.id) ?? [],
  }));

  if (filters.inStockOnly) {
    result = result.filter((p) => p.variants.some((v) => v.stockQuantity > 0));
  }

  return result;
}
