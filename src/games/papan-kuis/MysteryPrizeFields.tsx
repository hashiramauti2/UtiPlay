export function MysteryPrizeFields({ name, onChange }: {
  name: string | null
  onChange: (name: string | null) => void
}) {
  return <div className="studio-field pk-prize-settings">
    <label className="pk-check-inline">
      <input type="checkbox" checked={name !== null} onChange={event => onChange(event.target.checked ? 'Snack' : null)} />
      <span>Aktifkan satu petak hadiah</span>
    </label>
    {name !== null && <>
      <label>Nama hadiah
        <input type="text" value={name} required maxLength={80} pattern=".*\S.*" onChange={event => onChange(event.target.value)} />
      </label>
      <p className="pk-field-hint">Tim yang menemukan petak ini mendapat hadiah jika jawabannya benar.</p>
    </>}
  </div>
}
