"use client";

import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";
import AuthProvider from "./AuthProvider";
import CartDrawer from "./CartDrawer";
import CartProvider from "./CartProvider";

export default function Providers({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <CartProvider>
          {children}
          <CartDrawer />
        </CartProvider>
      </AuthProvider>
    </MotionConfig>
  );
}
