/** A native slider, so that it works with touch, keyboard and screen readers. `text` is what a screen reader says. */
export default function Range({ label, text, onChange, className, ...props }) {
  return (
    <input
      type="range"
      className={className}
      aria-label={label}
      aria-valuetext={text}
      onChange={(event) => onChange(Number(event.target.value))}
      {...props}
    />
  )
}
