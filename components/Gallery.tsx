"use client";

import { useState } from "react";

/** Photos d'un produit : grande image + vignettes cliquables. */
export default function Gallery({ images, alt }: { images: string[]; alt: string }) {
  const [i, setI] = useState(0);
  const cur = images[Math.min(i, images.length - 1)];
  return (
    <div>
      <div className="sticker relative aspect-square overflow-hidden rounded-[32px] bg-white">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={cur} alt={alt} className="absolute inset-0 h-full w-full object-cover" />
      </div>
      {images.length > 1 && (
        <ul className="mt-4 flex gap-3 overflow-x-auto px-1 pb-2 no-scrollbar" aria-label="Autres photos">
          {images.map((src, n) => (
            <li key={src + n} className="shrink-0">
              <button type="button" onClick={() => setI(n)} aria-label={`Photo ${n + 1}`} aria-current={n === i} className={`block h-16 w-16 overflow-hidden rounded-2xl border-[2.5px] bg-white sm:h-20 sm:w-20 ${n === i ? "border-ink" : "border-ink/25"}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
