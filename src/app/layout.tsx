import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import './globals.css'
import { christmasContent } from '@/content/christmas'

export const metadata: Metadata = {
  title: christmasContent.title,
  description: christmasContent.subtitle,
}

export const viewport: Viewport = {
  themeColor: '#04110c',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  )
}
