import path from 'node:path';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Produces a small server bundle for the Docker image.
  output: 'standalone',
  // The workspace root holds node_modules, so file tracing must start there.
  outputFileTracingRoot: path.join(import.meta.dirname, '../..'),
};

export default nextConfig;
