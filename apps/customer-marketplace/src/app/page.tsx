import { HomePageClient, HomeInitialData } from '@/components/home-page-client';
import { GET as getProducts } from './api/products/route';
import { GET as getFlashDeals } from './api/merchandising/flash-deals/route';
import { GET as getTrending } from './api/merchandising/trending/route';
import { GET as getHotSales } from './api/merchandising/hot-sales/route';
import { GET as getCategories } from './api/categories/route';

export const revalidate = 60;

async function safeJson<T>(resPromise: Promise<Response>, fallback: T): Promise<T> {
  try {
    const res = await resPromise;
    if (!res.ok) return fallback;
    const data = await res.json();
    return Array.isArray(data) ? (data as T) : fallback;
  } catch {
    return fallback;
  }
}

async function getInitialMarketplaceData(): Promise<HomeInitialData> {
  try {
    const [products, flashDeals, trending, hotSales, categories] = await Promise.all([
      safeJson(getProducts(new Request('http://localhost/api/products?limit=16')), []),
      safeJson(getFlashDeals(), []),
      safeJson(getTrending(), []),
      safeJson(getHotSales(), []),
      safeJson(getCategories(new Request('http://localhost/api/categories')), []),
    ]);

    return { products, flashDeals, trending, hotSales, categories };
  } catch {
    return {
      products: [],
      flashDeals: [],
      trending: [],
      hotSales: [],
      categories: [],
    };
  }
}

export default async function Home() {
  const initialData = await getInitialMarketplaceData();
  return <HomePageClient initialData={initialData} />;
}
