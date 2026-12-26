/** The free space for the glass, with the invitation to play. The button does the same as a tap on the glass. */
export default function Glass({ cue, quiet = false, gone = false, onCue, onKeyDown }) {
  return (
    <div className="view">
      {cue && <button type="button" className={['cue', quiet && 'quiet', gone && 'gone'].filter(Boolean).join(' ')} onClick={onCue} onKeyDown={onKeyDown}>{cue}</button>}
    </div>
  )
}
