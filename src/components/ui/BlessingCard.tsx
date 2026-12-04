'use client'

import type { Blessing, ChristmasContent } from '@/content/christmas'

type Props = {
  content: ChristmasContent
  blessing: Blessing
  onNext: () => void
  onClose: () => void
}

export default function BlessingCard({ content, blessing, onNext, onClose }: Props) {
  const from = blessing.from ?? content.sender
  return (
    <div className="card blessing-card" role="dialog" aria-label={content.ui.randomBlessing}>
      <p className="card-text">{blessing.text}</p>
      {from ? (
        <p className="card-from">
          {content.ui.from} {from}
        </p>
      ) : null}
      <div className="card-actions">
        <button type="button" className="btn btn-primary" onClick={onNext}>
          {content.ui.nextBlessing}
        </button>
        <button type="button" className="btn btn-ghost" onClick={onClose}>
          {content.ui.close}
        </button>
      </div>
    </div>
  )
}
