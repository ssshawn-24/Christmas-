import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // 整站为纯静态页面，导出为静态文件以便直接发布
  output: 'export',
}

export default nextConfig
