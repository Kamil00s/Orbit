import { t } from '../../language/language'
import { cssColor, isCustomColor, PRESET_COLORS } from './categoryColor'

type Props = { color: string; onChange: (color: string) => void }

// <input type="color"> must hold some color, even when a preset is chosen
const CUSTOM_START = '#808080'

/** Ready-made colors plus one field for any other color (the browser's own color window). */
export function ColorPicker({ color, onChange }: Props) {
  const isCustom = isCustomColor(color)

  return (
    <div className="color-picker" role="group" aria-label={t('Color')}>
      {PRESET_COLORS.map((preset) => (
        <button
          key={preset}
          className="color-picker__swatch"
          type="button"
          style={{ background: cssColor(preset) }}
          aria-label={preset}
          aria-pressed={color === preset} // "is this one chosen"; CSS draws the ring from it
          onClick={() => onChange(preset)}
        />
      ))}
      <label className="color-picker__custom" data-chosen={isCustom}>
        {t('Custom')}
        <input
          type="color"
          value={isCustom ? color : CUSTOM_START}
          onChange={(event) => onChange(event.target.value)}
        />
      </label>
    </div>
  )
}
