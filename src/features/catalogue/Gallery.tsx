"use client";
import Image from "next/image";
import useEmblaCarousel from "embla-carousel-react";
import { useCallback, useEffect, useState } from "react";

/** Photos qu'on fait glisser du doigt. Utilisée sur la carte de la grille et sur la fiche. */
export function Gallery({ images, alt, sizes, priority = false, flush = false }: { images: string[]; alt: string; sizes: string; priority?: boolean; flush?: boolean }) {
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

  if (images.length === 0) return <div><div className={`aspect-square w-full bg-black/5 ${flush ? "" : "rounded-xl"}`} /><div className={flush ? "h-[22px]" : "mt-1.5 h-1.5"} /></div>;

  return (
    <div className="relative" data-testid="gallery" data-selected={selected}>
      <div className={`overflow-hidden bg-white ${flush ? "" : "rounded-xl"}`} ref={ref} data-scroll-x>
        <div className="flex touch-pan-y">
          {images.map((src, i) => (
            <div className="relative aspect-square min-w-0 flex-[0_0_100%]" key={src}>
              <Image src={src} alt={`${alt} (${i + 1}/${images.length})`} fill sizes={sizes} className="object-cover" priority={priority && i === 0} draggable={false} />
            </div>
          ))}
        </div>
      </div>
      {/* Points sous la photo (la ligne existe toujours, pour que les cartes restent alignées) */}
      <div className={`pointer-events-none flex items-center ${flush ? "h-[22px] gap-1.5 px-3 pt-2 sm:px-3.5" : "mt-1.5 h-1.5 justify-center gap-1"}`} aria-hidden data-testid="gallery-dots">
        {images.length > 1 && images.map((src, i) => (
          <span key={src} className={`rounded-full transition-all duration-200 ${flush ? `size-[7px] sm:size-[9px] ${i === selected ? "scale-110 bg-primary" : "bg-black/20"}` : `h-1.5 ${i === selected ? "w-4 bg-primary" : "w-1.5 bg-black/20"}`}`} />
        ))}
      </div>
    </div>
  );
}
