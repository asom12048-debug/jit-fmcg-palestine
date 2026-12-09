import { OrderShopDestinations } from "@/components/order-shop-destinations";
export default async function DriverShopLocations({ searchParams }: { searchParams: Promise<{ before?: string }> }) {
  return <OrderShopDestinations audience="DRIVER" before={(await searchParams).before} />;
}
