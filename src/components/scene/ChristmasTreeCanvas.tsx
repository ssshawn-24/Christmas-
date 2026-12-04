'use client'

import { useEffect, useRef, type MutableRefObject } from 'react'
import type { ChristmasContent } from '@/content/christmas'
import { ChristmasScene } from './ChristmasScene'

type Props = {
  content: ChristmasContent
  sceneRef: MutableRefObject<ChristmasScene | null>
  onReady: () => void
  onLightClick: (index: number) => void
  onGiftClick: (giftId: string, opened: boolean) => void
  onUnavailable: () => void
}

export default function ChristmasTreeCanvas({
  content,
  sceneRef,
  onReady,
  onLightClick,
  onGiftClick,
  onUnavailable,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    if (!ChristmasScene.isSupported()) {
      onUnavailable()
      return
    }

    let scene: ChristmasScene
    try {
      scene = new ChristmasScene({
        container,
        content,
        lowPower: window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768,
        reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        callbacks: { onReady, onLightClick, onGiftClick },
      })
    } catch {
      onUnavailable()
      return
    }

    sceneRef.current = scene
    return () => {
      sceneRef.current = null
      scene.dispose()
    }
  }, [content, sceneRef, onReady, onLightClick, onGiftClick, onUnavailable])

  return <div ref={containerRef} className="scene-canvas" aria-hidden="true" />
}
