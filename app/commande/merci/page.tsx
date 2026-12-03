import type { Metadata } from "next";
import OrderConfirmation from "@/components/OrderConfirmation";
import Scene from "@/components/Scene";

export const metadata: Metadata = { title: "Merci !", robots: { index: false } };

export default function Page() {
  return (
    <Scene tone="butter" wave={false}>
      <OrderConfirmation />
    </Scene>
  );
}
