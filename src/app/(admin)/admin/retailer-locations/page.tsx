import { OrderShopDestinations } from "@/components/order-shop-destinations";
export default async function AdminRetailerLocations({ searchParams }: { searchParams: Promise<{ before?: string }> }) {
  return <OrderShopDestinations audience="ADMIN" before={(await searchParams).before} />;
}
