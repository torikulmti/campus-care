import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  typescript: {
    ignoreBuildErrors: false,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'picsum.photos',
        port: '',
        pathname: '/**',
      },
    ],
  },
  // Use standalone output for Docker/self-hosted builds; keep Vercel native by default
  ...(process.env.NEXT_OUTPUT === 'standalone'
    ? { output: 'standalone' as const }
    : {}),
  transpilePackages: ['motion'],
  turbopack: {
    root: __dirname,
  },
};

export default nextConfig;
