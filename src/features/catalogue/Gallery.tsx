"use client";
import Image from "next/image";
import useEmblaCarousel from "embla-carousel-react";
import { useCallback, useEffect, useState } from "react";

/** Photos qu'on fait glisser du doigt. Utilisée sur la carte de la grille et sur la fiche. */
export function Gallery({ images, alt, sizes, priority = false }: { images: string[]; alt: string; sizes: string; priority?: boolean }) {
  const [ref, api] = useEmblaCarousel({ loop: false, dragFree: false });
  const [selected, setSelected] = useState(0);

  const onSelect = useCallback(() => api && setSelected(api.selectedScrollSnap()), [api]);
  useEffect(() => {
    if (!api) return;
    api.on("select", onSelect);
    return () => {
      api.off("select", onSelect);
    };
  }, [api, onSelect]);

  // Embla bloque lui-même le clic qui suit un glissement : glisser n'ouvre pas la fiche.

  if (images.length === 0) return <div className="aspect-square w-full rounded-xl bg-black/5" />;

  return (
    <div className="relative" data-testid="gallery" data-selected={selected}>
      <div className="overflow-hidden rounded-xl bg-white" ref={ref} data-scroll-x>
        <div className="flex touch-pan-y">
          {images.map((src, i) => (
            <div className="relative aspect-square min-w-0 flex-[0_0_100%]" key={src}>
              <Image src={src} alt={`${alt} (${i + 1}/${images.length})`} fill sizes={sizes} className="object-cover" priority={priority && i === 0} draggable={false} />
            </div>
          ))}
        </div>
      </div>
      {images.length > 1 && (
        <div className="pointer-events-none absolute inset-x-0 bottom-1.5 flex justify-center gap-1" aria-hidden>
          {images.map((src, i) => (
            <span key={src} className={`h-1.5 rounded-full transition-all ${i === selected ? "w-4 bg-primary" : "w-1.5 bg-black/25"}`} />
          ))}
        </div>
      )}
    </div>
  );
}
