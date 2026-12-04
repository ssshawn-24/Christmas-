'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { Blessing, ChristmasContent, Gift } from '@/content/christmas'
import ChristmasTreeCanvas from './scene/ChristmasTreeCanvas'
import type { ChristmasScene } from './scene/ChristmasScene'
import Hud from './ui/Hud'
import BlessingCard from './ui/BlessingCard'
import GiftPanel from './ui/GiftPanel'
import FallbackTree from './ui/FallbackTree'

type Stage = 'loading' | 'ready' | 'fallback'

export default function ChristmasExperience({ content }: { content: ChristmasContent }) {
  const [stage, setStage] = useState<Stage>('loading')
  const [lightsLit, setLightsLit] = useState(true)
  const [activeBlessing, setActiveBlessing] = useState<Blessing | null>(null)
  const [activeGift, setActiveGift] = useState<Gift | null>(null)
  const [giftPanelOpen, setGiftPanelOpen] = useState(false)
  const [openedGiftIds, setOpenedGiftIds] = useState<string[]>([])
  const sceneRef = useRef<ChristmasScene | null>(null)
  const blessingCursor = useRef(0)

  const showNextBlessing = useCallback(() => {
    const list = content.blessings
    if (list.length === 0) return
    setActiveBlessing(list[blessingCursor.current % list.length])
    blessingCursor.current += 1
    setActiveGift(null)
  }, [content.blessings])

  const showRandomBlessing = useCallback(() => {
    const list = content.blessings
    if (list.length === 0) return
    setActiveBlessing((current) => {
      if (list.length === 1) return list[0]
      const currentIndex = current ? list.findIndex((item) => item.id === current.id) : -1
      let index = Math.floor(Math.random() * list.length)
      while (index === currentIndex) index = Math.floor(Math.random() * list.length)
      return list[index]
    })
    setActiveGift(null)
  }, [content.blessings])

  const handleLightClick = useCallback(() => {
    showNextBlessing()
  }, [showNextBlessing])

  const handleGiftClick = useCallback(
    (giftId: string, opened: boolean) => {
      const gift = content.gifts.find((item) => item.id === giftId) ?? null
      setOpenedGiftIds((previous) =>
        opened ? (previous.includes(giftId) ? previous : [...previous, giftId]) : previous.filter((id) => id !== giftId),
      )
      setActiveGift(opened ? gift : null)
      if (opened) setActiveBlessing(null)
    },
    [content.gifts],
  )

  const handleReady = useCallback(() => setStage('ready'), [])
  const handleUnavailable = useCallback(() => setStage('fallback'), [])

  const toggleLights = useCallback(() => {
    const next = !lightsLit
    setLightsLit(next)
    if (next) sceneRef.current?.lightUp(true)
    else sceneRef.current?.lightsOff()
  }, [lightsLit])

  const toggleGiftPanel = useCallback(() => setGiftPanelOpen((open) => !open), [])

  const handleSelectGift = useCallback(
    (gift: Gift) => {
      if (openedGiftIds.includes(gift.id)) {
        setActiveGift(gift)
        setActiveBlessing(null)
        return
      }
      sceneRef.current?.openGift(gift.id)
    },
    [openedGiftIds],
  )

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      if (activeBlessing) setActiveBlessing(null)
      else if (activeGift) setActiveGift(null)
      else if (giftPanelOpen) setGiftPanelOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [activeBlessing, activeGift, giftPanelOpen])

  if (stage === 'fallback') {
    return <FallbackTree content={content} />
  }

  return (
    <div className="experience">
      <ChristmasTreeCanvas
        content={content}
        sceneRef={sceneRef}
        onReady={handleReady}
        onLightClick={handleLightClick}
        onGiftClick={handleGiftClick}
        onUnavailable={handleUnavailable}
      />

      <Hud
        content={content}
        loading={stage === 'loading'}
        lightsLit={lightsLit}
        openedCount={openedGiftIds.length}
        giftPanelOpen={giftPanelOpen}
        onToggleLights={toggleLights}
        onRandomBlessing={showRandomBlessing}
        onToggleGiftPanel={toggleGiftPanel}
      />

      {activeBlessing ? (
        <BlessingCard
          content={content}
          blessing={activeBlessing}
          onNext={showNextBlessing}
          onClose={() => setActiveBlessing(null)}
        />
      ) : null}

      <GiftPanel
        content={content}
        open={giftPanelOpen && !activeGift}
        gift={activeGift}
        openedGiftIds={openedGiftIds}
        onSelect={handleSelectGift}
        onClosePanel={() => setGiftPanelOpen(false)}
        onCloseGift={() => setActiveGift(null)}
      />
    </div>
  )
}
