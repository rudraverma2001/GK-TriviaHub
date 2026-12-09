import type { NextConfig } from 'next';

const config: NextConfig = {
  images: {
    // question images are served from the public Supabase bucket
    remotePatterns: [{ protocol: 'https', hostname: '*.supabase.co', pathname: '/storage/v1/object/public/**' }],
  },
};

export default config;
