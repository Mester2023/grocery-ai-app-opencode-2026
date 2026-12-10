import { eq } from 'drizzle-orm';
import { db } from './index';
import * as schema from './schema';

const categoriesData = [
  { name: 'Fruits & Vegetables', slug: 'fruits-vegetables', icon: '🍎' },
  { name: 'Dairy & Bakery', slug: 'dairy-bakery', icon: '🥛' },
  { name: 'Staples, Atta & Rice', slug: 'staples-atta-rice', icon: '🍚' },
  { name: 'Masalas, Oils & Dry Fruits', slug: 'masalas-oils-dry-fruits', icon: '🌶️' },
  { name: 'Snacks, Branded Foods', slug: 'snacks-branded-foods', icon: '🍪' },
  { name: 'Beverages', slug: 'beverages', icon: '🥤' },
];

interface SeedVariant {
  packSize: string;
  sku: string;
  mrpInr: number;
  sellingPriceInr: number;
  stockQuantity: number;
}

interface SeedProduct {
  name: string;
  brand: string;
  dietaryType: 'VEG' | 'NON_VEG';
  isOrganic: boolean;
  description?: string;
  categorySlug: string;
  variants: SeedVariant[];
}

const productsData: SeedProduct[] = [
  {
    name: 'Alphonso Mangoes',
    brand: 'Fresho',
    dietaryType: 'VEG',
    isOrganic: false,
    description: 'Sweet and ready-to-eat mangoes.',
    categorySlug: 'fruits-vegetables',
    variants: [
      { packSize: '500 g', sku: 'SKU-0001', mrpInr: 199, sellingPriceInr: 249, stockQuantity: 20 },
      { packSize: '1 kg', sku: 'SKU-0002', mrpInr: 349, sellingPriceInr: 449, stockQuantity: 15 },
    ],
  },
  {
    name: 'Banana',
    brand: 'Fresho',
    dietaryType: 'VEG',
    isOrganic: true,
    description: 'Ripe bananas for everyday snacking.',
    categorySlug: 'fruits-vegetables',
    variants: [
      { packSize: '1 kg', sku: 'SKU-0003', mrpInr: 120, sellingPriceInr: 149, stockQuantity: 30 },
      { packSize: '5 kg', sku: 'SKU-0004', mrpInr: 550, sellingPriceInr: 690, stockQuantity: 0 },
    ],
  },
  {
    name: 'Tomato',
    brand: 'Nandini',
    dietaryType: 'VEG',
    isOrganic: false,
    description: 'Fresh red tomatoes.',
    categorySlug: 'fruits-vegetables',
    variants: [
      { packSize: '500 g', sku: 'SKU-0005', mrpInr: 40, sellingPriceInr: 55, stockQuantity: 50 },
      { packSize: '1 kg', sku: 'SKU-0006', mrpInr: 75, sellingPriceInr: 99, stockQuantity: 40 },
    ],
  },
  {
    name: 'Spinach',
    brand: 'Nandini',
    dietaryType: 'VEG',
    isOrganic: false,
    description: 'Fresh leafy spinach.',
    categorySlug: 'fruits-vegetables',
    variants: [
      { packSize: '250 g', sku: 'SKU-0007', mrpInr: 30, sellingPriceInr: 45, stockQuantity: 25 },
      { packSize: '500 g', sku: 'SKU-0008', mrpInr: 55, sellingPriceInr: 75, stockQuantity: 20 },
    ],
  },
  {
    name: 'Potato',
    brand: 'Nandini',
    dietaryType: 'VEG',
    isOrganic: false,
    description: 'Waxy potatoes.',
    categorySlug: 'fruits-vegetables',
    variants: [
      { packSize: '1 kg', sku: 'SKU-0009', mrpInr: 60, sellingPriceInr: 80, stockQuantity: 35 },
      { packSize: '5 kg', sku: 'SKU-0010', mrpInr: 280, sellingPriceInr: 350, stockQuantity: 0 },
    ],
  },
  {
    name: 'Onion',
    brand: 'Nandini',
    dietaryType: 'VEG',
    isOrganic: false,
    description: 'Aromatic onions.',
    categorySlug: 'fruits-vegetables',
    variants: [
      { packSize: '500 g', sku: 'SKU-0011', mrpInr: 30, sellingPriceInr: 40, stockQuantity: 45 },
      { packSize: '1 kg', sku: 'SKU-0012', mrpInr: 55, sellingPriceInr: 75, stockQuantity: 35 },
      { packSize: '2 kg', sku: 'SKU-0013', mrpInr: 110, sellingPriceInr: 145, stockQuantity: 12 },
    ],
  },
  {
    name: 'Whole Milk 1L',
    brand: 'Aashirvaad',
    dietaryType: 'NON_VEG',
    isOrganic: false,
    description: 'Whole milk, pasteurized.',
    categorySlug: 'dairy-bakery',
    variants: [
      { packSize: '1 L', sku: 'SKU-0014', mrpInr: 60, sellingPriceInr: 75, stockQuantity: 40 },
      { packSize: '2 L', sku: 'SKU-0015', mrpInr: 110, sellingPriceInr: 135, stockQuantity: 18 },
    ],
  },
  {
    name: 'Curd',
    brand: 'Nandini',
    dietaryType: 'NON_VEG',
    isOrganic: false,
    description: 'Fresh curd.',
    categorySlug: 'dairy-bakery',
    variants: [
      { packSize: '500 g', sku: 'SKU-0016', mrpInr: 45, sellingPriceInr: 60, stockQuantity: 25 },
      { packSize: '1 kg', sku: 'SKU-0017', mrpInr: 85, sellingPriceInr: 110, stockQuantity: 15 },
    ],
  },
  {
    name: 'Bread Loaf',
    brand: 'Tata',
    dietaryType: 'NON_VEG',
    isOrganic: false,
    description: 'Whole wheat bread.',
    categorySlug: 'dairy-bakery',
    variants: [
      { packSize: '1 loaf', sku: 'SKU-0018', mrpInr: 90, sellingPriceInr: 120, stockQuantity: 15 },
      { packSize: '2 loaves', sku: 'SKU-0019', mrpInr: 160, sellingPriceInr: 230, stockQuantity: 8 },
    ],
  },
  {
    name: 'Butter 250g',
    brand: 'Tata',
    dietaryType: 'NON_VEG',
    isOrganic: false,
    description: 'Salted butter.',
    categorySlug: 'dairy-bakery',
    variants: [
      { packSize: '250 g', sku: 'SKU-0020', mrpInr: 130, sellingPriceInr: 170, stockQuantity: 20 },
      { packSize: '500 g', sku: 'SKU-0021', mrpInr: 240, sellingPriceInr: 330, stockQuantity: 12 },
    ],
  },
  {
    name: 'Basmati Rice 5kg',
    brand: 'Tata',
    dietaryType: 'NON_VEG',
    isOrganic: false,
    description: 'Premium basmati rice.',
    categorySlug: 'staples-atta-rice',
    variants: [
      { packSize: '5 kg', sku: 'SKU-0022', mrpInr: 650, sellingPriceInr: 780, stockQuantity: 18 },
    ],
  },
  {
    name: 'Atta 5kg',
    brand: 'Tata',
    dietaryType: 'NON_VEG',
    isOrganic: false,
    description: 'Whole wheat atta.',
    categorySlug: 'staples-atta-rice',
    variants: [
      { packSize: '5 kg', sku: 'SKU-0023', mrpInr: 420, sellingPriceInr: 510, stockQuantity: 22 },
      { packSize: '1 kg', sku: 'SKU-0024', mrpInr: 90, sellingPriceInr: 110, stockQuantity: 20 },
    ],
  },
  {
    name: 'Toor Dal 1kg',
    brand: 'MTR',
    dietaryType: 'NON_VEG',
    isOrganic: false,
    description: 'Toor dal.',
    categorySlug: 'staples-atta-rice',
    variants: [
      { packSize: '1 kg', sku: 'SKU-0025', mrpInr: 120, sellingPriceInr: 150, stockQuantity: 28 },
      { packSize: '500 g', sku: 'SKU-0026', mrpInr: 60, sellingPriceInr: 75, stockQuantity: 18 },
    ],
  },
  {
    name: 'Besan 1kg',
    brand: 'MTR',
    dietaryType: 'NON_VEG',
    isOrganic: false,
    description: 'Gram flour.',
    categorySlug: 'staples-atta-rice',
    variants: [
      { packSize: '1 kg', sku: 'SKU-0027', mrpInr: 110, sellingPriceInr: 140, stockQuantity: 24 },
      { packSize: '500 g', sku: 'SKU-0028', mrpInr: 58, sellingPriceInr: 75, stockQuantity: 20 },
    ],
  },
  {
    name: 'Turmeric Powder 100g',
    brand: 'MTR',
    dietaryType: 'VEG',
    isOrganic: false,
    description: 'Haldi powder.',
    categorySlug: 'masalas-oils-dry-fruits',
    variants: [
      { packSize: '100 g', sku: 'SKU-0029', mrpInr: 60, sellingPriceInr: 80, stockQuantity: 40 },
      { packSize: '50 g', sku: 'SKU-0030', mrpInr: 35, sellingPriceInr: 50, stockQuantity: 30 },
    ],
  },
  {
    name: 'Red Chilli Powder 100g',
    brand: 'MTR',
    dietaryType: 'VEG',
    isOrganic: false,
    description: 'Kashmiri chilli powder.',
    categorySlug: 'masalas-oils-dry-fruits',
    variants: [
      { packSize: '100 g', sku: 'SKU-0031', mrpInr: 55, sellingPriceInr: 75, stockQuantity: 38 },
      { packSize: '50 g', sku: 'SKU-0032', mrpInr: 40, sellingPriceInr: 55, stockQuantity: 28 },
    ],
  },
  {
    name: 'Mustard Oil 500ml',
    brand: 'Tata',
    dietaryType: 'NON_VEG',
    isOrganic: false,
    description: 'Cold pressed mustard oil.',
    categorySlug: 'masalas-oils-dry-fruits',
    variants: [
      { packSize: '500 ml', sku: 'SKU-0033', mrpInr: 150, sellingPriceInr: 190, stockQuantity: 20 },
      { packSize: '1 L', sku: 'SKU-0034', mrpInr: 280, sellingPriceInr: 350, stockQuantity: 10 },
    ],
  },
  {
    name: 'Cashews 250g',
    brand: 'Aashirvaad',
    dietaryType: 'NON_VEG',
    isOrganic: true,
    description: 'Dry cashews.',
    categorySlug: 'masalas-oils-dry-fruits',
    variants: [
      { packSize: '250 g', sku: 'SKU-0035', mrpInr: 450, sellingPriceInr: 560, stockQuantity: 10 },
      { packSize: '500 g', sku: 'SKU-0036', mrpInr: 880, sellingPriceInr: 1120, stockQuantity: 0 },
    ],
  },
  {
    name: 'Almonds 500g',
    brand: 'Aashirvaad',
    dietaryType: 'NON_VEG',
    isOrganic: true,
    description: 'Badam.',
    categorySlug: 'masalas-oils-dry-fruits',
    variants: [
      { packSize: '500 g', sku: 'SKU-0037', mrpInr: 900, sellingPriceInr: 1150, stockQuantity: 10 },
    ],
  },
  {
    name: 'Potato Chips 50g',
    brand: 'Tata',
    dietaryType: 'NON_VEG',
    isOrganic: false,
    description: 'Salted chips.',
    categorySlug: 'snacks-branded-foods',
    variants: [
      { packSize: '50 g', sku: 'SKU-0038', mrpInr: 30, sellingPriceInr: 45, stockQuantity: 60 },
      { packSize: '100 g', sku: 'SKU-0039', mrpInr: 55, sellingPriceInr: 80, stockQuantity: 40 },
    ],
  },
  {
    name: 'Biscuits 200g',
    brand: 'Aashirvaad',
    dietaryType: 'NON_VEG',
    isOrganic: false,
    description: 'Wheat crackers.',
    categorySlug: 'snacks-branded-foods',
    variants: [
      { packSize: '200 g', sku: 'SKU-0040', mrpInr: 120, sellingPriceInr: 160, stockQuantity: 35 },
    ],
  },
  {
    name: 'Chocolate 70g',
    brand: 'MTR',
    dietaryType: 'NON_VEG',
    isOrganic: false,
    description: 'Dark chocolate.',
    categorySlug: 'snacks-branded-foods',
    variants: [
      { packSize: '70 g', sku: 'SKU-0041', mrpInr: 130, sellingPriceInr: 180, stockQuantity: 28 },
    ],
  },
  {
    name: 'Namak Puri 400g',
    brand: 'Aashirvaad',
    dietaryType: 'NON_VEG',
    isOrganic: false,
    description: 'Breakfast puffed rice.',
    categorySlug: 'snacks-branded-foods',
    variants: [
      { packSize: '400 g', sku: 'SKU-0042', mrpInr: 110, sellingPriceInr: 150, stockQuantity: 32 },
      { packSize: '200 g', sku: 'SKU-0043', mrpInr: 55, sellingPriceInr: 75, stockQuantity: 22 },
    ],
  },
  {
    name: 'Orange Juice 1L',
    brand: 'Fresho',
    dietaryType: 'NON_VEG',
    isOrganic: false,
    description: '100% pure orange juice.',
    categorySlug: 'beverages',
    variants: [
      { packSize: '1 L', sku: 'SKU-0044', mrpInr: 220, sellingPriceInr: 280, stockQuantity: 18 },
      { packSize: '500 ml', sku: 'SKU-0045', mrpInr: 110, sellingPriceInr: 140, stockQuantity: 15 },
    ],
  },
  {
    name: 'Coffee Powder 250g',
    brand: 'Tata',
    dietaryType: 'NON_VEG',
    isOrganic: false,
    description: 'Instant coffee.',
    categorySlug: 'beverages',
    variants: [
      { packSize: '250 g', sku: 'SKU-0046', mrpInr: 350, sellingPriceInr: 430, stockQuantity: 22 },
      { packSize: '100 g', sku: 'SKU-0047', mrpInr: 150, sellingPriceInr: 190, stockQuantity: 12 },
    ],
  },
];

