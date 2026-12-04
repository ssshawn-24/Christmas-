'use client'

import type { ChristmasContent } from '@/content/christmas'

export function HudTitle({ content }: { content: ChristmasContent }) {
  return (
    <header className="hud-top">
      {content.recipient ? (
        <p className="hud-to">
          {content.ui.to}: {content.recipient}
        </p>
      ) : null}
      <h1 className="hud-title">{content.title}</h1>
      <div className="hud-divider" aria-hidden="true">
        <span />
      </div>
      <p className="hud-subtitle">{content.subtitle}</p>
    </header>
  )
}

function SparkIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
      <path
        d="M12 2l1.9 6.1L20 10l-6.1 1.9L12 18l-1.9-6.1L4 10l6.1-1.9L12 2z"
        fill="currentColor"
      />
    </svg>
  )
}

function HeartIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
      <path
        d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z"
        fill="currentColor"
      />
    </svg>
  )
}

function GiftIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
      <path
        d="M4 10h16v10H4V10zm-1-4h18v3H3V6zm8-3c1.6 0 2.8 1 2.8 2.3H11c0-1.3 1.2-2.3 2.8-2.3zM12 3c1.4 0 2.4.9 2.4 2.1h-1.6C12.8 4.5 12.4 4 12 4V3zm-1 7h2v10h-2V10z"
        fill="currentColor"
      />
    </svg>
  )
}

type Props = {
  content: ChristmasContent
  loading: boolean
  lightsLit: boolean
  openedCount: number
  giftPanelOpen: boolean
  onToggleLights: () => void
  onRandomBlessing: () => void
  onToggleGiftPanel: () => void
}

export default function Hud({
  content,
  loading,
  lightsLit,
  openedCount,
  giftPanelOpen,
  onToggleLights,
  onRandomBlessing,
  onToggleGiftPanel,
}: Props) {
  return (
    <>
      <HudTitle content={content} />

      <footer className="hud-bottom">
        <div className="hud-actions">
          <button type="button" className="btn btn-primary" onClick={onToggleLights} aria-pressed={lightsLit}>
            <SparkIcon />
            {lightsLit ? content.ui.lightsOff : content.ui.lightUp}
          </button>
          <button type="button" className="btn btn-ghost" onClick={onRandomBlessing}>
            <HeartIcon />
            {content.ui.randomBlessing}
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={onToggleGiftPanel}
            aria-expanded={giftPanelOpen}
          >
            <GiftIcon />
            {content.ui.gifts}（{openedCount}/{content.gifts.length}）
          </button>
        </div>
        <p className="hud-hint">{content.hint}</p>
      </footer>

      <div className={`loading-veil${loading ? ' is-visible' : ''}`} role="status" aria-live="polite">
        <span className="loading-dot" aria-hidden="true" />
        {content.ui.loading}
      </div>
    </>
  )
}
