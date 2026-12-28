/** Opens the file picker. The input stays reachable for keyboards and screen readers. */
export function FileButton({ label, accept, disabled = false, onFile }: { label: string; accept: string; disabled?: boolean; onFile: (file: File) => void }) {
  return (
    <label className="file-button">
      <input
        type="file"
        accept={accept}
        disabled={disabled}
        onChange={(e) => {
          const file = e.target.files?.[0]
          // Allows choosing the same file again.
          e.target.value = ''
          if (file) onFile(file)
        }}
      />
      <span className="face">{label}</span>
    </label>
  )
}
