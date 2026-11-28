/** Fonts the image editor can render (self-hosted by the web app via @fontsource). */
export const BRAND_KIT_FONTS = ['Inter', 'Poppins', 'Playfair Display', 'Roboto Slab', 'Space Grotesk', 'Noto Sans'] as const;
export type BrandKitFont = (typeof BRAND_KIT_FONTS)[number];