const couponsData = [
  { code: 'BBFIRST100', discountType: 'FLAT', discountValue: 1100, minOrderInr: 1500, maxDiscountInr: 1100, isActive: 1 },
  { code: 'FRESH15', discountType: 'PERCENT', discountValue: 15, minOrderInr: 0, maxDiscountInr: 1150, isActive: 1 },
];

export async function seed(): Promise<void> {
  // Idempotent: clear existing data first
  await db.delete(schema.orderItems);
  await db.delete(schema.orders);
  await db.delete(schema.productVariants);
  await db.delete(schema.products);
  await db.delete(schema.coupons);
  await db.delete(schema.categories);

  for (const c of categoriesData) {
    await db.insert(schema.categories).values(c).onConflictDoNothing();
  }

  for (const p of productsData) {
    const [category] = await db
      .select()
      .from(schema.categories)
      .where(eq(schema.categories.slug, p.categorySlug));
    if (!category) {
      throw new Error(`Unknown category slug: ${p.categorySlug}`);
    }
    const [product] = await db
      .insert(schema.products)
      .values({
        categoryId: category.id,
        name: p.name,
        brand: p.brand,
        description: p.description ?? null,
        dietaryType: p.dietaryType,
        isOrganic: p.isOrganic ? 1 : 0,
        imageUrl: null,
        isActive: 1,
      })
      .returning();
    for (const v of p.variants) {
      await db.insert(schema.productVariants).values({
        productId: product.id,
        packSize: v.packSize,
        sku: v.sku,
        mrpInr: v.mrpInr,
        sellingPriceInr: v.sellingPriceInr,
        stockQuantity: v.stockQuantity,
      });
    }
  }

  for (const c of couponsData) {
    await db.insert(schema.coupons).values(c);
  }
}

// Run when executed directly (e.g., `npm run seed`)
import { pathToFileURL } from 'node:url';

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  seed()
    .then(() => {
      console.log('Seed completed');
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
