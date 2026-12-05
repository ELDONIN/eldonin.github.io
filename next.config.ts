import type { NextConfig } from 'next'

interface WebpackConfig {
  module: { rules: unknown[] }
}

const nextConfig: NextConfig = {
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
  env: { NEXT_PUBLIC_BUILD_YEAR: String(new Date().getFullYear()) },
  // .txt-файлы проектов импортируются как строки: import text from './arts/foo.txt?raw'
  // .wasm — ассетом: lossless-WebP-энкодер @jsquash/webp грузится лениво при экспорте.
  webpack(config: WebpackConfig) {
    config.module.rules.push({ test: /\.txt$/, resourceQuery: /raw/, type: 'asset/source' })
    config.module.rules.push({ test: /\.wasm$/, type: 'asset/resource' })
    return config
  },
}

export default nextConfig
