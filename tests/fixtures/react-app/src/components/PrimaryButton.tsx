export function PrimaryButton({
  label,
  onClick,
}: {
  label: string
  onClick: () => void
}) {
  return (
    <button type="button" className="primary-button" onClick={onClick}>
      {label}
    </button>
  )
}
