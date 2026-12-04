'use client'

import type { ChristmasContent } from '@/content/christmas'
import { HudTitle } from './Hud'

export default function FallbackTree({ content }: { content: ChristmasContent }) {
  return (
    <div className="fallback">
      <div className="fallback-snow" aria-hidden="true" />

      <HudTitle content={content} />

      <div className="fallback-tree" aria-hidden="true">
        <span className="fallback-star" />
        <span className="fallback-layer fallback-layer-1" />
        <span className="fallback-layer fallback-layer-2" />
        <span className="fallback-layer fallback-layer-3" />
        <span className="fallback-layer fallback-layer-4" />
        <span className="fallback-layer fallback-layer-5" />
        <span className="fallback-trunk" />
      </div>

      <p className="fallback-notice">{content.ui.fallbackNotice}</p>

      <section className="fallback-section">
        <h2 className="card-title">{content.ui.randomBlessing}</h2>
        <ul className="fallback-list">
          {content.blessings.map((blessing) => (
            <li key={blessing.id}>{blessing.text}</li>
          ))}
        </ul>
      </section>

      <section className="fallback-section">
        <h2 className="card-title">{content.ui.gifts}</h2>
        <ul className="fallback-list">
          {content.gifts.map((gift) => (
            <li key={gift.id}>
              <strong>{gift.name}</strong>
              <span>{gift.message}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
