import type { Metadata } from 'next';
import { InstallLandingClient } from '@/components/install-landing-client';

export const metadata: Metadata = {
  title: "Install BuyBabu App — Pakistan's Marketplace",
  description:
    'Get the official BuyBabu app icon on your phone or computer. Shop fast with Cash on Delivery, JazzCash & EasyPaisa.',
  openGraph: {
    title: 'Install BuyBabu App',
    description:
      'Fast shopping & easy selling across Pakistan. Tap to install BuyBabu on your device.',
    url: 'https://buybabu.com/install',
    siteName: 'BuyBabu',
    images: [
      {
        url: '/icon-512.png',
        width: 512,
        height: 512,
        alt: 'BuyBabu App',
      },
    ],
  },
};

export default function InstallPage() {
  return <InstallLandingClient />;
}
