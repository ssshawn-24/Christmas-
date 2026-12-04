'use client'

import type { ChristmasContent, Gift } from '@/content/christmas'

type Props = {
  content: ChristmasContent
  open: boolean
  gift: Gift | null
  openedGiftIds: string[]
  onSelect: (gift: Gift) => void
  onClosePanel: () => void
  onCloseGift: () => void
}

export default function GiftPanel({
  content,
  open,
  gift,
  openedGiftIds,
  onSelect,
  onClosePanel,
  onCloseGift,
}: Props) {
  return (
    <>
      {open ? (
        <aside className="card gift-panel" role="dialog" aria-label={content.ui.gifts}>
          <div className="gift-panel-head">
            <h2 className="card-title">{content.ui.gifts}</h2>
            <button type="button" className="btn btn-ghost btn-small" onClick={onClosePanel}>
              {content.ui.close}
            </button>
          </div>
          <ul className="gift-list">
            {content.gifts.map((item) => {
              const opened = openedGiftIds.includes(item.id)
              return (
                <li key={item.id}>
                  <button type="button" className="gift-item" onClick={() => onSelect(item)}>
                    <span
                      className="gift-swatch"
                      style={{ backgroundColor: item.box, borderColor: item.ribbon }}
                      aria-hidden="true"
                    />
                    <span className="gift-name">{item.name}</span>
                    {opened ? <span className="gift-opened">{content.ui.opened}</span> : null}
                  </button>
                </li>
              )
            })}
          </ul>
        </aside>
      ) : null}

      {gift ? (
        <div className="card gift-card" role="dialog" aria-label={gift.name}>
          <h2 className="card-title">{gift.name}</h2>
          <p className="card-text">{gift.message}</p>
          <div className="card-actions">
            <button type="button" className="btn btn-ghost" onClick={onCloseGift}>
              {content.ui.close}
            </button>
          </div>
        </div>
      ) : null}
    </>
  )
}
